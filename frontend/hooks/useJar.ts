"use client";

import { useEffect, useRef, useState } from "react";
import { usePublicClient, useReadContracts } from "wagmi";
import { parseEventLogs, type Address } from "viem";
import { CHAIN } from "@/lib/config";
import { fetchLogs, topicOf } from "@/lib/logsApi";
import { JAR, jarAbiT, TESTUSD, testUsdAbiT } from "@/lib/contracts";

// The public Base Sepolia RPC caps eth_getLogs at 200 blocks: scan in small windows, cache progress on the device.
const WINDOW = 200n;
const CONCURRENCY = 6;
const LOOKBACK = 36000n; // ~2 hours on first load
const POLL_MS = 4000;

export type JarEvent = { kind: "saved" | "withdrawn"; hash: `0x${string}`; block: string; amount: string; from?: Address; ts?: number };
type Cache = { hi: string; items: JarEvent[] };
const key = (o: string) => `safesend:jar:${JAR}:${o.toLowerCase()}`;
const load = (o: string): Cache | null => {
  try {
    const v = localStorage.getItem(key(o));
    return v ? (JSON.parse(v) as Cache) : null;
  } catch {
    return null;
  }
};
const save = (o: string, c: Cache) => {
  try {
    localStorage.setItem(key(o), JSON.stringify({ ...c, items: c.items.slice(0, 100) }));
  } catch {
    /* ignore */
  }
};

/** Everything about the owner's Piggy Jar: rule, savings, allowance, and a live history of saves and withdrawals. */
export function useJar(owner: Address | undefined, onSaved: (e: JarEvent) => void) {
  const client = usePublicClient({ chainId: CHAIN.id });
  const reads = useReadContracts({
    allowFailure: false,
    query: { enabled: !!owner, refetchInterval: 6000 },
    contracts: [
      { address: JAR, abi: jarAbiT, functionName: "rule", args: [owner as Address] },
      { address: JAR, abi: jarAbiT, functionName: "savedOf", args: [owner as Address] },
      { address: JAR, abi: jarAbiT, functionName: "totalSavedEver", args: [owner as Address] },
      { address: TESTUSD, abi: testUsdAbiT, functionName: "allowance", args: [owner as Address, JAR] },
    ],
  });
  const [events, setEvents] = useState<JarEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const items = useRef<JarEvent[]>([]);
  const onSavedRef = useRef(onSaved);
  useEffect(() => {
    onSavedRef.current = onSaved;
  });

  useEffect(() => {
    if (!client || !owner) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const o = owner.toLowerCase();
    let hi = 0n;
    items.current = [];
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEvents([]);
    setLoaded(false);

    const scan = async (from: bigint, to: bigint): Promise<JarEvent[]> => {
      const ranges: [bigint, bigint][] = [];
      for (let s = from; s <= to; s += WINDOW) ranges.push([s, s + WINDOW - 1n > to ? to : s + WINDOW - 1n]);
      const out: JarEvent[] = [];
      for (let i = 0; i < ranges.length; i += CONCURRENCY) {
        const batch = await Promise.all(ranges.slice(i, i + CONCURRENCY).map(([f, t]) => client.getLogs({ address: JAR, fromBlock: f, toBlock: t })));
        for (const raw of batch) {
          if (!raw.length) continue;
          const parsed = parseEventLogs({ abi: jarAbiT, logs: raw, eventName: ["Saved", "Withdrawn"] }) as unknown as {
            eventName: string; args: { owner: Address; from?: Address; amount: bigint }; transactionHash: `0x${string}`; blockNumber: bigint;
          }[];
          for (const l of parsed) {
            if (l.args.owner.toLowerCase() !== o) continue;
            out.push({
              kind: l.eventName === "Saved" ? "saved" : "withdrawn", hash: l.transactionHash, block: String(l.blockNumber),
              amount: String(l.args.amount), from: l.args.from,
            });
          }
        }
      }
      return out;
    };

    const publish = async () => {
      const seen = new Set<string>();
      const merged = items.current
        .filter((e) => {
          const k = `${e.hash}${e.kind}${e.amount}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .sort((a, b) => Number(BigInt(b.block) - BigInt(a.block)));
      items.current = merged;
      await Promise.all(
        merged.slice(0, 10).map(async (e) => {
          if (e.ts) return;
          try {
            e.ts = Number((await client.getBlock({ blockNumber: BigInt(e.block) })).timestamp);
          } catch {
            /* ignore */
          }
        }),
      );
      if (stop) return;
      setEvents([...merged]);
      save(owner, { hi: String(hi), items: merged });
    };

    (async () => {
      try {
        const head = await client.getBlockNumber();
        const api = await fetchLogs({ address: JAR, topic1: topicOf(o) });
        const cached = api ? null : load(owner);
        const from = cached ? BigInt(cached.hi) : head > LOOKBACK ? head - LOOKBACK : 0n;
        items.current = cached?.items ?? [];
        if (api) {
          const parsed = api.length
            ? (parseEventLogs({ abi: jarAbiT, logs: api.map((l) => ({ ...l, logIndex: 0, transactionIndex: 0, blockHash: "0x" as `0x${string}`, removed: false })) as never, eventName: ["Saved", "Withdrawn"] }) as unknown as {
                eventName: string; args: { from?: Address; amount: bigint }; transactionHash: `0x${string}`; blockNumber: bigint;
              }[])
            : [];
          const tsOf = new Map(api.map((l) => [l.transactionHash, l.ts]));
          for (const l of parsed)
            items.current.push({
              kind: l.eventName === "Saved" ? "saved" : "withdrawn", hash: l.transactionHash, block: String(l.blockNumber),
              amount: String(l.args.amount), from: l.args.from, ts: tsOf.get(l.transactionHash) || undefined,
            });
        } else items.current.push(...(await scan(from, head)));
        hi = head + 1n;
        if (stop) return;
        await publish();
      } catch {
        /* show what we have */
      }
      if (!stop) setLoaded(true);
      const tick = async () => {
        if (stop) return;
        try {
          const head = await client.getBlockNumber();
          if (head >= hi) {
            const found = await scan(hi, head);
            hi = head + 1n;
            if (found.length) {
              items.current.push(...found);
              await publish();
              found.filter((e) => e.kind === "saved").forEach((e) => onSavedRef.current(e));
            }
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
  }, [client, owner]);

  const d = reads.data as [readonly [number, bigint], bigint, bigint, bigint] | undefined;
  return {
    loaded,
    events,
    bps: d ? Number(d[0][0]) : undefined,
    lockUntil: d ? Number(d[0][1]) : 0,
    saved: d ? d[1] : undefined,
    total: d ? d[2] : undefined,
    allowance: d ? d[3] : undefined,
    refetch: reads.refetch,
  };
}
