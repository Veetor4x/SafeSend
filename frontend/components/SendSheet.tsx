"use client";

import { useState } from "react";
import { useBalance, useReadContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { formatUnits, parseEther, parseUnits } from "viem";
import { SAFESEND, safeSendAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS } from "@/lib/contracts";
import { errMessage, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { useData, type Person } from "@/hooks/useData";
import { Photo, Sheet, SheetHeader, Sparkle, TagChip } from "./ui";

type Step = { label: string; hash?: string; status: "wallet" | "pending" | "done" | "error"; error?: string };

export function SendSheet({ person, onClose }: { person: Person; onClose: () => void }) {
  const { owner } = useData();
  const qc = useQueryClient();
  const [asset, setAsset] = useState<"TUSD" | "ETH">("TUSD");
  const [amount, setAmount] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);

  const { data: eth } = useBalance({ address: owner });
  const { data: tusd } = useReadContract({ address: TESTUSD, abi: testUsdAbiT, functionName: "balanceOf", args: [owner] });
  const { data: allowance } = useReadContract({ address: TESTUSD, abi: testUsdAbiT, functionName: "allowance", args: [owner, SAFESEND] });

  let parsed: bigint | null = null;
  try {
    if (amount && Number(amount) > 0) parsed = asset === "ETH" ? parseEther(amount) : parseUnits(amount, TUSD_DECIMALS);
  } catch {
    parsed = null;
  }
  const bal = asset === "ETH" ? (eth?.value ?? 0n) : ((tusd as bigint | undefined) ?? 0n);
  const tooMuch = parsed !== null && parsed > bal;
  const upd = (i: number, p: Partial<Step>) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));

  async function go() {
    if (parsed === null) return;
    setBusy(true);
    const plan: Step[] = [];
    const needApprove = asset === "TUSD" && ((allowance as bigint | undefined) ?? 0n) < parsed;
    if (needApprove) plan.push({ label: "Okay the payment (one-time)", status: "wallet" });
    plan.push({ label: `Pay ${person.name}`, status: needApprove ? "pending" : "wallet" });
    setSteps(plan);
    let i = 0;
    try {
      if (needApprove) {
        await sendTx({ address: TESTUSD, abi: testUsdAbiT, functionName: "approve", args: [SAFESEND, parsed] }, (h) => upd(0, { hash: h, status: "pending" }));
        upd(0, { status: "done" });
        i = 1;
        upd(1, { status: "wallet" });
      }
      const call =
        asset === "ETH"
          ? { address: SAFESEND, abi: safeSendAbiT, functionName: "sendNative", args: [person.address], value: parsed }
          : { address: SAFESEND, abi: safeSendAbiT, functionName: "send", args: [TESTUSD, person.address, parsed] };
      await sendTx(call, (h) => upd(i, { hash: h, status: "pending" }));
      upd(i, { status: "done" });
      await qc.invalidateQueries();
    } catch (e) {
      upd(i, { status: "error", error: errMessage(e) });
    } finally {
      setBusy(false);
    }
  }
  const finished = steps.length > 0 && steps[steps.length - 1].status === "done";
  const label = asset === "ETH" ? `Send ${amount || "0"} ETH` : `Send $${amount || "0"}`;

  return (
    <Sheet label={`Send to ${person.name}`} onClose={onClose}>
      <SheetHeader title="Send" onClose={onClose} />
      <div className="flex items-center gap-4">
        <Photo src={person.photo} name={person.name} size={84} />
        <div className="min-w-0">
          <div className="font-display text-2xl font-extrabold leading-tight">{person.name}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <TagChip tag={person.tag} />
          </div>
          <div className="mt-1.5 text-sm font-extrabold text-moneyin">✓ Verified favourite · safe to send</div>
        </div>
      </div>

      {finished ? (
        <div className="sticker pop space-y-2 bg-lime p-5 text-center">
          <div className="flex justify-center gap-2"><Sparkle size={22} /><Sparkle size={16} delay={400} color="#fff" /><Sparkle size={22} delay={800} /></div>
          <div className="font-display text-3xl font-extrabold">Sent!</div>
          <p className="text-base">{asset === "ETH" ? `${amount} ETH` : `$${amount}`} is on its way to {person.name}.</p>
          <button className="btn btn-ink mt-2 w-full" onClick={onClose}>Done</button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            {(["TUSD", "ETH"] as const).map((a) => (
              <button key={a} className="chip chip-btn justify-center" aria-pressed={asset === a} disabled={busy} onClick={() => setAsset(a)}>
                {a === "TUSD" ? "$ Test USD" : "Ξ Test ETH"}
              </button>
            ))}
          </div>
          <div>
            <div className="sticker-flat flex items-center gap-2 px-4" style={{ minHeight: 84 }}>
              <span className="font-display text-4xl font-extrabold text-muted">{asset === "ETH" ? "Ξ" : "$"}</span>
              <input
                inputMode="decimal" placeholder="0" value={amount} disabled={busy} aria-label="Amount"
                onChange={(e) => setAmount(e.target.value.replace(",", "."))}
                className="w-full bg-transparent font-display text-5xl font-extrabold outline-none placeholder:text-ink/25"
              />
            </div>
            <p className="mt-1.5 text-sm text-muted">
              You have {asset === "ETH" ? Number(formatUnits(bal, 18)).toFixed(4) : `$${Number(formatUnits(bal, TUSD_DECIMALS)).toFixed(2)}`}
            </p>
            {tooMuch && <p className="text-sm font-extrabold text-danger">Not enough in your pocket.</p>}
          </div>
          <button className="btn btn-orange shimmer w-full !min-h-[60px] !text-xl" disabled={busy || parsed === null || tooMuch} onClick={go}>
            {busy ? "Working…" : label}
          </button>
        </>
      )}

      <ul className="space-y-2">
        {steps.map((s, k) => (
          <li key={k} className={`sticker-flat p-3 text-sm ${s.status === "error" ? "!bg-danger/25" : s.status === "done" ? "!bg-lime/50" : ""}`}>
            <div className="font-extrabold">
              {s.status === "done" ? "✓ " : s.status === "error" ? "✗ " : "… "}
              {s.label}
              {s.status === "wallet" && " · confirm in your wallet"}
              {s.status === "pending" && " · almost there"}
            </div>
            {s.error && <div className="mt-1 font-semibold">{s.error}</div>}
            {s.hash && <a className="mt-1 block text-xs underline" target="_blank" rel="noreferrer" href={txUrl(s.hash)}>See receipt</a>}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
