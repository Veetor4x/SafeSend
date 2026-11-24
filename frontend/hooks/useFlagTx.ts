"use client";

import { useQuery } from "@tanstack/react-query";
import { usePublicClient, useReadContract } from "wagmi";
import type { Address } from "viem";
import { CHAIN } from "@/lib/config";
import { REGISTRY, registryAbiT } from "@/lib/contracts";
import { findFlagTx } from "@/lib/flagTx";

const ck = (o: string, a: string, t: string) => `safesend:flagtx:${REGISTRY}:${o}:${a}:${t}`.toLowerCase();

/** Resolves the actual AddressFlagged tx hash for a flagged address (skipped when `known` is provided). */
export function useFlagTx(owner: Address, addr: Address | undefined, enabled: boolean) {
  const client = usePublicClient({ chainId: CHAIN.id });
  const { data: ts } = useReadContract({
    address: REGISTRY,
    abi: registryAbiT,
    functionName: "flaggedAt",
    args: [owner, addr as Address],
    query: { enabled: enabled && !!addr },
  });
  return useQuery({
    queryKey: ["flagTx", owner, addr, String(ts)],
    enabled: enabled && !!addr && !!client && typeof ts === "bigint" && ts > 0n,
    staleTime: Infinity,
    retry: 1,
    queryFn: async () => {
      const key = ck(owner, addr as string, String(ts));
      try {
        const c = localStorage.getItem(key);
        if (c) return c as `0x${string}`;
      } catch {
        /* ignore */
      }
      const h = (await findFlagTx(client!, owner, addr as Address, ts as bigint)) ?? null;
      if (h) {
        try {
          localStorage.setItem(key, h);
        } catch {
          /* ignore */
        }
      }
      return h;
    },
  });
}
