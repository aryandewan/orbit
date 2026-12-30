import { MAX_PICTURE_BYTES } from "./file-type";

/**
 * Makes a picture small enough for a page before it leaves the device. Drawing
 * it again also drops the location and camera details a photo can carry.
 */
export async function shrinkPicture(file: File, maxSide: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // Safari can't write WebP and hands back a PNG instead, which would lose
    // the point of shrinking a photo, so it gets a JPEG.
    for (const [type, quality] of [["image/webp", 0.86], ["image/jpeg", 0.86], ["image/jpeg", 0.7]] as const) {
      if (type === "image/jpeg") {
        // JPEG has no transparency, and an empty canvas turns black.
        context.globalCompositeOperation = "destination-over";
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
      if (blob && blob.type === type && blob.size <= MAX_PICTURE_BYTES) return blob;
    }
    throw new Error("Too big");
  } finally {
    bitmap.close();
  }
}
