"use client";

import { useState } from "react";
import { useDisconnect } from "wagmi";
import { useData } from "@/hooks/useData";
import { short } from "@/lib/utils";
import { Sheet, SheetHeader } from "./ui";

/** Quiet account sheet behind the wallet chip: your short address, copy, disconnect. */
export function AccountSheet({ onClose }: { onClose: () => void }) {
  const { disconnect } = useDisconnect();
  const { owner } = useData();
  const [copied, setCopied] = useState(false);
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
    <Sheet label="Your wallet" onClose={onClose}>
      <SheetHeader title="Your wallet" onClose={onClose} />
      <div className="text-center font-display text-xl font-extrabold">{short(owner)}</div>
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-lime btn-sm" onClick={copy}>{copied ? "Copied ✓" : "Copy address"}</button>
        <button className="btn btn-sm" onClick={() => { disconnect(); onClose(); }}>Disconnect</button>
      </div>
    </Sheet>
  );
}
