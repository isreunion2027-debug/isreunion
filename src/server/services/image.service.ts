import "server-only";
import sharp from "sharp";
import { PHOTO_SERVER_MAX_BYTES } from "@/lib/constants";

export class InvalidImageError extends Error {}

type Detected = "jpeg" | "png" | "webp";

/** Identify the real file type from its first bytes (magic numbers), ignoring name and MIME type. */
export function detectImageType(buf: Buffer): Detected | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return "png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
    return "webp";
  return null;
}

/**
 * Validate and re-encode an uploaded photo.
 * 1. Size limit.
 * 2. Magic bytes must be JPEG / PNG / WebP — SVG, HTML, executables etc. are rejected before decoding.
 * 3. Decode with sharp (pixel limit against decompression bombs) and confirm the decoded format.
 * 4. Re-encode to WebP, max 1000×1000. Re-encoding drops EXIF/GPS metadata and anything hidden in the file.
 */
export async function processRegistrationPhoto(file: File): Promise<Buffer> {
  if (file.size === 0) throw new InvalidImageError("ছবির ফাইলটি খালি");
  if (file.size > PHOTO_SERVER_MAX_BYTES) throw new InvalidImageError("ছবি সর্বোচ্চ 4 MB হতে পারবে");

  const input = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(input);
  if (!detected) throw new InvalidImageError("শুধু JPG, PNG বা WebP ছবি দিন");

  try {
    const image = sharp(input, { limitInputPixels: 40_000_000, failOn: "error" });
    const meta = await image.metadata();
    if (meta.format !== detected) throw new InvalidImageError("ছবির ফাইলটি সঠিক নয়");
    if (!meta.width || !meta.height || meta.width < 100 || meta.height < 100) {
      throw new InvalidImageError("ছবিটি খুব ছোট (কমপক্ষে 100×100 px)");
    }
    return await image
      .rotate() // apply EXIF orientation before the metadata is dropped
      .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    if (error instanceof InvalidImageError) throw error;
    throw new InvalidImageError("ছবিটি পড়া যাচ্ছে না — অন্য একটি ছবি দিন");
  }
}
