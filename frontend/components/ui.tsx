"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { sfx, soundPrefs, useSoundPrefs } from "@/lib/sound";

export function Photo({ src, name, size = 64, className = "", radius }: { src?: string; name: string; size?: number; className?: string; radius?: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const ok = !!src && failed !== src;
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border-2 border-ink font-display font-extrabold ${className}`}
      style={{ width: size, height: size, fontSize: size / 2.2, color: "var(--onp)", background: ok ? "var(--card)" : `hsl(${hue} 85% 78%)`, borderRadius: radius ?? (size > 70 ? 18 : 12) }}
    >
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" onError={() => setFailed(src ?? null)} />
      ) : (
        ([...name.trim()][0] ?? "?").toUpperCase()
      )}
    </div>
  );
}

export function Sparkle({ size = 16, color = "#FFD84A", delay = 0, className = "" }: { size?: number; color?: string; delay?: number; className?: string }) {
  return (
    <svg className={`twinkle ${className}`} style={{ ["--d" as string]: delay }} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1l2.6 7.4L22 11l-7.4 2.6L12 21l-2.6-7.4L2 11l7.4-2.6z" fill={color} stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function ShieldBadge({ size = 52 }: { size?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <span className="orbit" style={{ inset: -4 }} />
      <svg viewBox="0 0 48 52" width={size} height={size}>
        <path d="M24 3l17 6v13c0 12-7 21-17 26C14 43 7 34 7 22V9z" fill="var(--second)" stroke="var(--ink)" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M16 25l6 6 11-12" fill="none" stroke="var(--onp)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="font-display font-extrabold leading-none tracking-tight" style={{ fontSize: size }}>
      safesend<span className="text-acct">.</span>
    </span>
  );
}

/** Mute / unmute all sounds. */
export function SpeakerButton({ size = 36 }: { size?: number }) {
  const { muted } = useSoundPrefs();
  return (
    <button
      onClick={() => soundPrefs.set({ muted: !muted })} aria-label={muted ? "Unmute sounds" : "Mute all sounds"} aria-pressed={muted}
      className="flex items-center justify-center rounded-full border-[3px] border-ink bg-card transition-transform active:scale-95"
      style={{ width: size, height: size }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9v6h4l5 4V5L8 9z" />
        {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
      </svg>
    </button>
  );
}

/** Opens "Look and settings" (themes, light/dark, wallet). */
export function ThemeButton({ onClick, size = 36 }: { onClick: () => void; size?: number }) {
  return (
    <button
      onClick={onClick} aria-label="Look and settings"
      className="flex items-center justify-center rounded-full border-[3px] border-ink bg-card transition-transform active:scale-95"
      style={{ width: size, height: size }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3a9 9 0 100 18c1.4 0 2-.9 2-1.8 0-1.2-1.1-1.5-1.1-2.6 0-1 .8-1.6 1.8-1.6H17a4 4 0 004-4c0-4-4-8-9-8z" />
        <circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7" r="1" fill="currentColor" /><circle cx="15" cy="7" r="1" fill="currentColor" />
      </svg>
    </button>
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
      const p = Math.min(1, (t - start) / 1200);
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
    sfx.pop();
  }, []);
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
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-[rgba(10,6,24,.6)] sm:items-center" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={label}
        className="sheet-in max-h-[94vh] w-full max-w-[420px] space-y-3 overflow-y-auto rounded-t-[22px] border-2 border-b-0 border-ink bg-sheet p-4 pb-7 sm:rounded-[22px] sm:border-b-2"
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
      <button onClick={onClose} aria-label="Close" className="btn btn-sm !min-w-11 !px-0 text-lg">✕</button>
    </div>
  );
}

export const TAG_BG: Record<string, string> = { Teammate: "#b8f35c", Friend: "#ffd84a", Employer: "#b4a0ff", Family: "#ff9fb8", Crush: "#ff8fb1", "Big bro": "#8fd8ff" };
export function TagChip({ tag }: { tag: string }) {
  if (!tag) return null;
  return <span className="chip" style={{ background: TAG_BG[tag] ?? "#ffd0a8", color: "#22163d" }}>{tag}</span>;
}

export const Pencil = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
    <path d="M4 20l1-5L16 4l4 4L9 19z" fill="#ffd84a" stroke="#22163d" strokeWidth="2" strokeLinejoin="round" />
    <path d="M13 7l4 4" stroke="#22163d" strokeWidth="2" />
  </svg>
);

/** One-shot confetti burst (CSS only). Pieces fly out from the centre and fade. */
/** One-shot confetti. It only mounts on the "sent" screen, so it also plays the warm success chime. */
export function Confetti({ pieces = 36 }: { pieces?: number }) {
  useEffect(() => {
    sfx.chime();
  }, []);
  const list = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => {
        // deterministic scatter (no Math.random during render)
        const f = (k: number) => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
        const a = (i / pieces) * Math.PI * 2 + f(1) * 0.4;
        const d = 110 + f(2) * 150;
        return {
          x: Math.cos(a) * d, y: Math.sin(a) * d - 60 + f(3) * 90, r: (f(4) - 0.5) * 900,
          c: ["var(--accent)", "var(--second)", "#ff5d5d", "#ffd84a", "#b4a0ff", "#ffffff"][i % 6], d: f(5) * 0.12,
        };
      }),
    [pieces],
  );
  return (
    <div className="confetti" aria-hidden>
      {list.map((p, i) => (
        <i key={i} style={{ ["--x" as string]: `${p.x}px`, ["--y" as string]: `${p.y}px`, ["--r" as string]: `${p.r}deg`, ["--c" as string]: p.c, ["--d" as string]: `${p.d}s` }} />
      ))}
    </div>
  );
}
