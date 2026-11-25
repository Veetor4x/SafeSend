"use client";

import { useAccount } from "wagmi";
import { CHAIN } from "@/lib/config";
import { Landing, SwitchChainCard } from "@/components/WalletButtons";
import { Shell } from "@/components/Shell";
import { Wordmark } from "@/components/ui";

export default function Page() {
  const { address, chainId, status } = useAccount();
  if (status === "connecting" || status === "reconnecting")
    return <main className="mx-auto max-w-[460px] px-4 pt-24 text-center text-lg text-muted">Connecting…</main>;
  if (!address)
    return <main className="mx-auto w-full max-w-[460px] px-4 pb-10 pt-6"><Landing /></main>;
  if (chainId !== CHAIN.id)
    return (
      <main className="mx-auto w-full max-w-[460px] space-y-6 px-4 pt-8">
        <Wordmark />
        <SwitchChainCard />
      </main>
    );
  return <Shell owner={address} />;
}
