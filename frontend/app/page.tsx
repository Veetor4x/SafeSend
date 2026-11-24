"use client";

import { useAccount } from "wagmi";
import { CHAIN } from "@/lib/config";
import { Landing } from "@/components/Landing";
import { Footer } from "@/components/Footer";
import { Home } from "@/components/Home";
import { AccountPill, SwitchChainCard } from "@/components/WalletButtons";

export default function Page() {
  const { address, chainId, status } = useAccount();
  const connected = !!address;
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-6 pt-4">
      <header className="flex items-center justify-between">
        <span className="text-lg font-extrabold">🛡️ SafeSend</span>
        <AccountPill />
      </header>
      {status === "connecting" || status === "reconnecting" ? (
        <p className="pt-16 text-center text-zinc-400">Connecting…</p>
      ) : !connected ? (
        <Landing />
      ) : chainId !== CHAIN.id ? (
        <div className="pt-8">
          <SwitchChainCard />
        </div>
      ) : (
        <Home owner={address} />
      )}
      <Footer />
    </main>
  );
}
