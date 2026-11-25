"use client";

import { useEffect, useState } from "react";
import { useConnect, useSwitchChain } from "wagmi";
import { CHAIN } from "@/lib/config";
import { Wordmark } from "./ui";

export function ConnectButton() {
  const { connect, connectors, isPending, error } = useConnect();
  const injected = connectors[0];
  const [hasWallet, setHasWallet] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasWallet("ethereum" in window);
  }, []);
  return (
    <div className="flex flex-col items-center gap-3">
      <button className="btn btn-orange shimmer w-full max-w-xs !min-h-[60px] !text-xl" disabled={isPending || !injected} onClick={() => injected && connect({ connector: injected, chainId: CHAIN.id })}>
        {isPending ? "Connecting…" : "Connect wallet"}
      </button>
      {!hasWallet && (
        <p className="max-w-xs text-center text-sm text-muted">
          No wallet found. On a phone, open this page inside the Rabby Wallet app&apos;s browser. On desktop, install the Rabby or MetaMask extension.
        </p>
      )}
      {error && <p className="max-w-xs text-center text-sm font-extrabold text-danger">{error.message.split("\n")[0]}</p>}
    </div>
  );
}

export function Landing() {
  return (
    <section className="flex flex-col items-center gap-7 pt-6 text-center">
      <div className="pop"><Wordmark /></div>
      <h1 className="pop text-[2.6rem] leading-[1.05]" style={{ ["--i" as string]: 1 }}>
        Pay friends,<br />not <span className="text-acct">scammers.</span>
      </h1>
      <p className="pop max-w-xs text-lg text-muted" style={{ ["--i" as string]: 2 }}>
        Tap a friend&apos;s photo to pay them. Copycat addresses get caught and blocked automatically.
      </p>
      <div className="pop w-full" style={{ ["--i" as string]: 3 }}><ConnectButton /></div>
      <div className="pop sticker w-full p-5 text-left" style={{ ["--i" as string]: 4 }}>
        <h2 className="text-2xl">What&apos;s the trick?</h2>
        <p className="mt-2 text-base text-muted">
          Scammers make a wallet that looks the same as your friend&apos;s at the start and end, then send you a tiny payment so it shows in your history. Copy it by mistake and your money is gone.
        </p>
        <div className="mt-3 space-y-1.5 rounded-2xl border-[3px] border-ink bg-lilac p-3 font-mono text-xs">
          <div className="text-moneyin">real: 0xA1b2…7f3c9d…e5F6</div>
          <div className="text-danger">fake: 0xA1b2…1e8a04…e5F6</div>
        </div>
        <p className="mt-3 text-base text-muted">safesend. only pays people <b className="text-ink">you</b> added, and catches the copycats for you.</p>
      </div>
    </section>
  );
}

export function SwitchChainCard() {
  const { switchChain, isPending, error } = useSwitchChain();
  return (
    <div className="sticker tint-warn space-y-3 p-5 text-center">
      <div className="font-display text-2xl font-extrabold">Wrong network</div>
      <p className="text-base text-muted">safesend. needs your wallet on a different network. Tap below and approve the switch.</p>
      <button className="btn btn-orange" disabled={isPending} onClick={() => switchChain({ chainId: CHAIN.id })}>
        {isPending ? "Check your wallet…" : "Switch network"}
      </button>
      {error && <p className="text-sm font-extrabold text-danger">{error.message.split("\n")[0]}</p>}
    </div>
  );
}
