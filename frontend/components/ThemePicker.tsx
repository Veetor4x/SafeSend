"use client";

import { PACKS, type ModePref } from "@/lib/themeConfig";
import { useTheme } from "@/lib/theme";

const MODES: { id: ModePref; label: string }[] = [
  { id: "system", label: "Match my phone" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** Segmented switch: Match my phone / Light / Dark. */
export function ModeSwitch() {
  const { mode, setMode } = useTheme();
  return (
    <div role="radiogroup" aria-label="Light or dark" className="flex gap-1 rounded-full border-[3px] border-ink bg-card p-1">
      {MODES.map((m) => (
        <button
          key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)}
          className={`min-h-11 flex-1 rounded-full px-2 text-sm font-extrabold transition-colors ${mode === m.id ? "bg-lime on-pastel" : ""}`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

/** Four compact theme swatches (shown in the current light/dark mode). */
export function ThemeSwatches() {
  const { pack, setPack, resolved } = useTheme();
  return (
    <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Theme">
      {PACKS.map((p) => {
        const dark = resolved === "dark";
        const bg = dark ? p.darkBg : p.bg;
        const line = dark ? "#F4F0FF" : p.ink;
        const on = pack === p.id;
        return (
          <button
            key={p.id} role="radio" aria-checked={on} aria-label={p.name} onClick={() => setPack(p.id)}
            className="flex min-h-[72px] flex-col items-center gap-1 rounded-2xl p-1 transition-transform active:scale-95"
            style={{ outline: on ? "3px solid var(--accent)" : undefined, outlineOffset: 1 }}
          >
            <span className="relative block h-11 w-11 overflow-hidden rounded-full border-[3px]" style={{ background: bg, borderColor: line }}>
              <span className="absolute -bottom-1 -left-1 h-6 w-6 rounded-full border-2" style={{ background: p.accent, borderColor: line }} />
              <span className="absolute -right-1 -top-1 h-5 w-5 rounded-full border-2" style={{ background: p.second, borderColor: line }} />
            </span>
            <span className="text-[11px] font-extrabold leading-none">{p.name}</span>
          </button>
        );
      })}
    </div>
  );
}
