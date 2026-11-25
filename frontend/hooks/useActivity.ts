"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePublicClient } from "wagmi";
import { parseAbiItem, toEventSelector, type Address } from "viem";
import { fetchLogs, topicOf } from "@/lib/logsApi";
import { CHAIN } from "@/lib/config";
import { TESTUSD } from "@/lib/contracts";

const EVENT = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
// The public Base Sepolia RPC caps eth_getLogs at 200 blocks, so history is scanned in small windows.
const WINDOW = 200n;
const CONCURRENCY = 6;
const STEP = 6000n; // blocks per "look back" step (~20 min)
const FIRST_LOOKBACK = 36000n; // first load goes back ~2 h unless it already has enough items
const TRANSFER_TOPIC = toEventSelector(EVENT);
const ZERO = "0x0000000000000000000000000000000000000000";
const POLL_MS = 5000;

export type Activity = { hash: `0x${string}`; from: Address; to: Address; value: string; block: string; ts?: number };
type Cache = { lo: string; hi: string; items: Activity[] };
const key = (o: string) => `safesend:activity:${TESTUSD}:${o.toLowerCase()}`;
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
    localStorage.setItem(key(o), JSON.stringify({ ...c, items: c.items.slice(0, 200) }));
  } catch {
    /* ignore */
  }
};

/** TestUSD transfers in and out of `owner` (real on-chain logs), newest first, cached on the device. */
export function useActivity(owner: Address | undefined) {
  const client = usePublicClient({ chainId: CHAIN.id });
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(true);
  const state = useRef<{ lo: bigint; hi: bigint; items: Activity[] }>({ lo: 0n, hi: 0n, items: [] });
  const busy = useRef(false);

  const scan = useCallback(
    async (from: bigint, to: bigint, o: Address) => {
      if (!client || to < from) return [] as Activity[];
      const ranges: [bigint, bigint][] = [];
      for (let s = from; s <= to; s += WINDOW) ranges.push([s, s + WINDOW - 1n > to ? to : s + WINDOW - 1n]);
      const out: Activity[] = [];
      for (let i = 0; i < ranges.length; i += CONCURRENCY) {
        const batch = await Promise.all(
          ranges.slice(i, i + CONCURRENCY).flatMap(([f, t]) => [
            client.getLogs({ address: TESTUSD, event: EVENT, args: { from: o }, fromBlock: f, toBlock: t }),
            client.getLogs({ address: TESTUSD, event: EVENT, args: { to: o }, fromBlock: f, toBlock: t }),
          ]),
        );
        for (const logs of batch)
          for (const l of logs)
            out.push({
              hash: l.transactionHash as `0x${string}`,
              from: l.args.from as Address,
              to: l.args.to as Address,
              value: String(l.args.value),
              block: String(l.blockNumber),
            });
      }
      return out;
    },
    [client],
  );

  const publish = useCallback(
    async (o: Address) => {
      const seen = new Set<string>();
      const merged = state.current.items
        .filter((a) => {
          const k = `${a.hash}${a.from}${a.to}${a.value}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .sort((a, b) => Number(BigInt(b.block) - BigInt(a.block)));
      state.current.items = merged;
      // timestamps for what we display (cached with the item)
      if (client) {
        await Promise.all(
          merged.slice(0, 12).map(async (a) => {
            if (a.ts) return;
            try {
              a.ts = Number((await client.getBlock({ blockNumber: BigInt(a.block) })).timestamp);
            } catch {
              /* ignore */
            }
          }),
        );
      }
      setItems([...merged]);
      save(o, { lo: String(state.current.lo), hi: String(state.current.hi), items: merged });
    },
    [client],
  );

  const lookFurtherBack = useCallback(async () => {
    if (!client || !owner || busy.current || state.current.lo <= 0n) return;
    busy.current = true;
    setLoading(true);
    try {
      const to = state.current.lo - 1n;
      const from = to > STEP ? to - STEP + 1n : 0n;
      state.current.items.push(...(await scan(from, to, owner)));
      state.current.lo = from;
      if (from === 0n) setCanGoBack(false);
      await publish(owner);
    } catch {
      /* transient RPC error */
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [client, owner, scan, publish]);

  useEffect(() => {
    if (!client || !owner) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const o = owner;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems([]);
    setLoading(true);
    setCanGoBack(true);
    (async () => {
      try {
        const head = await client.getBlockNumber();
        // Full history from the server-side Etherscan proxy (falls back to the RPC scan below).
        const [out, inc] = await Promise.all([
          fetchLogs({ address: TESTUSD, topic0: TRANSFER_TOPIC, topic1: topicOf(o) }),
          fetchLogs({ address: TESTUSD, topic0: TRANSFER_TOPIC, topic2: topicOf(o) }),
        ]);
        const cached = out && inc ? null : load(o);
        if (out && inc) {
          const items: Activity[] = [...out, ...inc].map((l) => ({
            hash: l.transactionHash,
            from: `0x${l.topics[1].slice(26)}` as Address,
            to: `0x${l.topics[2].slice(26)}` as Address,
            value: String(BigInt(l.data)),
            block: String(l.blockNumber),
            ts: l.ts || undefined,
          }));
          state.current = { lo: 0n, hi: head + 1n, items };
          setCanGoBack(false);
        } else if (cached) {
          state.current = { lo: BigInt(cached.lo), hi: BigInt(cached.hi), items: cached.items };
          state.current.items.push(...(await scan(state.current.hi, head, o)));
          state.current.hi = head + 1n;
        } else {
          state.current = { lo: head + 1n, hi: head + 1n, items: [] };
          // walk backwards in steps until we have enough items or reach the first look-back limit
          while (!stop && state.current.items.length < 10 && head + 1n - state.current.lo < FIRST_LOOKBACK) {
            const to = state.current.lo - 1n;
            const from = to > STEP ? to - STEP + 1n : 0n;
            state.current.items.push(...(await scan(from, to, o)));
            state.current.lo = from;
            if (from === 0n) break;
          }
        }
        if (stop) return;
        await publish(o);
      } catch {
        /* show whatever we have */
      }
      if (!stop) setLoading(false);
      const tick = async () => {
        if (stop) return;
        try {
          const head = await client.getBlockNumber();
          if (head >= state.current.hi && !busy.current) {
            const found = await scan(state.current.hi, head, o);
            state.current.hi = head + 1n;
            if (found.length) {
              state.current.items.push(...found);
              await publish(o);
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
  }, [client, owner, scan, publish]);

  return { items, loading, canGoBack, lookFurtherBack, zero: ZERO };
}
