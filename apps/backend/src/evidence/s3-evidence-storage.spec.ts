import {
  createEvidenceStorage,
  UnconfiguredEvidenceStorage,
} from './evidence-storage';
import { readS3StorageConfig, S3EvidenceStorage } from './s3-evidence-storage';

const complete = {
  EVIDENCE_S3_BUCKET: 'spk-r5-evidence',
  EVIDENCE_S3_ENDPOINT: 'https://s3.us-east-005.backblazeb2.com',
  EVIDENCE_S3_REGION: 'us-east-005',
  EVIDENCE_S3_ACCESS_KEY_ID: 'key-id',
  EVIDENCE_S3_SECRET_ACCESS_KEY: 'secret',
};

describe('readS3StorageConfig', () => {
  it('treats a missing bucket as storage switched off', () => {
    expect(readS3StorageConfig({})).toBeNull();
  });

  it('reads a complete configuration', () => {
    expect(
      readS3StorageConfig({
        ...complete,
        EVIDENCE_S3_FORCE_PATH_STYLE: 'true',
      }),
    ).toEqual({
      bucket: 'spk-r5-evidence',
      endpoint: 'https://s3.us-east-005.backblazeb2.com',
      region: 'us-east-005',
      accessKeyId: 'key-id',
      secretAccessKey: 'secret',
      forcePathStyle: true,
    });
  });

  it('names what is missing when a bucket is set half-way', () => {
    expect(() =>
      readS3StorageConfig({
        EVIDENCE_S3_BUCKET: 'spk-r5-evidence',
        EVIDENCE_S3_REGION: 'us-east-005',
      }),
    ).toThrow(
      'EVIDENCE_S3_ENDPOINT, EVIDENCE_S3_ACCESS_KEY_ID, EVIDENCE_S3_SECRET_ACCESS_KEY',
    );
  });

  it('rejects an endpoint without a scheme', () => {
    expect(() =>
      readS3StorageConfig({
        ...complete,
        EVIDENCE_S3_ENDPOINT: 's3.us-east-005.backblazeb2.com',
      }),
    ).toThrow('EVIDENCE_S3_ENDPOINT');
  });
});

describe('createEvidenceStorage', () => {
  it('keeps the API up without a bucket and reports 503 on use', async () => {
    const storage = createEvidenceStorage({});

    expect(storage).toBeInstanceOf(UnconfiguredEvidenceStorage);
    await expect(storage.signedUrl('any')).rejects.toMatchObject({
      statusCode: 503,
      code: 'EVIDENCE_STORAGE_UNAVAILABLE',
    });
  });

  it('signs a short-lived GET URL for the configured bucket', async () => {
    const storage = createEvidenceStorage(complete);
    expect(storage).toBeInstanceOf(S3EvidenceStorage);

    const url = new URL(await storage.signedUrl('violations/v1/a.jpg'));

    expect(url.hostname).toBe('spk-r5-evidence.s3.us-east-005.backblazeb2.com');
    expect(url.pathname).toBe('/violations/v1/a.jpg');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
  });
});
