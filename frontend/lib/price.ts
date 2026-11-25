// ETH price in USD from a free, key-less API (CoinGecko). Cached for 5 minutes; returns undefined if it fails.
let cache: { at: number; usd: number } | null = null;

export async function ethUsd(): Promise<number | undefined> {
  if (cache && Date.now() - cache.at < 300_000) return cache.usd;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd", { signal: ctl.signal });
    clearTimeout(t);
    const j = (await r.json()) as { ethereum?: { usd?: number } };
    const usd = j.ethereum?.usd;
    if (typeof usd !== "number" || !(usd > 0)) return undefined;
    cache = { at: Date.now(), usd };
    return usd;
  } catch {
    return undefined;
  }
}
