import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import type { EvidenceStorage } from './evidence-storage';

/** Seconds a signed view URL stays valid. */
const SIGNED_URL_TTL_SECONDS = 300;

export interface S3StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

const REQUIRED = [
  'EVIDENCE_S3_ENDPOINT',
  'EVIDENCE_S3_REGION',
  'EVIDENCE_S3_ACCESS_KEY_ID',
  'EVIDENCE_S3_SECRET_ACCESS_KEY',
] as const;

/**
 * Reads the bucket settings. Returns null when no bucket is set at all;
 * throws when a bucket is set but the rest is missing, since that is a
 * half-finished setup rather than a deliberate "off".
 */
export function readS3StorageConfig(
  environment: NodeJS.ProcessEnv,
): S3StorageConfig | null {
  const bucket = environment.EVIDENCE_S3_BUCKET?.trim();
  if (!bucket) return null;

  const missing = REQUIRED.filter((name) => !environment[name]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `EVIDENCE_S3_BUCKET is set but these are missing: ${missing.join(', ')}`,
    );
  }

  const endpoint = environment.EVIDENCE_S3_ENDPOINT!.trim();
  if (!/^https?:\/\//.test(endpoint)) {
    throw new Error('EVIDENCE_S3_ENDPOINT must start with http:// or https://');
  }

  return {
    endpoint,
    region: environment.EVIDENCE_S3_REGION!.trim(),
    bucket,
    accessKeyId: environment.EVIDENCE_S3_ACCESS_KEY_ID!.trim(),
    secretAccessKey: environment.EVIDENCE_S3_SECRET_ACCESS_KEY!.trim(),
    forcePathStyle: environment.EVIDENCE_S3_FORCE_PATH_STYLE === 'true',
  };
}

export class S3EvidenceStorage implements EvidenceStorage {
  private readonly client: S3Client;

  constructor(private readonly config: S3StorageConfig) {
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: config.forcePathStyle,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      // Backblaze B2 and MinIO do not accept every default checksum header
      // newer SDKs send, so only send one when the operation demands it.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'private, max-age=300',
      }),
    );
  }

  // On B2 this hides the file; the bucket's "keep only the last version"
  // lifecycle rule then removes it for good within a day.
  async remove(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }),
    );
  }

  signedUrl(key: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.config.bucket, Key: key }),
      { expiresIn: SIGNED_URL_TTL_SECONDS },
    );
  }
}
