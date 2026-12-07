import { IMAGE_MAX_DIMENSION } from "../types/upload";

const WEBP_QUALITY = 0.85;

/** Scales a size down (never up) so its longest side is at most `max`, keeping the aspect ratio. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** `photo.jpeg` → `photo.webp`. */
export function withExtension(name: string, extension: string): string {
  const base = name.replace(/\.[^./\\]*$/, "") || "imagen";
  return `${base}.${extension}`;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Canvas could not be encoded"))), type, quality);
  });
}

/**
 * Browser only: resizes an image to at most 1600 px on its longest side and re-encodes it as WebP, or PNG where the
 * browser can't encode WebP. `createImageBitmap` applies the photo's EXIF orientation, so phone photos stay upright.
 */
export async function resizeImage(file: File, max = IMAGE_MAX_DIMENSION): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    const size = fitWithin(bitmap.width, bitmap.height, max);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No 2D canvas");
    context.drawImage(bitmap, 0, 0, size.width, size.height);

    // A browser that can't encode WebP silently returns a PNG instead; ask for PNG explicitly in that case.
    let blob = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY);
    if (blob.type !== "image/webp") blob = await canvasToBlob(canvas, "image/png");
    const extension = blob.type === "image/webp" ? "webp" : "png";
    return new File([blob], withExtension(file.name, extension), { type: blob.type });
  } finally {
    bitmap.close();
  }
}
