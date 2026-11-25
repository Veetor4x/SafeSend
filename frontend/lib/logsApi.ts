import type { Address } from "viem";

export type ApiLog = {
  address: Address; topics: `0x${string}`[]; data: `0x${string}`;
  blockNumber: bigint; transactionHash: `0x${string}`; ts: number;
};
const pad = (a: string) => `0x${a.toLowerCase().replace(/^0x/, "").padStart(64, "0")}`;
export const topicOf = pad;

/** Full history from the server-side Etherscan proxy. Returns null if it is unavailable (callers fall back to the RPC scan). */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function fetchLogs(p: { address: string; topic0?: string; topic1?: string; topic2?: string }): Promise<ApiLog[] | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetchOnce(p);
    if (r) return r;
    await sleep(700 * (attempt + 1));
  }
  return null;
}

async function fetchOnce(p: { address: string; topic0?: string; topic1?: string; topic2?: string }): Promise<ApiLog[] | null> {
  try {
    const u = new URLSearchParams({ address: p.address });
    if (p.topic0) u.set("topic0", p.topic0);
    if (p.topic1) u.set("topic1", p.topic1);
    if (p.topic2) u.set("topic2", p.topic2);
    const r = await fetch(`/api/logs?${u}`);
    if (!r.ok) return null;
    const d = (await r.json()) as { logs: Record<string, unknown>[] };
    return d.logs.map((l) => ({
      address: l.address as Address,
      topics: (l.topics as `0x${string}`[]).filter(Boolean),
      data: l.data as `0x${string}`,
      blockNumber: BigInt(l.blockNumber as string),
      transactionHash: l.transactionHash as `0x${string}`,
      ts: Number(BigInt((l.timeStamp as string) || "0x0")),
    }));
  } catch {
    return null;
  }
}
