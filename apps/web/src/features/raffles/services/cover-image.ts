/** Formats the browser can decode and Storage accepts. */
export const COVER_ACCEPT = 'image/jpeg,image/png,image/webp';
/** Phones take big photos: accept them and shrink here before uploading. */
const MAX_INPUT_BYTES = 15 * 1024 * 1024;
/** Bucket limit (supabase/migrations/20261213000014_raffle_cover.sql). */
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_SIDE = 1600;

/** Spanish message for a file that cannot be used, or null when it can. */
export function validateCoverFile(file: Pick<File, 'type' | 'size'>): string | null {
  if (!COVER_ACCEPT.split(',').includes(file.type)) return 'La foto debe ser JPG, PNG o WebP.';
  if (file.size > MAX_INPUT_BYTES) return 'La foto es muy pesada (máximo 15 MB).';
  return null;
}

/** Size that fits within MAX_SIDE keeping the aspect ratio (never upscales). */
export function fitWithin(
  width: number,
  height: number,
  maxSide = MAX_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Resizes and re-encodes the photo as WebP so it uploads fast and fits the bucket. */
export async function prepareCoverImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available.');
  ctx.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();

  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality),
    );
    if (blob && blob.type === 'image/webp' && blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new Error('The photo could not be compressed.');
}
