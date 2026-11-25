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

/** 2x2 theme cards with a mini preview of each pack in the current light/dark mode. */
export function ThemeCards() {
  const { pack, setPack, resolved } = useTheme();
  return (
    <div className="grid grid-cols-2 gap-4" role="radiogroup" aria-label="Theme">
      {PACKS.map((p) => {
        const dark = resolved === "dark";
        const bg = dark ? p.darkBg : p.bg;
        const card = dark ? p.darkCard : "#FFFFFF";
        const line = dark ? "#F4F0FF" : p.ink;
        const on = pack === p.id;
        return (
          <button
            key={p.id} role="radio" aria-checked={on} aria-label={p.name} onClick={() => setPack(p.id)}
            className="sticker !rounded-[22px] p-2.5 text-left transition-transform active:scale-95"
            style={{ boxShadow: on ? "5px 5px 0 var(--accent)" : undefined, outline: on ? "3px solid var(--accent)" : undefined, outlineOffset: 2 }}
          >
            <div className="rounded-[14px] border-[3px] p-2" style={{ background: bg, borderColor: line }}>
              <div className="mb-1.5 h-2 w-10 rounded-full" style={{ background: line }} />
              <div className="rounded-[8px] border-2 p-1.5" style={{ background: card, borderColor: line }}>
                <div className="h-1.5 w-8 rounded-full" style={{ background: line, opacity: 0.55 }} />
                <div className="mt-1.5 flex gap-1.5">
                  <span className="h-4 w-8 rounded-full border-2" style={{ background: p.accent, borderColor: line }} />
                  <span className="h-4 w-4 rounded-full border-2" style={{ background: p.second, borderColor: line }} />
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between px-1 text-base font-extrabold">
              <span>{p.name}</span>
              {on && <span aria-hidden>✓</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
