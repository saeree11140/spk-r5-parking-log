import type { EvidenceStorage } from '../src/evidence/evidence-storage';

/** Keeps evidence objects in memory so e2e runs need no bucket. */
export class MemoryEvidenceStorage implements EvidenceStorage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  put(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
    return Promise.resolve();
  }

  remove(key: string): Promise<void> {
    this.objects.delete(key);
    return Promise.resolve();
  }

  signedUrl(key: string): Promise<string> {
    return Promise.resolve(`https://evidence.test/${key}?signed=1`);
  }
}
