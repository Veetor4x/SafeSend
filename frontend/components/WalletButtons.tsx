"use client";

import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { CHAIN } from "@/lib/config";
import { short } from "@/lib/utils";

const btn = "rounded-xl px-5 py-3 text-base font-semibold transition active:scale-95 disabled:opacity-50";

export function ConnectButton({ big = false }: { big?: boolean }) {
  const { connect, connectors, isPending, error } = useConnect();
  const injected = connectors[0];
  const [hasWallet, setHasWallet] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasWallet("ethereum" in window);
  }, []);
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        className={`${btn} bg-indigo-500 text-white hover:bg-indigo-400 ${big ? "w-full max-w-xs py-4 text-lg" : ""}`}
        disabled={isPending || !injected}
        onClick={() => injected && connect({ connector: injected, chainId: CHAIN.id })}
      >
        {isPending ? "Connecting…" : "Connect Wallet"}
      </button>
      {!hasWallet && (
        <p className="max-w-xs text-center text-xs text-zinc-400">
          No wallet found. On a phone, open this page in the Rabby Wallet app&apos;s browser. On desktop, install a wallet extension (Rabby or MetaMask).
        </p>
      )}
      {error && <p className="max-w-xs text-center text-xs text-red-400">{error.message.split("\n")[0]}</p>}
    </div>
  );
}

export function AccountPill() {
  const { address } = useAccount();
  const { disconnect } = useDisconnect();
  if (!address) return null;
  return (
    <button
      onClick={() => disconnect()}
      title="Disconnect"
      className="rounded-full bg-white/10 px-3 py-1.5 font-mono text-xs text-zinc-200 hover:bg-white/20"
    >
      {short(address)} ✕
    </button>
  );
}

export function SwitchChainCard() {
  const { switchChain, isPending, error } = useSwitchChain();
  return (
    <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-5 text-center">
      <p className="font-semibold text-amber-200">Wrong network</p>
      <p className="mt-1 text-sm text-amber-100/80">SafeSend runs on Base Sepolia (a test network).</p>
      <button
        className={`${btn} mt-4 bg-amber-400 text-black hover:bg-amber-300`}
        disabled={isPending}
        onClick={() => switchChain({ chainId: CHAIN.id })}
      >
        {isPending ? "Check your wallet…" : "Switch to Base Sepolia"}
      </button>
      {error && <p className="mt-2 text-xs text-red-300">{error.message.split("\n")[0]}</p>}
    </div>
  );
}
