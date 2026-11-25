/**
 * Center-crops an image file to a 192x192 WebP (JPEG fallback, quality ~0.85) data URI.
 * ContactProfiles caps a photo at 8192 bytes, so quality steps down (then size) only as far as needed to fit.
 */
export async function photoToDataUri(file: File, size = 192, maxChars = 8100): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Couldn't read that photo."));
      i.src = url;
    });
    for (const px of [size, 160, 128, 96]) {
      const c = document.createElement("canvas");
      c.width = c.height = px;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Couldn't process that photo.");
      ctx.imageSmoothingQuality = "high";
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, px, px);
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, px, px);
      for (const type of ["image/webp", "image/jpeg"]) {
        for (const q of [0.85, 0.75, 0.65, 0.55, 0.45, 0.35]) {
          const d = c.toDataURL(type, q);
          if (!d.startsWith(`data:${type}`)) break; // browser can't encode this type: try the next
          if (d.length <= maxChars) return d;
        }
      }
    }
    throw new Error("That photo is too detailed to shrink. Try another one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
