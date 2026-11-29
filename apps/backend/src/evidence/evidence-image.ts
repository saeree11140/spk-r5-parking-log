import sharp from 'sharp';

import { DomainError } from '../common/domain-error';

/** Largest upload accepted before re-encoding. */
export const MAX_EVIDENCE_UPLOAD_BYTES = 2 * 1024 * 1024;

const MAX_EDGE_PX = 1600;
// Refuse decompression bombs: a small file that expands to a huge bitmap.
const MAX_INPUT_PIXELS = 50_000_000;
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);

/**
 * Re-encodes an upload as a JPEG at most 1600px on its long edge. Applying
 * the EXIF orientation first and then writing a fresh file drops all
 * metadata, GPS position included, whatever the browser did or did not do.
 */
export async function normalizeEvidenceImage(input: Buffer): Promise<Buffer> {
  try {
    const { format } = await sharp(input, {
      limitInputPixels: MAX_INPUT_PIXELS,
    }).metadata();
    if (!format || !ACCEPTED_FORMATS.has(format)) throw invalidImage();

    return await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({
        width: MAX_EDGE_PX,
        height: MAX_EDGE_PX,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch (error) {
    if (error instanceof DomainError) throw error;
    throw invalidImage();
  }
}

function invalidImage(): DomainError {
  return new DomainError(
    400,
    'EVIDENCE_INVALID_IMAGE',
    'Evidence must be a JPEG, PNG or WebP image',
  );
}
