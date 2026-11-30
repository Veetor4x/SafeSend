"use client";

import { useEffect, useState } from "react";
import { useBalance, usePublicClient, useReadContract, useReadContracts } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { formatEther, formatUnits, isAddress, parseEther, parseUnits, type Address } from "viem";
import { CHAIN } from "@/lib/config";
import { ethUsd } from "@/lib/price";
import { REGISTRY, registryAbiT, SAFESEND, safeSendAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS } from "@/lib/contracts";
import { errMessage } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { saveNote } from "@/lib/notes";
import { useData, type Person } from "@/hooks/useData";
import { Confetti, Photo, Sheet, Sparkle, TagChip } from "./ui";

type Step = "who" | "amount" | "review" | "sending" | "done";
type Asset = "TUSD" | "ETH";
type Sub = { label: string; status: "wallet" | "pending" | "done" | "error" };
export type Receipt = { hash: string; name: string; amount: string; asset: Asset };

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
/** Turns wallet/network error text into one calm sentence. */
function plainError(m: string): string {
  if (/cancel/i.test(m)) return "You cancelled it in your wallet. No problem, nothing was sent.";
  if (/rpc|wallet or|http|network|timeout|fetch/i.test(m)) return "Your wallet or the network had a hiccup. Nothing was sent. Give it a moment and try again.";
  if (/reverted|would fail/i.test(m)) return "The payment couldn't go through right now. Nothing was sent. Try again, or check the amount.";
  return m;
}
const trimNum = (s: string) => (s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s);
/** Rounds a decimal string DOWN to `places` digits, so "Max" never goes above the balance. */
const floorTo = (s: string, places: number) => {
  const [i, d = ""] = s.split(".");
  return trimNum(d.length > places ? `${i}.${d.slice(0, places)}` : s);
};

