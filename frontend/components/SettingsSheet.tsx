"use client";

import { useDisconnect } from "wagmi";
import { ModeSwitch, ThemeCards } from "./ThemePicker";
import { Sheet, SheetHeader } from "./ui";

/** Quiet settings: theme, light/dark/match phone, disconnect. */
export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { disconnect } = useDisconnect();
  return (
    <Sheet label="Settings" onClose={onClose}>
      <SheetHeader title="Settings" onClose={onClose} />
      <div className="text-sm font-extrabold text-muted">Theme</div>
      <ThemeCards />
      <div className="text-sm font-extrabold text-muted">Light or dark</div>
      <ModeSwitch />
      <button className="btn btn-sm w-full" onClick={() => { disconnect(); onClose(); }}>Disconnect wallet</button>
    </Sheet>
  );
}
