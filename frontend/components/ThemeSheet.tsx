"use client";

import { ModeSwitch, ThemeSwatches } from "./ThemePicker";
import { Sheet, SheetHeader } from "./ui";

/** Compact theme sheet behind the palette button. */
export function ThemeSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="Theme" onClose={onClose}>
      <SheetHeader title="Theme" onClose={onClose} />
      <ThemeSwatches />
      <ModeSwitch />
    </Sheet>
  );
}
