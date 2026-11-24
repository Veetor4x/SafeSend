"use client";

import { useState } from "react";
import { useBalance, useReadContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { formatUnits, parseEther, parseUnits, type Address } from "viem";
import { SAFESEND, safeSendAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS, type Contact } from "@/lib/contracts";
import { errMessage, short, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { Avatar } from "./Avatar";

type Step = { label: string; hash?: string; status: "wallet" | "pending" | "done" | "error"; error?: string };

export function SendSheet({ owner, contact, onClose }: { owner: Address; contact: Contact; onClose: () => void }) {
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
  const fmt = (v: bigint) => (asset === "ETH" ? Number(formatUnits(v, 18)).toFixed(5) : formatUnits(v, TUSD_DECIMALS));

  const upd = (i: number, p: Partial<Step>) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));

  async function go() {
    if (parsed === null) return;
    setBusy(true);
    const plan: Step[] = [];
    const needApprove = asset === "TUSD" && ((allowance as bigint | undefined) ?? 0n) < parsed;
    if (needApprove) plan.push({ label: "Allow SafeSend to move your TestUSD", status: "wallet" });
    plan.push({ label: `Send to ${contact.label}`, status: needApprove ? "pending" : "wallet" });
    setSteps(plan);
    let i = 0;
    try {
      if (needApprove) {
        await sendTx(
          { address: TESTUSD, abi: testUsdAbiT, functionName: "approve", args: [SAFESEND, parsed] },
          (h) => upd(0, { hash: h, status: "pending" }),
        );
        upd(0, { status: "done" });
        i = 1;
        upd(1, { status: "wallet" });
      }
      const call =
        asset === "ETH"
          ? { address: SAFESEND, abi: safeSendAbiT, functionName: "sendNative", args: [contact.address], value: parsed }
          : { address: SAFESEND, abi: safeSendAbiT, functionName: "send", args: [TESTUSD, contact.address, parsed] };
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

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-3xl bg-zinc-900 p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <Avatar src={contact.avatarURI} label={contact.label} size={56} />
          <div className="flex-1">
            <div className="text-lg font-bold">Send to {contact.label}</div>
            <div className="font-mono text-xs text-zinc-400">{short(contact.address)}</div>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-2xl text-zinc-400">×</button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(["TUSD", "ETH"] as const).map((a) => (
            <button
              key={a}
              disabled={busy}
              onClick={() => setAsset(a)}
              className={`rounded-xl py-3 font-semibold ${asset === a ? "bg-indigo-500 text-white" : "bg-white/10 text-zinc-300"}`}
            >
              {a === "TUSD" ? "TestUSD" : "ETH"}
            </button>
          ))}
        </div>

        <div>
          <input
            inputMode="decimal"
            placeholder="Amount"
            value={amount}
            disabled={busy}
            onChange={(e) => setAmount(e.target.value.replace(",", "."))}
            className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-4 text-2xl outline-none focus:border-indigo-400"
          />
          <p className="mt-1 text-xs text-zinc-400">Balance: {fmt(bal)} {asset === "ETH" ? "ETH" : "TestUSD"}</p>
          {tooMuch && <p className="text-xs text-red-400">Not enough balance.</p>}
        </div>

        {!finished && (
          <button disabled={busy || parsed === null || tooMuch} onClick={go} className="w-full rounded-xl bg-emerald-500 py-4 text-lg font-bold text-black disabled:opacity-40">
            {busy ? "Working…" : "Send"}
          </button>
        )}

        <ul className="space-y-2">
          {steps.map((s, k) => (
            <li key={k} className={`rounded-xl p-3 text-sm ${s.status === "error" ? "bg-red-500/15 text-red-200" : s.status === "done" ? "bg-emerald-500/15 text-emerald-200" : "bg-white/5 text-zinc-300"}`}>
              <div className="font-semibold">
                {s.status === "done" ? "✓ " : s.status === "error" ? "✗ " : "… "}
                {s.label}
                {s.status === "wallet" && " (confirm in wallet)"}
                {s.status === "pending" && " (waiting for network)"}
              </div>
              {s.error && <div className="mt-1">{s.error}</div>}
              {s.hash && (
                <a className="mt-1 block text-xs underline" target="_blank" rel="noreferrer" href={txUrl(s.hash)}>
                  View on Basescan
                </a>
              )}
            </li>
          ))}
        </ul>
        {finished && <button onClick={onClose} className="w-full rounded-xl bg-white/10 py-3 font-semibold">Done</button>}
      </div>
    </div>
  );
}
