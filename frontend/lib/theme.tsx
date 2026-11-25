"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { PACKS, THEME_KEY, VIBE_KEY, type ModePref, type PackId } from "./themeConfig";

type Stored = { pack: PackId; mode: ModePref };
const DEFAULT: Stored = { pack: "lilac", mode: "system" };

function read(): Stored {
  try {
    const v = JSON.parse(localStorage.getItem(THEME_KEY) ?? "null");
    if (v && PACKS.some((p) => p.id === v.pack) && ["system", "light", "dark"].includes(v.mode)) return v;
  } catch {
    /* ignore */
  }
  return DEFAULT;
}

const resolve = (m: ModePref): "light" | "dark" =>
  m === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : m;

function apply(pack: PackId, mode: "light" | "dark", animate: boolean) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-anim");
    window.setTimeout(() => root.classList.remove("theme-anim"), 600);
  }
  root.dataset.theme = pack;
  root.dataset.mode = mode;
  const p = PACKS.find((x) => x.id === pack)!;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "dark" ? p.darkBg : p.bg);
}

type Ctx = {
  pack: PackId;
  mode: ModePref;
  resolved: "light" | "dark";
  setPack: (p: PackId) => void;
  setMode: (m: ModePref) => void;
  vibeSeen: boolean | null; // null until we have read localStorage
  finishVibe: () => void;
};
const ThemeCtx = createContext<Ctx | null>(null);
export const useTheme = () => {
  const v = useContext(ThemeCtx);
  if (!v) throw new Error("useTheme outside provider");
  return v;
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [st, setSt] = useState<Stored>(DEFAULT);
  const [resolved, setResolved] = useState<"light" | "dark">("light");
  const [vibeSeen, setVibeSeen] = useState<boolean | null>(null);

  useEffect(() => {
    const s = read();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSt(s);
    setResolved(resolve(s.mode));
    apply(s.pack, resolve(s.mode), false);
    try {
      setVibeSeen(localStorage.getItem(VIBE_KEY) === "1");
    } catch {
      setVibeSeen(true);
    }
  }, []);

  // follow the phone's light/dark setting while "Match my phone" is on
  useEffect(() => {
    if (st.mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      const r = mq.matches ? "dark" : "light";
      setResolved(r);
      apply(st.pack, r, true);
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [st]);

  const commit = useCallback((next: Stored) => {
    setSt(next);
    const r = resolve(next.mode);
    setResolved(r);
    apply(next.pack, r, true);
    try {
      localStorage.setItem(THEME_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      pack: st.pack,
      mode: st.mode,
      resolved,
      setPack: (pack) => commit({ ...st, pack }),
      setMode: (mode) => commit({ ...st, mode }),
      vibeSeen,
      finishVibe: () => {
        setVibeSeen(true);
        try {
          localStorage.setItem(VIBE_KEY, "1");
        } catch {
          /* ignore */
        }
      },
    }),
    [st, resolved, vibeSeen, commit],
  );
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
