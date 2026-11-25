"use client";

import { useEffect, useRef, useState } from "react";
import { usePublicClient } from "wagmi";
import { CHAIN } from "@/lib/config";
import { useQueryClient } from "@tanstack/react-query";
import { isAddress, type Address } from "viem";
import { PROFILES, profilesAbiT, REGISTRY, registryAbiT, TAGS } from "@/lib/contracts";
import { errMessage, short, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { photoToDataUri } from "@/lib/photo";
import { STICKER_AVATARS } from "@/lib/avatars";
import { useData, type Person } from "@/hooks/useData";
import { Photo, Sheet, SheetHeader } from "./ui";

export type ProfileMode = { kind: "edit"; person: Person } | { kind: "add"; prefill?: string };
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** One sheet for both "Edit a favourite" and "Add a favourite" (photo, tag, name). */
export function ProfileSheet({ mode, onClose }: { mode: ProfileMode; onClose: () => void }) {
  const { owner, people, twinOf, radar, move } = useData();
  const client = usePublicClient({ chainId: CHAIN.id });
  const [fee, setFee] = useState<number | null | "n/a">(null);
  const qc = useQueryClient();
  const editing = mode.kind === "edit" ? mode.person : undefined;
  const [addr, setAddr] = useState(mode.kind === "add" ? (mode.prefill ?? "") : "");
  const [name, setName] = useState(editing?.name ?? "");
  const [photo, setPhoto] = useState(editing?.photo ?? "");
  const [tag, setTag] = useState(editing?.tag ?? "");
  const [newTag, setNewTag] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [state, setState] = useState<"idle" | "wallet" | "pending" | "done" | "error">("idle");
  const [phase, setPhase] = useState("");
  const [hash, setHash] = useState<string>();
  const [err, setErr] = useState<string>();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);

  const a = addr.trim();
  const valid = isAddress(a, { strict: false });
  const isSelf = valid && a.toLowerCase() === owner.toLowerCase();
  const dup = valid && people.some((p) => p.address.toLowerCase() === a.toLowerCase());
  const twin = !editing && valid ? twinOf(a) : undefined;
  const addrErr = editing
    ? ""
    : a && !valid ? "That doesn't look like a valid address."
    : isSelf ? "That's your own address."
    : dup ? "They're already in your people."
    : people.length >= 20 ? "You've reached the 20 people limit." : "";
  const customTags = Array.from(new Set(people.map((p) => p.tag).filter((t) => t && !(TAGS as readonly string[]).includes(t))));
  const tagTooLong = newTag !== null && bytes(newTag.trim()) > 24;
  const busy = state === "wallet" || state === "pending";
  const canSave = !busy && name.trim().length > 0 && (editing ? true : valid && !addrErr) && !tagTooLong;

  const finalTagNow = newTag !== null ? newTag.trim() : tag;
  const changedNow = !!editing && (photo !== editing.photo || finalTagNow !== editing.tag || name.trim() !== editing.name) && name.trim().length > 0;
  useEffect(() => {
    if (!client || !editing || !changedNow) return;
    let stop = false;
    const t = setTimeout(async () => {
      try {
        const [gas, price] = await Promise.all([
          client.estimateContractGas({ address: PROFILES, abi: profilesAbiT, functionName: "setProfile", args: [editing.address, name.trim(), photo, finalTagNow], account: owner }),
          client.getGasPrice(),
        ]);
        if (!stop) setFee(Number(gas * price) / 1e18);
      } catch {
        if (!stop) setFee("n/a");
      }
    }, 400);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [client, editing, changedNow, name, photo, finalTagNow, owner]);
  const feeLabel = fee === null || fee === "n/a" || !changedNow ? "" : ` · fee ${Number(fee.toPrecision(2)).toFixed(8).replace(/0+$/, "").replace(/\.$/, "")} ETH`;

  async function pick(file?: File | null) {
    if (!file) return;
    setProcessing(true);
    setErr(undefined);
    try {
      setPhoto(await photoToDataUri(file));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't use that photo.");
    } finally {
      setProcessing(false);
    }
  }

  async function save() {
    setErr(undefined);
    setState("wallet");
    const finalTag = newTag !== null ? newTag.trim() : tag;
    try {
      let target: Address;
      if (editing) {
        target = editing.address;
      } else {
        target = a as Address;
        setPhase("Adding them to your people…");
        await sendTx({ address: REGISTRY, abi: registryAbiT, functionName: "addContact", args: [target, name.trim(), ""] }, (h) => {
          setHash(h);
          setState("pending");
        });
      }
      const changed = editing ? photo !== editing.photo || finalTag !== editing.tag || name.trim() !== editing.name : !!photo || !!finalTag;
      if (changed) {
        setPhase("Saving their name, photo & tag…");
        setState("wallet");
        await sendTx({ address: PROFILES, abi: profilesAbiT, functionName: "setProfile", args: [target, name.trim(), photo, finalTag] }, (h) => {
          setHash(h);
          setState("pending");
        });
      }
      setState("done");
      await qc.invalidateQueries();
      setTimeout(onClose, 900);
    } catch (e) {
      setErr(errMessage(e));
      setState("error");
    }
  }

  return (
    <Sheet label={editing ? "Edit favourite" : "Add favourite"} onClose={onClose}>
      <SheetHeader title={editing ? "Edit" : "Add a favourite"} onClose={onClose} />

      {!editing && (
        <div>
          <input
            className="field font-mono !text-sm" placeholder="Their wallet address (0x…)" value={addr} aria-label="Wallet address"
            onChange={(e) => setAddr(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          />
          {addrErr && <p className="mt-1.5 text-sm font-extrabold text-danger">{addrErr}</p>}
        </div>
      )}
      {!editing && valid && !addrErr && radar.count(a) > 0 && (
        <div className="sticker-flat tint-bad p-3 text-sm font-extrabold" role="alert">
          Careful: this address was caught tricking {radar.count(a)} SafeSend {radar.count(a) === 1 ? "user" : "users"}.
        </div>
      )}
      {twin && !addrErr && (
        <div className="sticker-flat tint-bad p-3 text-sm" role="alert">
          <b>⚠️ Careful: this looks just like {twin.name}.</b> It starts and ends the same. That&apos;s a classic scammer trick. Only add it if you&apos;re 100% sure it&apos;s a different real person.
        </div>
      )}

      <div className="flex flex-col items-center gap-3">
        <div className="relative">
          <Photo src={photo} name={name || "?"} size={88} />
          {processing && <div className="absolute inset-0 flex items-center justify-center rounded-[22px] bg-card/70 font-extrabold">…</div>}
        </div>
        <div className="grid w-full grid-cols-2 gap-3">
          <button className="btn btn-sm btn-lime" onClick={() => camera.current?.click()} disabled={busy}>📷 Take photo</button>
          <button className="btn btn-sm" onClick={() => library.current?.click()} disabled={busy}>🖼️ From photos</button>
        </div>
        <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={library} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="flex w-full items-center justify-between gap-2" role="group" aria-label="Sticker avatars">
          {STICKER_AVATARS.map((s) => (
            <button
              key={s.name} aria-label={`${s.name} avatar`} aria-pressed={photo === s.uri} onClick={() => setPhoto(s.uri)}
              className="relative flex min-h-11 min-w-11 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-ink transition-transform active:scale-90"
              style={{ width: 54, height: 54, boxShadow: photo === s.uri ? "3px 3px 0 var(--accent)" : undefined, outline: photo === s.uri ? "3px solid var(--accent)" : undefined }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.uri} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">Shrunk to a tiny picture and saved to your photo book on-chain.</p>
      </div>

      <div>
        <div className="mb-1.5 text-sm font-extrabold text-muted">Tag</div>
        <div className="flex flex-wrap gap-2">
          {[...TAGS, ...customTags].map((t) => (
            <button key={t} className="chip chip-btn" aria-pressed={newTag === null && tag === t} onClick={() => { setNewTag(null); setTag(tag === t ? "" : t); }}>
              {t}
            </button>
          ))}
          <button className="chip chip-btn" aria-pressed={newTag !== null} onClick={() => setNewTag(newTag === null ? "" : null)}>+ New tag</button>
        </div>
        {newTag !== null && (
          <>
            <input className="field mt-2" placeholder="e.g. Neighbour" value={newTag} maxLength={24} autoFocus aria-label="New tag" onChange={(e) => setNewTag(e.target.value)} />
            {tagTooLong && <p className="mt-1 text-sm font-extrabold text-danger">That tag is too long.</p>}
          </>
        )}
      </div>

      <div>
        <div className="mb-1.5 text-sm font-extrabold text-muted">Name</div>
        <input className="field" placeholder="e.g. Mum" value={name} maxLength={40} aria-label="Name" onChange={(e) => setName(e.target.value)} />
        {editing && (
          <p className="mt-1.5 text-xs text-muted">
            Saved for you on any phone. Wallet ending <span className="font-mono">{short(editing.address)}</span>
          </p>
        )}
      </div>

      <button className="btn btn-orange shimmer w-full !min-h-[48px]" disabled={!canSave} onClick={save}>
        {state === "wallet" ? "Confirm in your wallet…" : state === "pending" ? phase || "Saving…" : state === "done" ? "Saved ✓" : editing ? `Save${feeLabel}` : twin ? "Add anyway" : "Add favourite"}
      </button>
      {editing && (
        <div className="flex items-center justify-between gap-2 rounded-[14px] border-2 border-ink bg-card p-2">
          <span className="text-[13px] font-extrabold">Order in your crew</span>
          <div className="flex gap-2">
            <button className="btn btn-sm !min-w-11 !px-0" aria-label="Move up" onClick={() => move(editing.address, -1)}>↑</button>
            <button className="btn btn-sm !min-w-11 !px-0" aria-label="Move down" onClick={() => move(editing.address, 1)}>↓</button>
          </div>
        </div>
      )}
      {phase && busy && <p className="text-center text-sm text-muted">{phase}</p>}
      {hash && <a className="block text-center text-sm underline" target="_blank" rel="noreferrer" href={txUrl(hash)}>See receipt</a>}
      {err && <p className="text-sm font-extrabold text-danger">{err}</p>}
    </Sheet>
  );
}
