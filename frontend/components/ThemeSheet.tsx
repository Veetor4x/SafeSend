"use client";

import { useState } from "react";
import { useDisconnect } from "wagmi";
import { useData } from "@/hooks/useData";
import { short } from "@/lib/utils";
import { soundPrefs, useSoundPrefs } from "@/lib/sound";
import { ModeSwitch, ThemeSwatches } from "./ThemePicker";
import { Sheet, SheetHeader } from "./ui";

/** "Look & settings": themes, light/dark, your short wallet address (copy) and disconnect. */
export function ThemeSheet({ onClose }: { onClose: () => void }) {
  const { owner } = useData();
  const { disconnect } = useDisconnect();
  const [copied, setCopied] = useState(false);
  const sound = useSoundPrefs();
  async function copy() {
    try {
      await navigator.clipboard.writeText(owner);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <Sheet label="Look & settings" onClose={onClose}>
      <SheetHeader title="Look & settings" onClose={onClose} />
      <ThemeSwatches />
      <ModeSwitch />
      <div className="sticker-flat space-y-1 p-3">
        <Toggle label="Sound effects" on={sound.sfx} onChange={(v) => soundPrefs.set({ sfx: v })} />
        <Toggle label="Background music" on={sound.music} onChange={(v) => soundPrefs.set({ music: v })} />
      </div>
      <div className="sticker-flat space-y-2 p-3">
        <div className="text-xs font-extrabold text-muted">Your wallet</div>
        <div className="font-mono text-base font-extrabold">{short(owner)}</div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-lime btn-sm" onClick={copy}>{copied ? "Copied ✓" : "Copy address"}</button>
          <button className="btn btn-sm" onClick={() => { disconnect(); onClose(); }}>Disconnect</button>
        </div>
      </div>
    </Sheet>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
      <span className="text-[15px] font-extrabold">{label}</span>
      <span className="relative inline-block h-7 w-12 shrink-0 rounded-full border-2 border-ink transition-colors" style={{ background: on ? "var(--second)" : "var(--card)" }}>
        <span className="absolute top-0.5 h-5 w-5 rounded-full border-2 border-ink bg-white transition-all" style={{ left: on ? 22 : 2 }} />
      </span>
    </button>
  );
}
