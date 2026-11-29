import sharp from 'sharp';
import type { Response } from 'supertest';

import type {
  EvidenceResponse,
  HouseDetail,
  ViolationCategorySummary,
  ViolationResponse,
} from '@spk-r5-parking-log/shared-types';

import { PrismaService } from '../src/database/prisma.service';
import { createAuthTestHarness, type LoggedInAgent } from './auth-test-helpers';

const HOUSE_CODE = 'R5-162';

function bodyAs<T>(response: Response): T {
  return response.body as T;
}

async function photo(width = 2400, height = 1800): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: '#808080' },
  })
    .jpeg()
    .withExifMerge({ IFD3: { GPSLatitudeRef: 'N' } })
    .toBuffer();
}

describe('Violation evidence API (e2e)', () => {
  const harness = createAuthTestHarness();
  let prisma: PrismaService;
  let auth: LoggedInAgent;
  let categoryId: string;

  beforeAll(async () => {
    await harness.start();
    prisma = harness.prisma;
    auth = await harness.login(await harness.createUser('STAFF'));
    const categories = bodyAs<ViolationCategorySummary[]>(
      await auth.agent.get('/api/violation-categories').expect(200),
    );
    categoryId = categories[0].id;
  });

  beforeEach(async () => {
    await resetHouse();
    harness.evidenceStorage.objects.clear();
  });

  afterAll(async () => {
    await resetHouse();
    await harness.stop();
  });

  async function resetHouse(): Promise<void> {
    if (!prisma) return;
    const evidence = await prisma.evidence.findMany({
      where: { violation: { cycle: { house: { code: HOUSE_CODE } } } },
      select: { id: true },
    });
    await prisma.auditLog.deleteMany({
      where: { entityId: { in: evidence.map(({ id }) => id) } },
    });
    await harness.cleanupParkingHouse(HOUSE_CODE);
  }

  function withCsrf<T extends { set(name: string, value: string): T }>(
    request: T,
  ): T {
    return request
      .set('Origin', harness.frontendUrl)
      .set('X-CSRF-Token', auth.csrf);
  }

  async function createViolation(): Promise<ViolationResponse> {
    const response = await withCsrf(
      auth.agent.post(`/api/houses/${HOUSE_CODE}/violations`),
    )
      .send({ categoryId, occurredAt: '2026-07-01T10:00:00+07:00' })
      .expect(201);
    return bodyAs<{ violation: ViolationResponse }>(response).violation;
  }

  function evidencePath(violationId: string, houseCode = HOUSE_CODE): string {
    return `/api/houses/${houseCode}/violations/${violationId}/evidence`;
  }

  function upload(violationId: string, file: Buffer, houseCode = HOUSE_CODE) {
    return withCsrf(
      auth.agent.post(evidencePath(violationId, houseCode)),
    ).attach('file', file, {
      filename: 'photo.jpg',
      contentType: 'image/jpeg',
    });
  }

  async function evidenceCount(violationId: string): Promise<number> {
    const house = bodyAs<HouseDetail>(
      await auth.agent.get(`/api/houses/${HOUSE_CODE}`).expect(200),
    );
    const violation = house.cycles
      .flatMap((cycle) => cycle.violations)
      .find(({ id }) => id === violationId);
    return violation!.evidenceCount;
  }

  it('stores a re-encoded copy without metadata and lists it', async () => {
    const violation = await createViolation();

    const created = bodyAs<EvidenceResponse>(
      await upload(violation.id, await photo()).expect(201),
    );

    const [stored] = [...harness.evidenceStorage.objects.entries()];
    expect(stored[0]).toMatch(
      new RegExp(`^violations/${violation.id}/[0-9a-f-]{36}\\.jpg$`),
    );
    const meta = await sharp(stored[1].body).metadata();
    expect(meta).toMatchObject({ format: 'jpeg', width: 1600, height: 1200 });
    expect(meta.exif).toBeUndefined();
    expect(created).toMatchObject({
      url: `https://evidence.test/${stored[0]}?signed=1`,
      sizeBytes: stored[1].body.length,
      uploadedBy: expect.any(String) as string,
    });

    const listed = bodyAs<EvidenceResponse[]>(
      await auth.agent.get(evidencePath(violation.id)).expect(200),
    );
    expect(listed).toEqual([created]);
    expect(await evidenceCount(violation.id)).toBe(1);
    await expect(
      prisma.auditLog.count({
        where: {
          entityType: 'Evidence',
          entityId: created.id,
          action: 'CREATE',
        },
      }),
    ).resolves.toBe(1);
  });

  it('allows one image per violation, and another once it is deleted', async () => {
    const violation = await createViolation();
    const image = await photo(200, 100);
    const first = bodyAs<EvidenceResponse>(
      await upload(violation.id, image).expect(201),
    );

    const response = await upload(violation.id, image).expect(409);

    expect(bodyAs<{ code: string }>(response).code).toBe(
      'EVIDENCE_LIMIT_REACHED',
    );
    expect(harness.evidenceStorage.objects.size).toBe(1);

    await withCsrf(
      auth.agent.delete(`${evidencePath(violation.id)}/${first.id}`),
    ).expect(204);
    await upload(violation.id, image).expect(201);
  });

  it('refuses a missing file, a non-image and an oversized file', async () => {
    const violation = await createViolation();

    const missing = await withCsrf(auth.agent.post(evidencePath(violation.id)))
      .field('note', 'no file')
      .expect(400);
    const notImage = await upload(
      violation.id,
      Buffer.from('this is not a picture'),
    ).expect(400);
    const tooLarge = await upload(
      violation.id,
      Buffer.alloc(2 * 1024 * 1024 + 1, 1),
    ).expect(413);

    expect(bodyAs<{ code: string }>(missing).code).toBe('VALIDATION_ERROR');
    expect(bodyAs<{ code: string }>(notImage).code).toBe(
      'EVIDENCE_INVALID_IMAGE',
    );
    expect(bodyAs<{ code: string }>(tooLarge).code).toBe('HTTP_ERROR');
    expect(harness.evidenceStorage.objects.size).toBe(0);
  });

  it('deletes the file but keeps the row for history', async () => {
    const violation = await createViolation();
    const created = bodyAs<EvidenceResponse>(
      await upload(violation.id, await photo(200, 100)).expect(201),
    );

    await withCsrf(
      auth.agent.delete(`${evidencePath(violation.id)}/${created.id}`),
    ).expect(204);

    await expect(
      auth.agent.get(evidencePath(violation.id)).expect(200),
    ).resolves.toMatchObject({ body: [] });
    expect(await evidenceCount(violation.id)).toBe(0);
    const row = await prisma.evidence.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(row.deletedAt).toBeInstanceOf(Date);
    expect(row.deletedById).toEqual(expect.any(String));
    expect(harness.evidenceStorage.objects.size).toBe(0);
    await expect(
      prisma.auditLog.count({
        where: {
          entityType: 'Evidence',
          entityId: created.id,
          action: 'DELETE',
        },
      }),
    ).resolves.toBe(1);

    const again = await withCsrf(
      auth.agent.delete(`${evidencePath(violation.id)}/${created.id}`),
    ).expect(404);
    expect(bodyAs<{ code: string }>(again).code).toBe('EVIDENCE_NOT_FOUND');
  });

  it('freezes evidence on a cancelled violation but still shows it', async () => {
    const violation = await createViolation();
    const created = bodyAs<EvidenceResponse>(
      await upload(violation.id, await photo(200, 100)).expect(201),
    );
    await withCsrf(
      auth.agent.post(
        `/api/houses/${HOUSE_CODE}/violations/${violation.id}/cancel`,
      ),
    )
      .send({ reason: 'บันทึกผิดบ้าน' })
      .expect(200);

    const added = await upload(violation.id, await photo(200, 100)).expect(409);
    const removed = await withCsrf(
      auth.agent.delete(`${evidencePath(violation.id)}/${created.id}`),
    ).expect(409);

    expect(bodyAs<{ code: string }>(added).code).toBe(
      'VIOLATION_ALREADY_CANCELLED',
    );
    expect(bodyAs<{ code: string }>(removed).code).toBe(
      'VIOLATION_ALREADY_CANCELLED',
    );
    const listed = bodyAs<EvidenceResponse[]>(
      await auth.agent.get(evidencePath(violation.id)).expect(200),
    );
    expect(listed.map(({ id }) => id)).toEqual([created.id]);
  });

  it('freezes evidence once the cycle is closed', async () => {
    const violation = await createViolation();
    await prisma.violationCycle.updateMany({
      where: { violations: { some: { id: violation.id } } },
      data: { status: 'CLOSED', closedAt: new Date() },
    });

    const response = await upload(violation.id, await photo(200, 100)).expect(
      409,
    );

    expect(bodyAs<{ code: string }>(response).code).toBe('CYCLE_CLOSED');
  });

  it('does not reach a violation through another house', async () => {
    const violation = await createViolation();

    const listed = await auth.agent
      .get(evidencePath(violation.id, 'R5-001'))
      .expect(404);
    const uploaded = await upload(
      violation.id,
      await photo(200, 100),
      'R5-001',
    ).expect(404);

    expect(bodyAs<{ code: string }>(listed).code).toBe('VIOLATION_NOT_FOUND');
    expect(bodyAs<{ code: string }>(uploaded).code).toBe('VIOLATION_NOT_FOUND');
  });
});
