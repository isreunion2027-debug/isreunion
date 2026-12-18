import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { InvalidImageError, detectImageType, processRegistrationPhoto } from "@/server/services/image.service";

async function makeImage(format: "jpeg" | "png" | "webp", size = 400, withExif = false) {
  let img = sharp({ create: { width: size, height: size, channels: 3, background: "#d8b56d" } });
  if (withExif) img = img.withExif({ IFD0: { Artist: "secret-gps-owner" } });
  return img.toFormat(format).toBuffer();
}

const asFile = (buf: Buffer | string, name: string, type: string) =>
  new File([typeof buf === "string" ? buf : new Uint8Array(buf)], name, { type });

describe("detectImageType", () => {
  it("detects real JPEG / PNG / WebP from bytes", async () => {
    expect(detectImageType(await makeImage("jpeg"))).toBe("jpeg");
    expect(detectImageType(await makeImage("png"))).toBe("png");
    expect(detectImageType(await makeImage("webp"))).toBe("webp");
  });

  it("does not trust content that only claims to be an image", () => {
    expect(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(detectImageType(Buffer.from("MZ\x90\x00 executable"))).toBeNull();
    expect(detectImageType(Buffer.from("<html><body>hi</body></html>"))).toBeNull();
  });
});

describe("processRegistrationPhoto", () => {
  it("re-encodes a valid photo to WebP and strips metadata", async () => {
    const out = await processRegistrationPhoto(asFile(await makeImage("jpeg", 400, true), "me.jpg", "image/jpeg"));
    const meta = await sharp(out).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(out.toString("latin1")).not.toContain("secret-gps-owner");
  });

  it("downsizes large photos to at most 1000px", async () => {
    const out = await processRegistrationPhoto(asFile(await makeImage("png", 2400), "big.png", "image/png"));
    const meta = await sharp(out).metadata();
    expect(Math.max(meta.width!, meta.height!)).toBe(1000);
  });

  it("rejects an SVG renamed to .jpg with an image MIME type", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500"><script>alert(1)</script></svg>';
    await expect(processRegistrationPhoto(asFile(svg, "photo.jpg", "image/jpeg"))).rejects.toBeInstanceOf(InvalidImageError);
  });

  it("rejects a file with JPEG magic bytes but garbage content", async () => {
    const fake = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(5000, 0x41)]);
    await expect(processRegistrationPhoto(asFile(fake, "x.jpg", "image/jpeg"))).rejects.toBeInstanceOf(InvalidImageError);
  });

  it("rejects empty, tiny and oversized files", async () => {
    await expect(processRegistrationPhoto(asFile(Buffer.alloc(0), "e.jpg", "image/jpeg"))).rejects.toThrow();
    await expect(
      processRegistrationPhoto(asFile(await makeImage("jpeg", 50), "tiny.jpg", "image/jpeg")),
    ).rejects.toBeInstanceOf(InvalidImageError);
    const huge = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(4 * 1024 * 1024 + 1)]);
    await expect(processRegistrationPhoto(asFile(huge, "h.jpg", "image/jpeg"))).rejects.toBeInstanceOf(InvalidImageError);
  });
});
