/** Center-crops an image file to a small JPEG data URI (96x96, aiming for < ~4 KB) so it can live on-chain. */
export async function photoToDataUri(file: File, size = 96, maxChars = 4800): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Couldn't read that photo."));
      i.src = url;
    });
    for (const px of [size, 80, 64]) {
      const c = document.createElement("canvas");
      c.width = c.height = px;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Couldn't process that photo.");
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, px, px);
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, px, px);
      for (const q of [0.75, 0.6, 0.5, 0.4, 0.3]) {
        const d = c.toDataURL("image/jpeg", q);
        if (d.length <= maxChars) return d;
      }
    }
    throw new Error("That photo is too detailed to shrink. Try another one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
