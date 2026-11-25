"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { formatUnits, parseUnits, type Address } from "viem";
import { REGISTRY, registryAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS, type Flag } from "@/lib/contracts";
import { errMessage, timeAgo, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { useData, type Person } from "@/hooks/useData";
import { getNotes } from "@/lib/notes";
import { JarCard } from "./Jar";
import { Photo, Pencil, ShieldBadge, Sparkle, TagChip, Ticker } from "./ui";

const ROT = [-5, 3, -2];
const TAPE = ["", "tape-b", "tape-c"];

export function Polaroid({ p, i, onSend, onEdit }: { p: Person; i: number; onSend: (p: Person) => void; onEdit: (p: Person) => void }) {
  return (
    <div className="pop relative" style={{ ["--i" as string]: i + 3 }}>
      <div className="bob" style={{ ["--rot" as string]: `${ROT[i % 3]}deg`, ["--i" as string]: i }}>
        <div className={`polaroid ${TAPE[i % 3]}`}>
          <button onClick={() => onSend(p)} className="block w-full text-left transition-transform active:scale-[.97]" aria-label={`Send to ${p.name}`}>
            <div className="aspect-square w-full overflow-hidden rounded-[10px]">
              <Photo src={p.photo} name={p.name} size={200} className="!h-full !w-full !rounded-[10px] !border-2" />
            </div>
            <div className="mt-2 truncate font-display text-lg font-extrabold leading-tight">{p.name}</div>
            <div className="mt-1 min-h-7"><TagChip tag={p.tag} /></div>
          </button>
          <button
            onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`}
            className="absolute -right-3 -top-4 flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-ink bg-[#ffd84a] shadow-[2px_2px_0_var(--shade)] transition-transform active:scale-90"
          >
            <Pencil />
          </button>
        </div>
      </div>
    </div>
  );
}

function ScamAlert({ flag, onProof }: { flag: Flag; onProof: (a: string) => void }) {
  const { twinOf, radar } = useData();
  const n = radar.count(flag.address);
  const twin = twinOf(flag.address);
  return (
    <section className="pop sticker alert-card relative overflow-hidden p-5" style={{ ["--i" as string]: 2 }} role="alert">
      <Sparkle className="absolute right-6 top-4" size={20} />
      <Sparkle className="absolute right-16 top-12" size={13} delay={600} color="#fff" />
      <Sparkle className="absolute bottom-4 right-8" size={16} delay={1100} color="#ff8a3d" />
      <div className="flex items-start gap-4">
        <svg width="52" height="52" viewBox="0 0 52 52" className="shrink-0 wiggle" aria-hidden>
          <path d="M16 3h20l13 13v20L36 49H16L3 36V16z" fill="#ff5d5d" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
          <rect x="14" y="22" width="24" height="8" rx="2" fill="#fff" />
        </svg>
        <div>
          <div className="font-display text-2xl font-extrabold leading-tight">Caught a fake {twin?.name ?? "address"}!</div>
          <p className="alert-muted mt-1 text-base">It can&apos;t trick you into paying.</p>
          {n > 1 && <p className="alert-muted mt-1 text-sm font-extrabold">This address tried to trick {n} wallets.</p>}
        </div>
      </div>
      <button className="btn btn-lime btn-sm mt-4" onClick={() => onProof(flag.address)}>See proof</button>
    </section>
  );
}

export function HomeTab({
  onSend, onReceive, onAdd, onEdit, onPick, onProof, onPeople, onJar,
}: {
  onSend: () => void; onReceive: () => void; onAdd: () => void; onEdit: (p: Person) => void;
  onPick: (p: Person) => void; onProof: (a: string) => void; onPeople: () => void; onJar: () => void;
}) {
  const { owner, balance, people, contactsLoading, flags, stopped, activity, activityLoading, canGoBack, lookFurtherBack, nameFor, radar } = useData();
  const qc = useQueryClient();
  const [minting, setMinting] = useState(false);
  const [mintErr, setMintErr] = useState<string>();
  const bal = balance === undefined ? undefined : Number(formatUnits(balance, TUSD_DECIMALS));
  const ck = `safesend:minted:${owner.toLowerCase()}`;
  const notes = getNotes(owner);
  const claimed = (() => { try { return localStorage.getItem(ck) === "1"; } catch { return false; } })();

  async function mint() {
    setMinting(true);
    setMintErr(undefined);
    try {
      await sendTx({ address: TESTUSD, abi: testUsdAbiT, functionName: "mint", args: [owner, parseUnits("100", TUSD_DECIMALS)] });
      try { localStorage.setItem(ck, "1"); } catch { /* ignore */ }
      await qc.invalidateQueries();
    } catch (e) {
      setMintErr(errMessage(e));
    } finally {
      setMinting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="pop space-y-1" style={{ ["--i" as string]: 1 }}>
        <div className="flex items-center gap-2 text-base font-extrabold text-muted">
          In your pocket <span className="chip !bg-white !text-xs">practice money</span>
        </div>
        <div className="font-display text-[3.6rem] font-extrabold leading-none tracking-tight">
          {bal === undefined ? "$…" : <Ticker value={bal} />}
        </div>
        <div className="flex items-center gap-2 pt-1 text-base font-extrabold">
          <Sparkle size={18} />
          <span>Shield on · {stopped} {stopped === 1 ? "fake" : "fakes"} stopped</span>
        </div>
        {radar.ready && radar.total > 0 && (
          <div className="text-sm text-muted">Scams caught across SafeSend: <b className="text-ink">{radar.total}</b></div>
        )}
      </section>

      <div className="pop grid grid-cols-2 gap-4" style={{ ["--i" as string]: 2 }}>
        <button className="btn btn-orange shimmer !min-h-[48px] !text-xl" onClick={onSend}>Send</button>
        <button className="btn !min-h-[48px] !text-xl" onClick={onReceive}>Receive</button>
      </div>

      {bal === 0 && !claimed && (
        <div className="sticker-flat pop flex items-center justify-between gap-3 p-3" style={{ ["--i" as string]: 3 }}>
          <span className="text-sm">Your pocket is empty. Grab free test money.</span>
          <button className="btn btn-lime btn-sm shrink-0" disabled={minting} onClick={mint}>{minting ? "…" : "Get $100"}</button>
          {mintErr && <p className="basis-full text-sm font-extrabold text-danger">{mintErr}</p>}
        </div>
      )}

      <JarCard onOpen={onJar} />

      {flags[0] && <ScamAlert flag={flags[0]} onProof={onProof} />}

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl">People you pay most</h2>
          <button className="min-h-11 px-1 font-display text-lg font-extrabold text-acct underline decoration-[3px] underline-offset-4" onClick={onAdd}>+ Add</button>
        </div>
        {contactsLoading ? (
          <p className="text-muted">Loading your people…</p>
        ) : people.length === 0 ? (
          <div className="sticker-flat p-5 text-center text-muted">No favourites yet. Add a friend to pay them safely.</div>
        ) : (
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 px-1 pt-3">
            {people.slice(0, 4).map((p, i) => <Polaroid key={p.address} p={p} i={i} onSend={onPick} onEdit={onEdit} />)}
          </div>
        )}
        {people.length > 4 && (
          <button className="btn btn-sm mt-6 w-full" onClick={onPeople}>See all {people.length} people</button>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-2xl">Recent</h2>
        {activity.length === 0 ? (
          <div className="sticker-flat p-4 text-center text-muted">{activityLoading ? "Looking for recent payments…" : "Nothing yet. Payments will show up here."}</div>
        ) : (
          <ul className="space-y-3">
            {activity.slice(0, 8).map((a, i) => {
              const out = a.from.toLowerCase() === owner.toLowerCase();
              const other = out ? a.to : a.from;
              const minted = !out && /^0x0{40}$/.test(a.from);
              const nm = nameFor(other);
              const person = people.find((p) => p.address.toLowerCase() === other.toLowerCase());
              const amt = Number(formatUnits(BigInt(a.value), TUSD_DECIMALS));
              const text = minted ? "Test money added" : out ? `You sent ${nm ?? "someone"}` : `${nm ?? "Someone"} sent you`;
              return (
                <li key={`${a.hash}${i}`} className="pop sticker-flat flex items-center gap-3 p-3" style={{ ["--i" as string]: i + 4 }}>
                  <Photo src={person?.photo} name={minted ? "✦" : (nm ?? "?")} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base font-extrabold">{text}</div>
                    <div className="text-xs text-muted">{[a.ts ? timeAgo(a.ts) : "", notes[a.hash.toLowerCase()]].filter(Boolean).join(" · ")}</div>
                  </div>
                  <a href={txUrl(a.hash)} target="_blank" rel="noreferrer" aria-label="See receipt" className={`font-display text-xl font-extrabold ${out ? "text-ink" : "text-moneyin"}`}>
                    {out ? "−" : "+"}${amt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        {canGoBack && activity.length > 0 && (
          <button className="btn btn-sm mt-4 w-full" disabled={activityLoading} onClick={lookFurtherBack}>{activityLoading ? "Looking…" : "Look further back"}</button>
        )}
      </section>
    </div>
  );
}

export function PeopleTab({ onAdd, onEdit, onPick }: { onAdd: () => void; onEdit: (p: Person) => void; onPick: (p: Person) => void }) {
  const { people } = useData();
  const [q, setQ] = useState("");
  const list = useMemo(() => people.filter((p) => `${p.name} ${p.tag}`.toLowerCase().includes(q.trim().toLowerCase())), [people, q]);
  return (
    <div className="space-y-5">
      <div className="pop flex items-end justify-between pt-1">
        <h1 className="text-4xl">People</h1>
        <button className="btn btn-orange btn-sm" onClick={onAdd}>+ Add</button>
      </div>
      <input className="field" placeholder="Search people" value={q} aria-label="Search people" onChange={(e) => setQ(e.target.value)} />
      {list.length === 0 ? (
        <div className="sticker-flat p-5 text-center text-muted">{people.length === 0 ? "No favourites yet." : "Nobody matches that."}</div>
      ) : (
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 px-1 pt-3">
          {list.map((p, i) => <Polaroid key={p.address} p={p} i={i} onSend={onPick} onEdit={onEdit} />)}
        </div>
      )}
    </div>
  );
}

export function ShieldTab({ onProof }: { onProof: (a: string) => void }) {
  const { flags, stopped, flagsLoading, twinOf, refetchFlagStatus, radar } = useData();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string>();
  const [err, setErr] = useState<string>();
  async function unflag(a: Address) {
    setBusy(a);
    setErr(undefined);
    try {
      await sendTx({ address: REGISTRY, abi: registryAbiT, functionName: "unflag", args: [a] });
      refetchFlagStatus();
      await qc.invalidateQueries();
    } catch (e) {
      setErr(errMessage(e));
    } finally {
      setBusy(undefined);
    }
  }
  return (
    <div className="space-y-5">
      <h1 className="pop pt-1 text-4xl">Shield</h1>
      <section className="pop sticker sticker-lime flex items-center gap-4 p-5" style={{ ["--i" as string]: 1 }}>
        <ShieldBadge size={64} />
        <div>
          <div className="font-display text-2xl font-extrabold leading-tight">Shield is on</div>
          <p className="text-base">We watch for copycat addresses and block them automatically. <b>{stopped}</b> {stopped === 1 ? "fake" : "fakes"} stopped so far.</p>
        </div>
      </section>
      <h2 className="text-2xl">Blocked fakes</h2>
      {flags.length === 0 ? (
        <div className="sticker-flat p-5 text-center text-muted">{flagsLoading ? "Checking for fakes…" : "Nothing blocked yet. If a copycat shows up, it lands here."}</div>
      ) : (
        <ul className="space-y-4">
          {flags.map((f, i) => {
            const twin = twinOf(f.address);
            const n = radar.count(f.address);
            return (
              <li key={f.address} className="pop sticker alert-card relative overflow-hidden p-4" style={{ ["--i" as string]: i + 2 }}>
                <Sparkle className="absolute right-4 top-3" size={16} />
                <div className="font-display text-xl font-extrabold">Fake {twin?.name ?? "address"}</div>
                <p className="alert-muted mt-1 text-base">
                  {twin ? `It copies the start and end of ${twin.name}'s wallet, a classic scam trick.` : "It looked like one of your people, a classic scam trick."} Caught {timeAgo(f.flaggedAt)}.
                </p>
                {n > 0 && <p className="alert-muted mt-1 text-sm font-extrabold">This address tried to trick {n} {n === 1 ? "wallet" : "wallets"}.</p>}
                <div className="mt-3 flex flex-wrap gap-3">
                  <button className="btn btn-lime btn-sm" onClick={() => onProof(f.address)}>See proof</button>
                  <button className="btn btn-sm" disabled={busy === f.address} onClick={() => unflag(f.address)}>{busy === f.address ? "Confirm in wallet…" : "It's fine, unblock"}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {err && <p className="text-sm font-extrabold text-danger">{err}</p>}
    </div>
  );
}
