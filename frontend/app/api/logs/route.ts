import { NextResponse } from "next/server";
import addresses from "../../../../shared/addresses.json";

// Server-side proxy to the Etherscan v2 logs API (Base Sepolia). The API key never reaches the browser.
export const runtime = "nodejs";

const ALLOWED: Record<string, number> = {
  [addresses.ContactRegistry.toLowerCase()]: 57963015,
  [addresses.TestUSD.toLowerCase()]: 57963015,
  [addresses.SaveJar.toLowerCase()]: 63452561,
};
const HEX = /^0x[0-9a-fA-F]{64}$/;

// Etherscan's free tier allows only a few calls per second and the app asks for several logs at once:
// space the upstream calls out one after another.
let chain: Promise<void> = Promise.resolve();
function slot(): Promise<void> {
  const mine = chain.then(() => new Promise<void>((r) => setTimeout(r, 380)));
  chain = mine;
  return mine;
}

export async function GET(req: Request) {
  const key = process.env.ETHERSCAN_API_KEY;
  if (!key) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const q = new URL(req.url).searchParams;
  const address = (q.get("address") ?? "").toLowerCase();
  const from = ALLOWED[address];
  if (from === undefined) return NextResponse.json({ error: "address not allowed" }, { status: 400 });

  const u = new URL("https://api.etherscan.io/v2/api");
  u.searchParams.set("chainid", "84532");
  u.searchParams.set("module", "logs");
  u.searchParams.set("action", "getLogs");
  u.searchParams.set("address", address);
  u.searchParams.set("fromBlock", String(from));
  u.searchParams.set("toBlock", "latest");
  u.searchParams.set("page", "1");
  u.searchParams.set("offset", "1000");
  const topics = ["topic0", "topic1", "topic2"].filter((t) => q.get(t));
  for (const t of topics) {
    const v = q.get(t)!;
    if (!HEX.test(v)) return NextResponse.json({ error: "bad topic" }, { status: 400 });
    u.searchParams.set(t, v);
  }
  for (let i = 0; i < topics.length - 1; i++) u.searchParams.set(`${topics[i]}_${topics[i + 1].slice(5)}_opr`, "and");
  u.searchParams.set("apikey", key);

  // Etherscan's free tier allows only a few calls per second: retry politely when it says "rate limit".
  try {
    for (let attempt = 0; attempt < 6; attempt++) {
      await slot();
      const r = await fetch(u, { next: { revalidate: 10 } });
      const d = (await r.json()) as { status: string; message: string; result: unknown };
      if (d.status === "1" || d.message === "No records found")
        return NextResponse.json({ logs: Array.isArray(d.result) ? d.result : [] }, { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30" } });
      if (!/rate limit/i.test(`${d.message} ${String(d.result)}`)) break;
      await new Promise((res) => setTimeout(res, 500 * (attempt + 1)));
    }
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
