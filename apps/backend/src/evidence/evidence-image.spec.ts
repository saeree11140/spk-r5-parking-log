import sharp from 'sharp';

import { DomainError } from '../common/domain-error';
import { normalizeEvidenceImage } from './evidence-image';

function solid(width: number, height: number) {
  return sharp({
    create: { width, height, channels: 3, background: '#3366cc' },
  });
}

describe('normalizeEvidenceImage', () => {
  it('shrinks a large image to 1600px on its long edge as JPEG', async () => {
    const input = await solid(4000, 3000).png().toBuffer();

    const output = await normalizeEvidenceImage(input);
    const meta = await sharp(output).metadata();

    expect(meta.format).toBe('jpeg');
    expect([meta.width, meta.height]).toEqual([1600, 1200]);
  });

  it('keeps a small image at its own size', async () => {
    const input = await solid(800, 600).webp().toBuffer();

    const meta = await sharp(await normalizeEvidenceImage(input)).metadata();

    expect([meta.width, meta.height]).toEqual([800, 600]);
  });

  it('drops EXIF, GPS included, after applying the orientation', async () => {
    // Orientation 6 means "rotate 90° clockwise to display".
    const input = await solid(400, 200)
      .jpeg()
      .withExifMerge({ IFD3: { GPSLatitudeRef: 'N' } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const before = await sharp(input).metadata();
    expect(before.orientation).toBe(6);
    expect(before.exif).toBeDefined();

    const meta = await sharp(await normalizeEvidenceImage(input)).metadata();

    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
    expect([meta.width, meta.height]).toEqual([200, 400]);
  });

  it.each([
    ['plain text', Buffer.from('not an image at all')],
    ['an empty file', Buffer.alloc(0)],
  ])('rejects %s', async (_label, input) => {
    await expect(normalizeEvidenceImage(input)).rejects.toMatchObject({
      code: 'EVIDENCE_INVALID_IMAGE',
    });
  });

  it('rejects an image format outside JPEG, PNG and WebP', async () => {
    const gif = await solid(10, 10).gif().toBuffer();

    await expect(normalizeEvidenceImage(gif)).rejects.toBeInstanceOf(
      DomainError,
    );
  });
});
