"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePublicClient } from "wagmi";
import { parseAbiItem, toEventSelector } from "viem";
import { fetchLogs } from "@/lib/logsApi";
import { CHAIN } from "@/lib/config";
import { REGISTRY } from "@/lib/contracts";

const EVENT = parseAbiItem("event AddressFlagged(address indexed owner, address indexed addr, uint8 reason, uint256 flaggedAt)");
// Same constraints as the other log scans: 200-block windows on the public RPC, progress cached on the device.
const WINDOW = 200n;
const CONCURRENCY = 4;
const LOOKBACK = 40000n; // ~2.2 hours on first load
const POLL_MS = 6000;
const KEY = `safesend:radar:${REGISTRY}`;

type Cache = { hi: string; map: Record<string, string[]> };

const read = (): Cache | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v ? (JSON.parse(v) as Cache) : null;
  } catch {
    return null;
  }
};

/**
 * Community Scam Radar: reads AddressFlagged events for ALL wallets (flags are public on-chain) and counts how many
 * different wallets each fake address tried to trick.
 */
export function useRadar() {
  const client = usePublicClient({ chainId: CHAIN.id });
  const [map, setMap] = useState<Record<string, string[]>>({});
  const [ready, setReady] = useState(false);
  const state = useRef<Cache>({ hi: "0", map: {} });

  useEffect(() => {
    if (!client) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const scan = async (from: bigint, to: bigint) => {
      const ranges: [bigint, bigint][] = [];
      for (let s = from; s <= to; s += WINDOW) ranges.push([s, s + WINDOW - 1n > to ? to : s + WINDOW - 1n]);
      const m = state.current.map;
      for (let i = 0; i < ranges.length; i += CONCURRENCY) {
        const batch = await Promise.all(ranges.slice(i, i + CONCURRENCY).map(([f, t]) => client.getLogs({ address: REGISTRY, event: EVENT, fromBlock: f, toBlock: t })));
        for (const logs of batch)
          for (const l of logs) {
            const a = (l.args.addr as string).toLowerCase();
            const o = (l.args.owner as string).toLowerCase();
            if (!(m[a] ??= []).includes(o)) m[a].push(o);
          }
      }
    };
    const persist = (hi: bigint) => {
      state.current.hi = String(hi);
      setMap({ ...state.current.map });
      try {
        localStorage.setItem(KEY, JSON.stringify(state.current));
      } catch {
        /* ignore */
      }
    };

    (async () => {
      try {
        const head = await client.getBlockNumber();
        const api = await fetchLogs({ address: REGISTRY, topic0: toEventSelector(EVENT) });
        if (api) {
          const m: Record<string, string[]> = {};
          for (const l of api) {
            const o = `0x${l.topics[1].slice(26)}`.toLowerCase();
            const a = `0x${l.topics[2].slice(26)}`.toLowerCase();
            if (!(m[a] ??= []).includes(o)) m[a].push(o);
          }
          state.current = { hi: String(head + 1n), map: m };
        }
        const cached = api ? null : read();
        if (cached) state.current = cached;
        const from = api ? head + 1n : cached ? BigInt(cached.hi) : head > LOOKBACK ? head - LOOKBACK : 0n;
        if (!api) await scan(from, head);
        if (stop) return;
        persist(head + 1n);
      } catch {
        /* partial data is fine */
      }
      if (!stop) setReady(true);
      const tick = async () => {
        if (stop) return;
        try {
          const head = await client.getBlockNumber();
          const hi = BigInt(state.current.hi);
          if (head >= hi) {
            await scan(hi, head);
            persist(head + 1n);
          }
        } catch {
          /* retry next tick */
        }
        timer = setTimeout(tick, POLL_MS);
      };
      timer = setTimeout(tick, POLL_MS);
    })();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [client]);

  /** How many different wallets this address has tried to trick (0 if it was never flagged). */
  const count = useCallback((addr: string) => map[addr.toLowerCase()]?.length ?? 0, [map]);
  return { count, total: Object.keys(map).length, ready };
}
