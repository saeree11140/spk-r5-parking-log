import { Logger } from '@nestjs/common';

import { DomainError } from '../common/domain-error';
import { readS3StorageConfig, S3EvidenceStorage } from './s3-evidence-storage';

export const EVIDENCE_STORAGE = Symbol('EVIDENCE_STORAGE');

/**
 * Where evidence files live. Objects are never deleted through this port:
 * evidence is soft-deleted in the database, so the storage key needs no
 * delete permission.
 */
export interface EvidenceStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  signedUrl(key: string): Promise<string>;
}

/**
 * Used when no bucket is configured, so the rest of the API still starts
 * (for example right after a deploy, before the bucket env is set).
 */
export class UnconfiguredEvidenceStorage implements EvidenceStorage {
  put(): Promise<void> {
    return Promise.reject(unavailable());
  }

  signedUrl(): Promise<string> {
    return Promise.reject(unavailable());
  }
}

function unavailable(): DomainError {
  return new DomainError(
    503,
    'EVIDENCE_STORAGE_UNAVAILABLE',
    'Evidence storage is not configured',
  );
}

export function createEvidenceStorage(
  environment: NodeJS.ProcessEnv = process.env,
): EvidenceStorage {
  const config = readS3StorageConfig(environment);
  if (!config) {
    new Logger('EvidenceStorage').warn(
      'EVIDENCE_S3_BUCKET is not set; evidence upload and viewing are disabled',
    );
    return new UnconfiguredEvidenceStorage();
  }
  return new S3EvidenceStorage(config);
}
