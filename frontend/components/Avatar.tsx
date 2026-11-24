"use client";

import { useState } from "react";

export function Avatar({ src, label, size = 64 }: { src?: string; label: string; size?: number }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const ok = !!src && failedSrc !== src;
  const initial = (label.trim()[0] ?? "?").toUpperCase();
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-500/30 text-lg font-bold text-indigo-200"
      style={{ width: size, height: size, fontSize: size / 2.6 }}
    >
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={label} className="h-full w-full object-cover" onError={() => setFailedSrc(src ?? null)} />
      ) : (
        initial
      )}
    </div>
  );
}
