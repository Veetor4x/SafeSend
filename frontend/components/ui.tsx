"use client";

import { useEffect, useRef, useState } from "react";

export function Photo({ src, name, size = 64, className = "" }: { src?: string; name: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const ok = !!src && failed !== src;
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border-[3px] border-ink font-display font-extrabold text-ink ${className}`}
      style={{ width: size, height: size, fontSize: size / 2.2, background: ok ? "#fff" : `hsl(${hue} 85% 78%)`, borderRadius: size > 70 ? 22 : 16 }}
    >
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" onError={() => setFailed(src ?? null)} />
      ) : (
        (name.trim()[0] ?? "?").toUpperCase()
      )}
    </div>
  );
}

export function Sparkle({ size = 16, color = "#FFD84A", delay = 0, className = "" }: { size?: number; color?: string; delay?: number; className?: string }) {
  return (
    <svg className={`twinkle ${className}`} style={{ ["--d" as string]: delay }} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1l2.6 7.4L22 11l-7.4 2.6L12 21l-2.6-7.4L2 11l7.4-2.6z" fill={color} stroke="#22163d" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function ShieldBadge({ size = 52 }: { size?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <span className="orbit" />
      <svg viewBox="0 0 48 52" width={size} height={size}>
        <path d="M24 3l17 6v13c0 12-7 21-17 26C14 43 7 34 7 22V9z" fill="#b8f35c" stroke="#22163d" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M16 25l6 6 11-12" fill="none" stroke="#22163d" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Wordmark() {
  return (
    <span className="font-display text-[1.7rem] font-extrabold leading-none tracking-tight">
      safesend<span className="text-orange">.</span>
    </span>
  );
}

/** Counts up to `value` once on load (instant with reduced motion). */
export function Ticker({ value, decimals = 2, prefix = "$" }: { value: number; decimals?: number; prefix?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 1000);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * e);
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span>
      {prefix}
      {shown.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
    </span>
  );
}

export function Sheet({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-[rgba(34,22,61,.55)] sm:items-center" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={label}
        className="sheet-in max-h-[94vh] w-full max-w-[460px] space-y-4 overflow-y-auto rounded-t-[30px] border-[3px] border-b-0 border-ink bg-sheet p-5 pb-8 sm:rounded-[30px] sm:border-b-[3px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto -mt-1 h-1.5 w-12 rounded-full bg-ink/25 sm:hidden" />
        {children}
      </div>
    </div>
  );
}

export function SheetHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-2xl">{title}</h2>
      <button onClick={onClose} aria-label="Close" className="btn btn-sm !min-w-11 !px-0 text-xl">✕</button>
    </div>
  );
}

const TAG_BG: Record<string, string> = { Teammate: "#b8f35c", Friend: "#ffd84a", Employer: "#b4a0ff", Family: "#ff9fb8" };
export function TagChip({ tag }: { tag: string }) {
  if (!tag) return null;
  return <span className="chip" style={{ background: TAG_BG[tag] ?? "#ffd0a8" }}>{tag}</span>;
}

export const Pencil = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
    <path d="M4 20l1-5L16 4l4 4L9 19z" fill="#ffd84a" stroke="#22163d" strokeWidth="2" strokeLinejoin="round" />
    <path d="M13 7l4 4" stroke="#22163d" strokeWidth="2" />
  </svg>
);
