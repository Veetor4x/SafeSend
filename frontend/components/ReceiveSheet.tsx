"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useData } from "@/hooks/useData";
import { short } from "@/lib/utils";
import { Sheet, SheetHeader } from "./ui";

export function ReceiveSheet({ onClose }: { onClose: () => void }) {
  const { owner } = useData();
  const [qr, setQr] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    QRCode.toDataURL(owner, { margin: 1, width: 480, color: { dark: "#22163D", light: "#FFFFFF" } }).then(setQr).catch(() => {});
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanShare(typeof navigator !== "undefined" && "share" in navigator);
  }, [owner]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(owner);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <Sheet label="Get paid" onClose={onClose}>
      <SheetHeader title="Get paid" onClose={onClose} />
      <p className="text-base text-muted">Show this code or share your address. Anyone can pay you with it.</p>
      <div className="sticker mx-auto w-fit p-3">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR code of your wallet address" width={216} height={216} className="block h-[216px] w-[216px] rounded-xl" />
        ) : (
          <div className="h-[216px] w-[216px]" />
        )}
      </div>
      <div className="text-center font-display text-2xl font-extrabold">{short(owner)}</div>
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-lime" onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button>
        <button
          className="btn btn-orange" disabled={!canShare}
          onClick={() => navigator.share({ title: "Pay me on safesend.", text: owner }).catch(() => {})}
        >
          Share
        </button>
      </div>
    </Sheet>
  );
}
