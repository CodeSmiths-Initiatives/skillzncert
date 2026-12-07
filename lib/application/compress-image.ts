/**
 * Browser-only photo compression before upload (no dependency): a JPG/PNG over the threshold is
 * scaled to at most MAX_SIDE px on its longest side and re-encoded as JPEG. Phone photos keep
 * their EXIF orientation (the decoded image is drawn the way it is displayed). PDFs and anything
 * that can't be decoded are returned unchanged, so the normal size/type check still applies.
 */

const COMPRESS_OVER_BYTES = 1024 * 1024;
const MAX_SIDE = 1200;
const QUALITY = 0.8;
const COMPRESSIBLE = ["image/jpeg", "image/png"];

/** Decode with EXIF orientation applied. */
async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      /* older Safari: fall back to <img>, which also applies EXIF orientation */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function compressImageForUpload(file: File): Promise<File> {
  if (!COMPRESSIBLE.includes(file.type) || file.size <= COMPRESS_OVER_BYTES) return file;

  let decoded: Awaited<ReturnType<typeof decode>>;
  try {
    decoded = await decode(file);
  } catch {
    return file;
  }

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    // JPEG has no transparency: put PNGs on white instead of black
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(decoded.source, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    decoded.close();
  }
}
