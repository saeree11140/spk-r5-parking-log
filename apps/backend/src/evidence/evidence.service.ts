import { Inject, Injectable } from '@nestjs/common';
import type { EvidenceResponse } from '@spk-r5-parking-log/shared-types';
import { randomUUID } from 'node:crypto';

import { type AuditActor, writeAudit } from '../audit/audit-log';
import { DomainError } from '../common/domain-error';
import { runSerializable } from '../common/serializable-transaction';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { findOpenCycleViolation } from '../parking/find-open-cycle-violation';
import { normalizeEvidenceImage } from './evidence-image';
import { EVIDENCE_STORAGE, type EvidenceStorage } from './evidence-storage';

export const MAX_EVIDENCE_PER_VIOLATION = 1;

const uploaderInclude = {
  uploadedBy: { select: { displayName: true } },
} as const;

interface EvidenceRow {
  id: string;
  objectKey: string;
  sizeBytes: number;
  createdAt: Date;
  uploadedBy: { displayName: string } | null;
}

@Injectable()
export class EvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(EVIDENCE_STORAGE) private readonly storage: EvidenceStorage,
  ) {}

  /** Evidence on show for a violation, oldest first. Works in any cycle. */
  async list(
    houseCode: string,
    violationId: string,
  ): Promise<EvidenceResponse[]> {
    const violation = await this.prisma.parkingViolation.findFirst({
      where: { id: violationId, cycle: { house: { code: houseCode } } },
      select: { id: true },
    });
    if (!violation) {
      throw new DomainError(404, 'VIOLATION_NOT_FOUND', 'Violation not found');
    }

    const rows = await this.prisma.evidence.findMany({
      where: { violationId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      include: uploaderInclude,
    });
    return Promise.all(rows.map((row) => this.toResponse(row)));
  }

  async upload(
    houseCode: string,
    violationId: string,
    file: Buffer | undefined,
    actor: AuditActor,
  ): Promise<EvidenceResponse> {
    if (!file || file.length === 0) {
      throw new DomainError(
        400,
        'EVIDENCE_FILE_REQUIRED',
        'An image file is required',
      );
    }

    // Check before the slow work, then again inside the write transaction
    // because another upload may have filled the last slot meanwhile.
    await runSerializable(this.prisma, (tx) =>
      assertCanAddEvidence(tx, houseCode, violationId),
    );

    const image = await normalizeEvidenceImage(file);
    const objectKey = `violations/${violationId}/${randomUUID()}.jpg`;
    // Stored before the row exists: if the insert then fails, the object is
    // left unreferenced, which is harmless and cheaper than losing a photo.
    await this.storage.put(objectKey, image, 'image/jpeg');

    const row = await runSerializable(this.prisma, async (tx) => {
      await assertCanAddEvidence(tx, houseCode, violationId);
      const created = await tx.evidence.create({
        data: {
          violationId,
          objectKey,
          fileName: objectKey.slice(objectKey.lastIndexOf('/') + 1),
          mimeType: 'image/jpeg',
          sizeBytes: image.length,
          uploadedById: actor.actorId,
        },
        include: uploaderInclude,
      });
      await writeAudit(
        tx,
        'Evidence',
        created.id,
        'CREATE',
        null,
        { violationId, objectKey, sizeBytes: image.length },
        actor,
      );
      return created;
    });

    return this.toResponse(row);
  }

  async remove(
    houseCode: string,
    violationId: string,
    evidenceId: string,
    actor: AuditActor,
  ): Promise<void> {
    if (!actor.actorId) {
      throw new Error('Evidence can only be deleted by a user');
    }
    const deletedById = actor.actorId;

    await runSerializable(this.prisma, async (tx) => {
      await assertViolationEditable(tx, houseCode, violationId);
      const evidence = await tx.evidence.findFirst({
        where: { id: evidenceId, violationId, deletedAt: null },
      });
      if (!evidence) {
        throw new DomainError(404, 'EVIDENCE_NOT_FOUND', 'Evidence not found');
      }

      const deletedAt = new Date();
      await tx.evidence.update({
        where: { id: evidence.id },
        data: { deletedAt, deletedById },
      });
      await writeAudit(
        tx,
        'Evidence',
        evidence.id,
        'DELETE',
        { violationId, objectKey: evidence.objectKey, deletedAt: null },
        {
          violationId,
          objectKey: evidence.objectKey,
          deletedAt: deletedAt.toISOString(),
        },
        actor,
      );
      // Inside the transaction: if the file cannot be deleted, the row stays
      // as it was and the user can try again. Deleting twice (a retried
      // transaction) is harmless.
      await this.storage.remove(evidence.objectKey);
    });
  }

  private async toResponse(row: EvidenceRow): Promise<EvidenceResponse> {
    return {
      id: row.id,
      url: await this.storage.signedUrl(row.objectKey),
      sizeBytes: row.sizeBytes,
      createdAt: row.createdAt.toISOString(),
      uploadedBy: row.uploadedBy?.displayName ?? null,
    };
  }
}

/** Evidence changes only while the cycle is open and the violation stands. */
async function assertViolationEditable(
  tx: Prisma.TransactionClient,
  houseCode: string,
  violationId: string,
): Promise<void> {
  const violation = await findOpenCycleViolation(tx, houseCode, violationId);
  if (violation.status === 'CANCELLED') {
    throw new DomainError(
      409,
      'VIOLATION_ALREADY_CANCELLED',
      'Violation is already cancelled',
    );
  }
}

async function assertCanAddEvidence(
  tx: Prisma.TransactionClient,
  houseCode: string,
  violationId: string,
): Promise<void> {
  await assertViolationEditable(tx, houseCode, violationId);
  const count = await tx.evidence.count({
    where: { violationId, deletedAt: null },
  });
  if (count >= MAX_EVIDENCE_PER_VIOLATION) {
    throw new DomainError(
      409,
      'EVIDENCE_LIMIT_REACHED',
      'A violation already has its image; delete it to attach another',
    );
  }
}
