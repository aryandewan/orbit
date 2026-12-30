export const MAX_PICTURE_BYTES = 3 * 1024 * 1024;

export type PictureType = { mime: "image/webp" | "image/jpeg" | "image/png"; extension: "webp" | "jpg" | "png" };

/** Looks at the bytes. File names and Content-Type headers can say anything. */
export function pictureTypeOf(bytes: Uint8Array): PictureType | null {
  const starts = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  if (starts(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", extension: "jpg" };
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", extension: "png" };
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return { mime: "image/webp", extension: "webp" };
  return null;
}
