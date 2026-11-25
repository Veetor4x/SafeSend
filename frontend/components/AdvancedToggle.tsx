"use client";

import { useEffect, useState } from "react";

const KEY = "safesend:walletGas";

/** Switch: send transactions with no gas field so the wallet estimates gas itself (minimal eth_sendTransaction). */
export function AdvancedToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOn(localStorage.getItem(KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);
  return (
    <label className="sticker-flat flex min-h-11 items-start gap-3 p-3 text-xs text-muted">
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 accent-[#ff8a3d]"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          try {
            localStorage.setItem(KEY, e.target.checked ? "1" : "0");
          } catch {
            /* ignore */
          }
        }}
      />
      <span>
        <b className="text-ink">Advanced:</b> let my wallet estimate gas (sends only from/to/data). Try this if a transaction fails with an RPC error.
      </span>
    </label>
  );
}