export function SendFlow({
  start, onClose, onAdd, onProof, onReceipt,
}: {
  start?: Person; onClose: () => void; onAdd: (address: string) => void; onProof: (address: string) => void; onReceipt: (r: Receipt) => void;
}) {
  const { owner, people, flags, twinOf, radar } = useData();
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>(start ? "amount" : "who");
  const [dir, setDir] = useState<"r" | "l">("r");
  const [person, setPerson] = useState<Person | undefined>(start);
  const [asset, setAsset] = useState<Asset>("TUSD"); // Dollars first; ETH is the second chip
  const [ethFee, setEthFee] = useState<bigint>();
  const [kept, setKept] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [subs, setSubs] = useState<Sub[]>([]);
  const [err, setErr] = useState<string>();
  const [hash, setHash] = useState<string>();

  const go = (s: Step, d: "r" | "l" = "r") => { setDir(d); setStep(s); };

  // ----- balances -----
  const { data: eth } = useBalance({ address: owner });
  const { data: tusd } = useReadContract({ address: TESTUSD, abi: testUsdAbiT, functionName: "balanceOf", args: [owner] });
  const { data: allowance } = useReadContract({ address: TESTUSD, abi: testUsdAbiT, functionName: "allowance", args: [owner, SAFESEND] });
  const bal = asset === "ETH" ? (eth?.value ?? 0n) : ((tusd as bigint | undefined) ?? 0n);
  const dec = asset === "ETH" ? 18 : TUSD_DECIMALS;
  const norm = amount.endsWith(".") ? amount.slice(0, -1) : amount;
  let parsed: bigint | null = null;
  try {
    if (norm && Number(norm) > 0) parsed = asset === "ETH" ? parseEther(norm) : parseUnits(norm, TUSD_DECIMALS);
  } catch {
    parsed = null;
  }
  const tooMuch = parsed !== null && parsed > bal;
  const haveText = asset === "ETH" ? `${Number(formatUnits(bal, 18)).toFixed(4)} ETH` : `$${Number(formatUnits(bal, TUSD_DECIMALS)).toFixed(2)}`;
  const shown = asset === "ETH" ? `${amount || "0"} ETH` : `$${amount || "0"}`;
  const chips = asset === "ETH" ? ["0.001", "0.005", "0.01"] : ["1", "5", "10"];
  const maxStr = (() => {
    if (asset === "TUSD") return floorTo(formatUnits(bal, TUSD_DECIMALS), 2);
    const keep = ethFee !== undefined ? ethFee * 2n : 50_000_000_000_000n; // keep back about twice the estimated fee
    return floorTo(formatUnits(bal > keep ? bal - keep : 0n, 18), 6);
  })();

  function press(k: string) {
    setKept(false);
    setAmount((a) => {
      if (k === "⌫") return a.slice(0, -1);
      if (k === ".") return a.includes(".") ? a : (a || "0") + ".";
      if (a === "0") return k;
      const [, d = ""] = a.split(".");
      if (a.includes(".") && d.length >= (asset === "ETH" ? 6 : 6)) return a;
      return a.length >= 12 ? a : a + k;
    });
  }

  // ----- real fee estimate (gas x current gas price), shown on the review step -----
  const client = usePublicClient({ chainId: CHAIN.id });
  // real fee estimate for an ETH send, so "Max" can keep back about twice that
  useEffect(() => {
    if (asset !== "ETH" || !client || !person) return;
    let stop = false;
    (async () => {
      try {
        const [gas, price] = await Promise.all([
          client.estimateContractGas({ address: SAFESEND, abi: safeSendAbiT, functionName: "sendNative", args: [person.address], value: 1n, account: owner }),
          client.getGasPrice(),
        ]);
        if (!stop) setEthFee(gas * price);
      } catch {
        /* fall back to the fixed reserve */
      }
    })();
    return () => {
      stop = true;
    };
  }, [asset, client, person, owner]);
  const [fee, setFee] = useState<{ eth: number; usd?: number } | "none" | null>(null);
  const needApproveNow = asset === "TUSD" && parsed !== null && ((allowance as bigint | undefined) ?? 0n) < parsed;
  useEffect(() => {
    if (step !== "review" || !client || !person || parsed === null) return;
    let stop = false;
    (async () => {
      try {
        const price = await client.getGasPrice();
        let gas = 0n;
        if (needApproveNow) {
          gas += await client.estimateContractGas({ address: TESTUSD, abi: testUsdAbiT, functionName: "approve", args: [SAFESEND, parsed], account: owner });
          gas += 110_000n; // the send itself can't be simulated until the approval is mined: typical cost
        } else if (asset === "ETH") {
          gas += await client.estimateContractGas({ address: SAFESEND, abi: safeSendAbiT, functionName: "sendNative", args: [person.address], value: parsed, account: owner });
        } else {
          gas += await client.estimateContractGas({ address: SAFESEND, abi: safeSendAbiT, functionName: "send", args: [TESTUSD, person.address, parsed], account: owner });
        }
        const eth = Number(formatEther(gas * price));
        const usdPrice = await ethUsd();
        if (!stop) setFee({ eth, usd: usdPrice ? eth * usdPrice : undefined });
      } catch {
        if (!stop) setFee("none");
      }
    })();
    return () => {
      stop = true;
    };
  }, [step, client, person, parsed, needApproveNow, asset, owner]);
  const feeText = (() => {
    if (fee === null) return "Fee: estimating…";
    if (fee === "none") return "Fee: a tiny amount (estimate unavailable)";
    const eth = Number(fee.eth.toPrecision(2)).toFixed(10).replace(/0+$/, "").replace(/\.$/, "");
    const usd = fee.usd === undefined ? "" : ` (≈ $${fee.usd < 0.1 ? fee.usd.toFixed(3) : fee.usd.toFixed(2)})`;
    return `Fee: ${eth} ETH${usd}`;
  })();

  // ----- step a: who -----
  const [v, setV] = useState("");
  const a = v.trim();
  const valid = isAddress(a, { strict: false });
  const { data: chk } = useReadContracts({
    allowFailure: false, query: { enabled: valid && step === "who", refetchInterval: 4000 },
    contracts: [
      { address: REGISTRY, abi: registryAbiT, functionName: "isVerifiedContact", args: [owner, a as Address] },
      { address: REGISTRY, abi: registryAbiT, functionName: "isFlagged", args: [owner, a as Address] },
    ],
  });
  const [verified, flagged] = (chk as [boolean, boolean] | undefined) ?? [];
  const pasted = people.find((p) => p.address.toLowerCase() === a.toLowerCase());
  const twin = valid ? twinOf(a) : undefined;
  const known = flags.some((f) => f.address.toLowerCase() === a.toLowerCase());

  // ----- step d: send -----
  async function send() {
    if (parsed === null || !person) return;
    setErr(undefined);
    setSubs([]);
    go("sending");
    const needApprove = asset === "TUSD" && ((allowance as bigint | undefined) ?? 0n) < parsed;
    const plan: Sub[] = [];
    if (needApprove) plan.push({ label: "Okay the payment (one time)", status: "wallet" });
    plan.push({ label: `Pay ${person.name}`, status: needApprove ? "pending" : "wallet" });
    setSubs(plan);
    const upd = (i: number, p: Partial<Sub>) => setSubs((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));
    let i = 0;
    try {
      if (needApprove) {
        await sendTx({ address: TESTUSD, abi: testUsdAbiT, functionName: "approve", args: [SAFESEND, parsed] }, () => upd(0, { status: "pending" }));
        upd(0, { status: "done" });
        i = 1;
        upd(1, { status: "wallet" });
      }
      const call =
        asset === "ETH"
          ? { address: SAFESEND, abi: safeSendAbiT, functionName: "sendNative", args: [person.address], value: parsed }
          : { address: SAFESEND, abi: safeSendAbiT, functionName: "send", args: [TESTUSD, person.address, parsed] };
      const h = await sendTx(call, () => upd(i, { status: "pending" }));
      upd(i, { status: "done" });
      setHash(h);
      saveNote(owner, h, note);
      go("done");
      await qc.invalidateQueries();
    } catch (e) {
      setErr(errMessage(e));
      upd(i, { status: "error" });
      go("review", "l");
    }
  }

  const titles: Record<Step, string> = { who: "Who are you paying?", amount: "How much?", review: "Check it over", sending: "Sending…", done: "All done" };
  const canClose = step !== "sending";

  return (
    <Sheet label="Send" onClose={canClose ? onClose : () => {}}>
      <div className="flex items-center justify-between gap-2">
        {(step === "amount" && !start) || step === "review" ? (
          <button className="btn btn-sm !min-w-11 !px-0 text-xl" aria-label="Back" onClick={() => go(step === "review" ? "amount" : "who", "l")}>←</button>
        ) : <span className="w-11" />}
        <h2 className="flex-1 text-center text-2xl">{titles[step]}</h2>
        {canClose && step !== "done" ? <button onClick={onClose} aria-label="Close" className="btn btn-sm !min-w-11 !px-0 text-xl">✕</button> : <span className="w-11" />}
      </div>

      <div key={step} className={dir === "r" ? "slide-r space-y-4" : "slide-l space-y-4"}>
        {step === "who" && (
          <>
            {people.length > 0 && (
              <div className="grid grid-cols-4 gap-3">
                {people.map((p) => (
                  <button key={p.address} onClick={() => { setPerson(p); go("amount"); }} className="flex flex-col items-center gap-1.5 active:scale-95">
                    <Photo src={p.photo} name={p.name} size={62} />
                    <span className="w-full truncate text-center text-sm font-extrabold">{p.name}</span>
                  </button>
                ))}
              </div>
            )}
            <div>
              <div className="mb-1.5 text-sm font-extrabold text-muted">Or paste an address</div>
              <input
                className="field font-mono !text-sm" placeholder="Paste an address (0x…)" value={v} aria-label="Paste an address"
                onChange={(e) => setV(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false}
              />
              {a && !valid && <p className="mt-1.5 text-sm font-extrabold text-danger">That doesn&apos;t look like a valid address.</p>}
              {valid && !chk && <p className="mt-1.5 text-sm text-muted">Checking…</p>}
            </div>
            {valid && chk && flagged && (
              <div className="sticker alert-card pop relative space-y-2 overflow-hidden p-5 text-center" role="alert">
                <Sparkle className="absolute left-4 top-4" size={18} /><Sparkle className="absolute right-5 top-8" size={14} delay={500} color="#fff" />
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white bg-dangerbg text-3xl">✋</div>
                <div className="font-display text-4xl font-extrabold on-alert-danger">BLOCKED</div>
                <p className="text-base">{twin ? <>This is a fake that copies <b>{twin.name}</b>.</> : <>This address was caught as a scam.</>} It can&apos;t trick you into paying.</p>
                {radar.count(a) > 0 && <p className="text-sm font-extrabold">This address tried to trick {radar.count(a)} {radar.count(a) === 1 ? "wallet" : "wallets"}.</p>}
                <button className="btn btn-lime btn-sm" onClick={() => onProof(a)}>{known ? "See proof" : "How we know"}</button>
              </div>
            )}
            {valid && chk && !flagged && !verified && (
              <div className="sticker tint-warn pop space-y-2 p-5 text-center">
                {radar.count(a) > 0 && <p className="text-base font-extrabold text-danger" role="alert">Careful: this address was caught tricking {radar.count(a)} SafeSend {radar.count(a) === 1 ? "user" : "users"}.</p>}
                <div className="font-display text-2xl font-extrabold">Not in your crew yet</div>
                <p className="text-base text-muted">
                  Add them first. safesend. only pays people you&apos;ve added yourself, so a lookalike can&apos;t slip in.
                  {twin ? <> <b className="text-ink">Heads up: it looks a lot like {twin.name}.</b></> : null}
                </p>
                <button className="btn btn-orange btn-sm" onClick={() => onAdd(a)}>Add them to my crew</button>
              </div>
            )}
            {valid && chk && !flagged && verified && (
              <div className="sticker tint-ok pop flex items-center gap-3 p-4">
                <Photo src={pasted?.photo} name={pasted?.name ?? "?"} size={56} />
                <div className="flex-1">
                  <div className="font-display text-xl font-extrabold">{pasted?.name ?? "Someone in your crew"}</div>
                  <div className="text-sm font-extrabold text-moneyin">✓ Verified · safe to send</div>
                </div>
                <button className="btn btn-orange btn-sm" disabled={!pasted} onClick={() => { if (pasted) { setPerson(pasted); go("amount"); } }}>Pick</button>
              </div>
            )}
          </>
        )}

        {step === "amount" && person && (
          <>
            <div className="flex items-center gap-3">
              <Photo src={person.photo} name={person.name} size={52} />
              <div className="min-w-0 flex-1"><div className="truncate font-display text-xl font-extrabold">To {person.name}</div><TagChip tag={person.tag} /></div>
              <div className="flex gap-1">
                {(["TUSD", "ETH"] as const).map((x) => (
                  <button key={x} className="chip chip-btn" aria-pressed={asset === x} onClick={() => { setAsset(x); setAmount(""); setKept(false); }}>{x === "TUSD" ? "Dollars" : "ETH"}</button>
                ))}
              </div>
            </div>
            <div className="text-center">
              <div className="font-display text-[3.4rem] font-extrabold leading-none tracking-tight" style={{ fontSize: shown.length > 13 ? 30 : shown.length > 10 ? 38 : undefined }} aria-live="polite">{shown}</div>
              <div className="mt-1.5 text-sm text-muted">You have {haveText}</div>
              {kept && asset === "ETH" && amount === maxStr && <div className="text-xs font-extrabold text-muted">Keeping a little for fees</div>}
              {tooMuch && <div className="text-sm font-extrabold text-danger">That&apos;s more than you have.</div>}
            </div>
            <div className="flex justify-center gap-2">
              {chips.map((c) => (
                <button key={c} className="chip chip-btn !px-3 whitespace-nowrap" disabled={Number(c) * 10 ** dec > Number(bal)} onClick={() => setAmount(c)}>{asset === "ETH" ? `${c} ETH` : `$${c}`}</button>
              ))}
              <button className="chip chip-btn" disabled={bal === 0n} onClick={() => { setAmount(maxStr); setKept(asset === "ETH"); }}>Max</button>
            </div>
            <div className="grid grid-cols-3 gap-3" role="group" aria-label="Keypad">
              {KEYS.map((k) => (
                <button key={k} className="key" aria-label={k === "⌫" ? "Delete" : k} onClick={() => press(k)}>{k}</button>
              ))}
            </div>
            <div>
              <label htmlFor="note" className="mb-1.5 block text-sm font-extrabold text-muted">What&apos;s it for? <span className="font-semibold">(optional)</span></label>
              <input id="note" className="field" placeholder="Add a note (stays on this phone)" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} />
            </div>
            <button className="btn btn-orange w-full !min-h-[48px]" disabled={parsed === null || tooMuch} onClick={() => go("review")}>Review</button>
          </>
        )}

        {step === "review" && person && (
          <>
            <div className="sticker space-y-3 p-5 text-center">
              <div className="flex justify-center"><Photo src={person.photo} name={person.name} size={64} /></div>
              <div className="font-display text-2xl font-extrabold">{person.name}</div>
              <div className="flex justify-center"><TagChip tag={person.tag} /></div>
              <div className="font-display text-5xl font-extrabold">{shown}</div>
              {note.trim() && <p className="text-base text-muted">For: {note.trim()}</p>}
              <div className="text-base font-extrabold text-moneyin">Verified ✓ safe to send</div>
              <div className="text-xs text-muted">{feeText}</div>
            </div>
            {err && (
              <div className="sticker-flat tint-bad space-y-2 p-4" role="alert">
                <div className="font-extrabold">That didn&apos;t go through.</div>
                <p className="text-sm font-semibold">{plainError(err)}</p>
                <p className="text-sm text-muted">Nothing was taken from you.</p>
              </div>
            )}
            <button className="btn btn-orange shimmer w-full !min-h-[48px] !text-xl" onClick={send}>{err ? "Try again" : `Send ${shown}`}</button>
          </>
        )}

        {step === "sending" && person && (
          <div className="space-y-5 py-4 text-center">
            <div className="bob flex justify-center"><Photo src={person.photo} name={person.name} size={72} /></div>
            <div className="font-display text-2xl font-extrabold">Sending to {person.name}…</div>
            <div aria-hidden>{[0, 1, 2].map((k) => <span key={k} className="dot" style={{ ["--k" as string]: k }} />)}</div>
            <ul className="space-y-2 text-left">
              {subs.map((s, k) => (
                <li key={k} className="sticker-flat p-3 text-sm font-extrabold">
                  {s.status === "done" ? "✓ " : "… "}{s.label}
                  <span className="font-semibold text-muted">{s.status === "wallet" ? " · confirm in your wallet" : s.status === "pending" ? " · almost there" : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {step === "done" && person && (
          <div className="relative space-y-3 py-2 text-center">
            <Confetti />
            <svg viewBox="0 0 64 64" width="96" height="96" className="mx-auto" aria-hidden>
              <circle cx="32" cy="32" r="28" fill="var(--second)" stroke="var(--ink)" strokeWidth="3.5" />
              <path className="draw" d="M19 33l9 9 18-19" fill="none" stroke="var(--onp)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="font-display text-3xl font-extrabold">Sent {shown} to {person.name}</div>
            {note.trim() && <p className="text-base text-muted">For: {note.trim()}</p>}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button className="btn btn-lime" onClick={() => hash && onReceipt({ hash, name: person.name, amount: shown, asset })}>See receipt</button>
              <button className="btn btn-ink" onClick={onClose}>Done</button>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
