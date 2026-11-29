const MAX_EDGE_PX = 1600;
const JPEG_QUALITY = 0.82;

export class UnsupportedImageError extends Error {
  constructor() {
    super("ไฟล์นี้ไม่ใช่รูปที่รองรับ");
    this.name = "UnsupportedImageError";
  }
}

/**
 * Redraws a photo as a JPEG at most 1600px on its long edge, upright, with
 * no EXIF (so no GPS). A phone photo of several MB comes out at a few
 * hundred KB, which keeps uploads quick on mobile data.
 */
export async function shrinkImage(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new UnsupportedImageError();
  }

  try {
    const scale = Math.min(
      1,
      MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new UnsupportedImageError();
    // JPEG has no transparency; paint white under any transparent pixels.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new UnsupportedImageError())),
        "image/jpeg",
        JPEG_QUALITY,
      );
    });
  } finally {
    bitmap.close();
  }
}
