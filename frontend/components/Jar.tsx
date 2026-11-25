"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { formatUnits, maxUint256, parseUnits } from "viem";
import { JAR, jarAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS } from "@/lib/contracts";
import { errMessage, timeAgo, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { useData } from "@/hooks/useData";
import { Sparkle } from "./ui";

const usd = (v: bigint | undefined) => (v === undefined ? 0 : Number(formatUnits(v, TUSD_DECIMALS)));
const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

const left = (s: number) => {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
};

/** A cute jar that fills up. A coin drops in with a bounce and a sparkle when something is saved. */
export function JarArt({ level, drop, size = 96, coins = 0 }: { level: number; drop: number; size?: number; coins?: number }) {
  const h = Math.max(0, Math.min(1, level)) * 84;
  const n = Math.min(21, coins);
  return (
    <svg viewBox="0 0 100 124" width={size} height={size * 1.24} aria-hidden className="shrink-0">
      <defs>
        <clipPath id={`jar-body-${size}`}><path d="M22 28h56q8 0 8 8v62q0 14-14 14H28q-14 0-14-14V36q0-8 8-8z" /></clipPath>
      </defs>
      <path d="M22 28h56q8 0 8 8v62q0 14-14 14H28q-14 0-14-14V36q0-8 8-8z" fill="var(--card)" />
      <g clipPath={`url(#jar-body-${size})`}>
        {h > 0 && (
          <g className="jar-fill" key={`fill-${Math.round(h)}`}>
            <rect x="10" y={112 - h} width="80" height={h + 4} fill="#ffd84a" />
            {n === 0 && (<>
              <circle cx="34" cy={112 - h + 6} r="6" fill="#ffe98a" stroke="#22163d" strokeWidth="2" />
              <circle cx="52" cy={112 - h + 4} r="6" fill="#ffe98a" stroke="#22163d" strokeWidth="2" />
              <circle cx="70" cy={112 - h + 7} r="6" fill="#ffe98a" stroke="#22163d" strokeWidth="2" />
            </>)}
          </g>
        )}
        {Array.from({ length: n }, (_, i) => {
          const row = Math.floor(i / 3), col = i % 3;
          return (
            <circle key={i} className="coin-pop" style={{ animationDelay: `${i * 90}ms` }} cx={34 + col * 17 + (row % 2 ? 8 : 0)} cy={104 - row * 11} r="7.5" fill="#ffe98a" stroke="#22163d" strokeWidth="2" />
          );
        })}
      </g>
      <path d="M22 28h56q8 0 8 8v62q0 14-14 14H28q-14 0-14-14V36q0-8 8-8z" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M24 38v52" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" opacity=".25" />
      <rect x="26" y="12" width="48" height="16" rx="6" fill="var(--accent)" stroke="var(--ink)" strokeWidth="4" />
      {drop > 0 && (
        <g key={`coin-${drop}`} className="coin-drop">
          <circle cx="50" cy="56" r="11" fill="#ffd84a" stroke="#22163d" strokeWidth="3" />
          <text x="50" y="61" textAnchor="middle" fontSize="14" fontWeight="800" fill="#22163d" fontFamily="inherit">$</text>
        </g>
      )}
      {drop > 0 && (
        <g key={`sp-${drop}`}>
          <path className="twinkle" style={{ ["--d" as string]: 300 }} d="M88 22l2.2 5.8 5.8 2.2-5.8 2.2L88 38l-2.2-5.8L80 30l5.8-2.2z" fill="#ffd84a" stroke="var(--ink)" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

const levelOf = (dollars: number) => 1 - 1 / (1 + dollars / 5);

export function JarPill({ onOpen }: { onOpen: () => void }) {
  const { jar, jarDrop } = useData();
  const saved = usd(jar.saved);
  return (
    <button onClick={onOpen} aria-label="Open Piggy Jar" className="relative inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-ink bg-card pl-1.5 pr-3 text-[13px] font-extrabold shadow-[2px_2px_0_var(--shade)] transition-transform active:scale-95">
      <span key={`j${jarDrop}`} className={jarDrop > 0 ? "wiggle-once inline-flex" : "inline-flex"}><JarArt level={levelOf(saved)} drop={0} size={18} /></span>
      <span>Jar {jar.saved === undefined ? "…" : money(saved)}</span>
      <span aria-hidden className="text-muted">›</span>
      {jarDrop > 0 && <Sparkle key={`s${jarDrop}`} size={12} className="absolute -right-1 -top-1.5" />}
    </button>
  );
}

export function JarPage({ onClose }: { onClose: () => void }) {
  const { owner, jar, jarDrop, nameFor, refresh } = useData();
  const qc = useQueryClient();
  const [pct, setPct] = useState(1000);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState<string>();
  const [err, setErr] = useState<string>();
  const [amount, setAmount] = useState("");
  const now = useNow(jar.lockUntil > 0);
  const locked = jar.lockUntil > now;
  const on = (jar.bps ?? 0) > 0;
  const saved = usd(jar.saved);
  const tomorrow = new Date((now + 86_400) * 1000).toISOString().slice(0, 10);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setErr(undefined);
    try {
      await fn();
      await jar.refetch();
      await qc.invalidateQueries();
      refresh();
    } catch (e) {
      setErr(errMessage(e));
    } finally {
      setBusy(undefined);
    }
  }

  const setRule = (bps: number, lock: number) =>
    sendTx({ address: JAR, abi: jarAbiT, functionName: "setRule", args: [bps, BigInt(lock)] });

  function turnOn() {
    return run("Turning on…", async () => {
      let lock = jar.lockUntil;
      if (!locked && date) {
        lock = Math.floor(new Date(`${date}T23:59:59`).getTime() / 1000);
        if (lock <= Math.floor(Date.now() / 1000)) throw new Error("Pick a date in the future for the lock.");
      }
      if ((jar.allowance ?? 0n) < 10n ** 12n) {
        setBusy("Step 1 of 2: okay the jar (one time)…");
        await sendTx({ address: TESTUSD, abi: testUsdAbiT, functionName: "approve", args: [JAR, maxUint256] });
      }
      setBusy("Step 2 of 2: turning on auto-save…");
      await setRule(pct, lock);
    });
  }

  let parsed: bigint | null = null;
  try {
    if (amount && Number(amount) > 0) parsed = parseUnits(amount, TUSD_DECIMALS);
  } catch {
    parsed = null;
  }
  const tooMuch = parsed !== null && parsed > (jar.saved ?? 0n);

  return (
    <div className="slide-r fixed inset-0 z-50 overflow-y-auto bg-lilac" role="dialog" aria-modal="true" aria-label="Piggy Jar">
     <div className="mx-auto w-full max-w-[420px] space-y-3 px-4 pb-10 pt-4">
      <div className="flex items-center gap-2">
        <button onClick={onClose} aria-label="Back" className="btn btn-sm !min-w-11 !px-0 text-lg">←</button>
        <h1 className="text-2xl">Piggy Jar</h1>
      </div>
      <div className="flex flex-col items-center gap-1 py-1 text-center">
        <JarArt level={levelOf(saved)} drop={jarDrop} size={150} coins={Math.ceil(saved / 0.5)} />
        <div className="text-xs font-extrabold text-muted">Saved so far</div>
        <div className="font-display text-[34px] font-extrabold leading-none">{money(saved)}</div>
        <div className="text-xs text-muted">All time: {money(usd(jar.total))}</div>
      </div>

      {!on ? (
        <div className="space-y-3">
          <p className="text-base text-muted">
            Every time someone in your crew pays you, we move a little into your jar automatically. Money from fakes is never touched.
          </p>
          <div>
            <div className="mb-1.5 text-sm font-extrabold text-muted">How much to save from each payment?</div>
            <div className="grid grid-cols-3 gap-2">
              {[500, 1000, 2000].map((b) => (
                <button key={b} className="chip chip-btn justify-center" aria-pressed={pct === b} onClick={() => setPct(b)}>{b / 100}%</button>
              ))}
            </div>
          </div>
          {!locked && (
            <div>
              <label htmlFor="lock" className="mb-1.5 block text-sm font-extrabold text-muted">SafeLock <span className="font-semibold">(optional)</span></label>
              <input id="lock" type="date" min={tomorrow} value={date} onChange={(e) => setDate(e.target.value)} className="field" />
              <p className="mt-1 text-xs text-muted">Pick a date and you can&apos;t take money out until then. Handy if you&apos;d be tempted.</p>
            </div>
          )}
          <button className="btn btn-orange shimmer w-full" disabled={!!busy} onClick={turnOn}>{busy ?? "Turn on auto-save"}</button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="sticker-flat tint-ok flex items-center justify-between gap-2 p-3">
            <div className="text-base font-extrabold">Auto-save is on · {(jar.bps ?? 0) / 100}%</div>
            <button className="btn btn-sm" disabled={!!busy} onClick={() => run("Turning off…", async () => { await setRule(0, jar.lockUntil); })}>{busy === "Turning off…" ? "…" : "Turn off"}</button>
          </div>
          <div>
            <div className="mb-1.5 text-sm font-extrabold text-muted">Change how much</div>
            <div className="grid grid-cols-3 gap-2">
              {[500, 1000, 2000].map((b) => (
                <button key={b} className="chip chip-btn justify-center" aria-pressed={jar.bps === b} disabled={!!busy} onClick={() => run("Saving…", async () => { await setRule(b, jar.lockUntil); })}>{b / 100}%</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {locked && <div className="sticker-flat tint-warn p-3 text-sm font-extrabold">🔒 SafeLock: locked for {left(jar.lockUntil - now)} (until {new Date(jar.lockUntil * 1000).toLocaleDateString()})</div>}

      {saved > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-extrabold text-muted">Take money out</div>
          <div className="flex gap-2">
            <input className="field" inputMode="decimal" placeholder="Amount" value={amount} aria-label="Amount to take out" onChange={(e) => setAmount(e.target.value.replace(",", "."))} disabled={locked} />
            <button className="chip chip-btn" disabled={locked} onClick={() => setAmount(formatUnits(jar.saved ?? 0n, TUSD_DECIMALS))}>All</button>
          </div>
          {tooMuch && <p className="text-sm font-extrabold text-danger">That&apos;s more than your jar holds.</p>}
          <button
            className="btn btn-lime w-full" disabled={locked || !!busy || parsed === null || tooMuch}
            onClick={() => run("Withdrawing…", async () => { await sendTx({ address: JAR, abi: jarAbiT, functionName: "withdraw", args: [parsed] }); setAmount(""); })}
          >
            {locked ? `Locked · ${left(jar.lockUntil - now)}` : busy === "Withdrawing…" ? "Confirm in your wallet…" : "Withdraw"}
          </button>
        </div>
      )}

      {err && <p className="text-sm font-extrabold text-danger">{err}</p>}

      <div className="space-y-2">
        <div className="text-sm font-extrabold text-muted">History</div>
        {jar.events.length === 0 ? (
          <div className="sticker-flat p-3 text-center text-sm text-muted">{jar.loaded ? "Nothing saved yet. It will show up here." : "Loading…"}</div>
        ) : (
          <ul className="space-y-2">
            {jar.events.slice(0, 8).map((e) => (
              <li key={`${e.hash}${e.kind}`} className="sticker-flat flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold">{e.kind === "saved" ? `Saved from ${e.from ? (nameFor(e.from) ?? "someone") : "someone"}` : "Taken out"}</div>
                  <div className="text-xs text-muted">{e.ts ? timeAgo(e.ts) : ""}</div>
                </div>
                <a className={`font-display text-lg font-extrabold ${e.kind === "saved" ? "text-moneyin" : ""}`} href={txUrl(e.hash)} target="_blank" rel="noreferrer" aria-label="See receipt">
                  {e.kind === "saved" ? "+" : "−"}{money(usd(BigInt(e.amount)))}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-muted">Owner address: {owner.slice(0, 6)}…{owner.slice(-4)}</p>
     </div>
    </div>
  );
}
