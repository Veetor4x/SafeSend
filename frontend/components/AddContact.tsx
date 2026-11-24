"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAddress, type Address } from "viem";
import { REGISTRY, registryAbiT, type Contact } from "@/lib/contracts";
import { errMessage, isLookalike, short, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { Avatar } from "./Avatar";

const input = "w-full rounded-xl border border-white/10 bg-black/40 px-3 py-3 text-base outline-none focus:border-indigo-400";

export function AddContact({
  owner,
  contacts,
  prefill,
  onClose,
}: {
  owner: Address;
  contacts: Contact[];
  prefill?: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [addr, setAddr] = useState(prefill ?? "");
  const [label, setLabel] = useState("");
  const [photo, setPhoto] = useState("");
  const [state, setState] = useState<"idle" | "wallet" | "pending" | "done" | "error">("idle");
  const [hash, setHash] = useState<string>();
  const [err, setErr] = useState<string>();

  const a = addr.trim();
  const valid = isAddress(a, { strict: false });
  const isSelf = valid && a.toLowerCase() === owner.toLowerCase();
  const dup = valid && contacts.some((c) => c.address.toLowerCase() === a.toLowerCase());
  const twin = valid ? contacts.find((c) => isLookalike(c.address, a)) : undefined;
  const addrErr = a && !valid ? "That doesn't look like a valid address (0x + 40 characters)." : isSelf ? "That's your own address." : dup ? "Already in your contacts." : contacts.length >= 20 ? "Contact limit (20) reached." : "";
  const canSubmit = valid && !addrErr && label.trim().length > 0 && state !== "wallet" && state !== "pending";

  async function submit() {
    setState("wallet");
    setErr(undefined);
    try {
      await sendTx(
        { address: REGISTRY, abi: registryAbiT, functionName: "addContact", args: [a as Address, label.trim(), photo.trim()] },
        (h) => {
          setHash(h);
          setState("pending");
        },
      );
      setState("done");
      await qc.invalidateQueries();
      setTimeout(onClose, 1200);
    } catch (e) {
      setErr(errMessage(e));
      setState("error");
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">Add a contact</h3>
        <button onClick={onClose} className="text-sm text-zinc-400">Cancel</button>
      </div>
      <div>
        <input className={input} placeholder="Wallet address (0x…)" value={addr} onChange={(e) => setAddr(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        {addrErr && <p className="mt-1 text-xs text-red-400">{addrErr}</p>}
      </div>
      {twin && !addrErr && (
        <div className="rounded-xl border border-red-500 bg-red-500/15 p-3 text-sm text-red-200" role="alert">
          <b>⚠️ Warning: lookalike address.</b> It starts and ends the same as <b>{twin.label}</b> ({short(twin.address)}). This is the pattern
          scammers use. Only add it if you are 100% sure it&apos;s a different, real person.
        </div>
      )}
      <input className={input} placeholder="Name (e.g. Mum)" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} />
      <div className="flex items-center gap-3">
        <Avatar src={photo.trim()} label={label || "?"} size={56} />
        <input className={input} placeholder="Photo URL (https://…)" value={photo} onChange={(e) => setPhoto(e.target.value)} autoCapitalize="none" />
      </div>
      <button
        disabled={!canSubmit}
        onClick={submit}
        className={`w-full rounded-xl py-3 font-semibold text-white disabled:opacity-40 ${twin ? "bg-red-600" : "bg-indigo-500"}`}
      >
        {state === "wallet" ? "Confirm in wallet…" : state === "pending" ? "Saving…" : state === "done" ? "Added ✓" : twin ? "Add anyway" : "Add contact"}
      </button>
      {hash && <a className="block text-center text-xs text-indigo-300 underline" target="_blank" rel="noreferrer" href={txUrl(hash)}>View on Basescan</a>}
      {err && <p className="text-sm text-red-400">{err}</p>}
    </div>
  );
}
