"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePublicClient, useReadContracts } from "wagmi";
import { parseAbiItem, toEventSelector, type Address } from "viem";
import { fetchLogs, topicOf } from "@/lib/logsApi";
import { REGISTRY, registryAbiT, REASONS, type Flag } from "@/lib/contracts";
import { CHAIN } from "@/lib/config";

const EVENT = parseAbiItem(
  "event AddressFlagged(address indexed owner, address indexed addr, uint8 reason, uint256 flaggedAt)",
);
const POLL_MS = 3000;
const FLAG_TOPIC = toEventSelector(EVENT);
// The public Base Sepolia RPC caps eth_getLogs at 200 blocks, so history is scanned in small windows.
// A better RPC (NEXT_PUBLIC_BASE_SEPOLIA_RPC) can raise these via NEXT_PUBLIC_LOGS_WINDOW / NEXT_PUBLIC_LOGS_LOOKBACK.
const WINDOW = BigInt(process.env.NEXT_PUBLIC_LOGS_WINDOW ?? "200");
const FALLBACK_LOOKBACK = BigInt(process.env.NEXT_PUBLIC_LOGS_LOOKBACK ?? "40000");
const CONCURRENCY = 6;

type Cache = { fromBlock: string; logs: SavedFlag[] };
type SavedFlag = { address: Address; reason: number; txHash: `0x${string}`; flaggedAt: string; block: string };

const key = (o: string) => `safesend:flags:${REGISTRY}:${o.toLowerCase()}`;
function load(o: string): Cache | null {
  try {
    const v = localStorage.getItem(key(o));
    return v ? (JSON.parse(v) as Cache) : null;
  } catch {
    return null;
  }
}
function save(o: string, c: Cache) {
  try {
    localStorage.setItem(key(o), JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

/**
 * AddressFlagged history + live polling for one owner.
 * The public Base RPC limits getLogs ranges, so we scan in small windows (halving on error)
 * and cache progress in localStorage. Flags that were later unflagged are dropped via an on-chain isFlagged check.
 */
export function useFlags(owner: Address | undefined, onNew: (f: Flag) => void) {
  const client = usePublicClient({ chainId: CHAIN.id });
  const [all, setAll] = useState<SavedFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const cursor = useRef<bigint | null>(null);
  const live = useRef(false);
  const seen = useRef(new Set<string>());
  const onNewRef = useRef(onNew);
  useEffect(() => {
    onNewRef.current = onNew;
  });

  const scan = useCallback(
    async (from: bigint, to: bigint, o: Address) => {
      if (!client) return [] as SavedFlag[];
      const ranges: [bigint, bigint][] = [];
      for (let s = from; s <= to; s += WINDOW) ranges.push([s, s + WINDOW - 1n > to ? to : s + WINDOW - 1n]);
      const out: SavedFlag[] = [];
      for (let i = 0; i < ranges.length; i += CONCURRENCY) {
        const batch = await Promise.all(
          ranges.slice(i, i + CONCURRENCY).map(([f, t]) =>
            client.getLogs({ address: REGISTRY, event: EVENT, args: { owner: o }, fromBlock: f, toBlock: t }),
          ),
        );
        for (const logs of batch)
          for (const l of logs)
            out.push({
              address: l.args.addr as Address,
              reason: Number(l.args.reason),
              txHash: l.transactionHash as `0x${string}`,
              flaggedAt: String(l.args.flaggedAt),
              block: String(l.blockNumber),
            });
      }
      return out;
    },
    [client],
  );

  useEffect(() => {
    if (!client || !owner) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const o = owner;
    seen.current = new Set();
    live.current = false;
    cursor.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAll([]);
    setLoading(true);

    const merge = (add: SavedFlag[], announce: boolean) => {
      const fresh = add.filter((f) => !seen.current.has(f.txHash + f.address));
      if (!fresh.length) return;
      fresh.forEach((f) => seen.current.add(f.txHash + f.address));
      setAll((prev) => [...prev, ...fresh]);
      if (announce)
        fresh.forEach((f) =>
          onNewRef.current({
            address: f.address,
            reason: REASONS[f.reason as 1 | 2] ?? "LOOKALIKE",
            txHash: f.txHash,
            flaggedAt: Number(f.flaggedAt),
          }),
        );
    };

    const persist = () => {
      if (cursor.current === null) return;
      save(o, { fromBlock: String(cursor.current), logs: [] });
    };

    (async () => {
      try {
        const head = await client.getBlockNumber();
        // Full history from the server-side Etherscan proxy; the RPC scan below is the fallback.
        const api = await fetchLogs({ address: REGISTRY, topic0: FLAG_TOPIC, topic1: topicOf(o) });
        const cached = api ? null : load(o);
        const startBlock = cached ? BigInt(cached.fromBlock) : head > FALLBACK_LOOKBACK ? head - FALLBACK_LOOKBACK : 0n;
        if (cached) merge(cached.logs, false);
        const found: SavedFlag[] = api
          ? api.map((l) => ({
              address: (`0x${l.topics[2].slice(26)}`) as Address,
              reason: Number(BigInt(`0x${l.data.slice(2, 66)}`)),
              txHash: l.transactionHash,
              flaggedAt: String(BigInt(`0x${l.data.slice(66, 130)}`)),
              block: String(l.blockNumber),
            }))
          : await scan(startBlock, head, o);
        if (stop) return;
        merge(found, false);
        cursor.current = head + 1n;
        const prior = cached?.logs ?? [];
        save(o, { fromBlock: String(head + 1n), logs: [...prior, ...found] });
        live.current = true;
        setLoading(false);
      } catch {
        if (!stop) setLoading(false);
        live.current = true;
        cursor.current = cursor.current ?? null;
      }
      const tick = async () => {
        if (stop) return;
        try {
          const head = await client.getBlockNumber();
          if (cursor.current === null) cursor.current = head;
          if (head >= cursor.current) {
            const found = await scan(cursor.current, head, o);
            if (stop) return;
            cursor.current = head + 1n;
            if (found.length) {
              merge(found, true);
              const c = load(o);
              save(o, { fromBlock: String(head + 1n), logs: [...(c?.logs ?? []), ...found] });
            } else persist();
          }
        } catch {
          /* transient RPC error: retry next tick */
        }
        timer = setTimeout(tick, POLL_MS);
      };
      timer = setTimeout(tick, POLL_MS);
    })();

    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [client, owner, scan]);

  // Keep only addresses still flagged on-chain (handles unflag).
  const uniq = Array.from(new Map(all.map((f) => [f.address.toLowerCase(), f])).values());
  const status = useReadContracts({
    allowFailure: false,
    query: { enabled: uniq.length > 0 && !!owner, refetchInterval: 6000 },
    contracts: uniq.map((f) => ({ address: REGISTRY, abi: registryAbiT, functionName: "isFlagged", args: [owner, f.address] })),
  });
  const flags: Flag[] = uniq
    .filter((_, i) => (status.data ? status.data[i] === true : true))
    .map((f) => ({ address: f.address, reason: REASONS[f.reason as 1 | 2] ?? "LOOKALIKE", txHash: f.txHash, flaggedAt: Number(f.flaggedAt) }))
    .sort((a, b) => b.flaggedAt - a.flaggedAt);

  return { flags, stopped: uniq.length, loading, refetchStatus: status.refetch };
}
