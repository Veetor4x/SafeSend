"use client";

import { useEffect, useState } from "react";

const KEY = "safesend:walletGas";

/** Footer switch: send transactions with no gas field so the wallet estimates gas itself (minimal eth_sendTransaction). */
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
    <label className="flex items-start gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-zinc-400">
      <input
        type="checkbox"
        className="mt-0.5"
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
        <b className="text-zinc-300">Advanced:</b> let my wallet estimate gas (sends only from/to/data). Try this if a transaction fails with an RPC error.
      </span>
    </label>
  );
}
