"use client";

import { useState } from "react";
import { useReadContracts } from "wagmi";
import { isAddress, type Address } from "viem";
import { REGISTRY, registryAbiT } from "@/lib/contracts";
import { useData, type Person } from "@/hooks/useData";
import { Photo, Sheet, SheetHeader, Sparkle } from "./ui";

/** "Who are you paying?": tap a favourite, or paste an address to check it first. */
export function PickSheet({
  onClose, onPick, onAdd, onProof,
}: { onClose: () => void; onPick: (p: Person) => void; onAdd: (address: string) => void; onProof: (address: string) => void }) {
  const { owner, people, flags, twinOf } = useData();
  const [v, setV] = useState("");
  const a = v.trim();
  const valid = isAddress(a, { strict: false });
  const { data } = useReadContracts({
    allowFailure: false,
    query: { enabled: valid, refetchInterval: 4000 },
    contracts: [
      { address: REGISTRY, abi: registryAbiT, functionName: "isVerifiedContact", args: [owner, a as Address] },
      { address: REGISTRY, abi: registryAbiT, functionName: "isFlagged", args: [owner, a as Address] },
    ],
  });
  const [verified, flagged] = (data as [boolean, boolean] | undefined) ?? [];
  const person = people.find((p) => p.address.toLowerCase() === a.toLowerCase());
  const twin = valid ? twinOf(a) : undefined;
  const known = flags.some((f) => f.address.toLowerCase() === a.toLowerCase());

  return (
    <Sheet label="Who are you paying?" onClose={onClose}>
      <SheetHeader title="Who are you paying?" onClose={onClose} />
      {people.length > 0 && (
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
          {people.map((p) => (
            <button key={p.address} onClick={() => onPick(p)} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 active:scale-95">
              <Photo src={p.photo} name={p.name} size={66} />
              <span className="w-full truncate text-center text-sm font-extrabold">{p.name}</span>
            </button>
          ))}
        </div>
      )}
      <div>
        <div className="mb-1.5 text-sm font-extrabold text-muted">Or check an address someone sent you</div>
        <input
          className="field font-mono !text-sm" placeholder="Paste an address (0x…)" value={v} aria-label="Paste an address"
          onChange={(e) => setV(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        />
        {a && !valid && <p className="mt-1.5 text-sm font-extrabold text-danger">That doesn&apos;t look like a valid address.</p>}
        {valid && !data && <p className="mt-1.5 text-sm text-muted">Checking…</p>}
      </div>

      {valid && data && flagged && (
        <div className="sticker pop relative space-y-2 overflow-hidden !bg-ink p-5 text-center text-white" role="alert">
          <Sparkle className="absolute left-4 top-4" size={18} /><Sparkle className="absolute right-5 top-8" size={14} delay={500} color="#fff" />
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white bg-danger font-display text-3xl font-extrabold text-ink">✋</div>
          <div className="font-display text-4xl font-extrabold text-danger">BLOCKED</div>
          <p className="text-base">
            {twin ? <>This is a fake that copies <b>{twin.name}</b>.</> : <>This address was caught as a scam.</>} It can&apos;t trick you into paying.
          </p>
          <button className="btn btn-lime btn-sm" onClick={() => onProof(a)}>{known ? "See proof" : "How we know"}</button>
        </div>
      )}
      {valid && data && !flagged && !verified && (
        <div className="sticker pop space-y-2 bg-[#fff1d6] p-5 text-center">
          <div className="font-display text-2xl font-extrabold">Not one of your people yet</div>
          <p className="text-base text-muted">
            safesend. only pays people you&apos;ve added yourself, so a lookalike can&apos;t slip in.
            {twin ? <> <b className="text-ink">Heads up: it looks a lot like {twin.name}.</b></> : null}
          </p>
          <button className="btn btn-orange btn-sm" onClick={() => onAdd(a)}>Add them first</button>
        </div>
      )}
      {valid && data && !flagged && verified && (
        <div className="sticker pop flex items-center gap-3 bg-lime/60 p-4">
          <Photo src={person?.photo} name={person?.name ?? "?"} size={56} />
          <div className="flex-1">
            <div className="font-display text-xl font-extrabold">{person?.name ?? "A favourite"}</div>
            <div className="text-sm font-extrabold text-moneyin">✓ Verified · safe to send</div>
          </div>
          <button className="btn btn-orange btn-sm" disabled={!person} onClick={() => person && onPick(person)}>Send</button>
        </div>
      )}
    </Sheet>
  );
}
