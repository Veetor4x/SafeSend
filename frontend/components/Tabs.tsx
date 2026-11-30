"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { formatUnits, parseUnits, type Address } from "viem";
import { JAR, REGISTRY, registryAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS, type Flag } from "@/lib/contracts";
import { errMessage, short, timeAgo, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { useData, type Person } from "@/hooks/useData";
import { getNotes } from "@/lib/notes";
import { Photo, ShieldBadge, Sparkle, TAG_BG, Ticker } from "./ui";

const ROT = [-5, 3, -2];
const TAPE = ["", "tape-b", "tape-c"];

/** Polaroid from the approved mockup: white card, soft shadow, washi tape, photo 84px, name + pastel tag. */
export function Pola({ p, i, onSend, onEdit, big }: { p: Person; i: number; onSend: (p: Person) => void; onEdit?: (p: Person) => void; big?: boolean }) {
  return (
    <div className="pop relative" style={{ ["--i" as string]: i + 3 }}>
      <div className="bob" style={{ ["--rot" as string]: `${ROT[i % 3]}deg`, ["--i" as string]: i }}>
        <div className={`pola ${TAPE[i % 3]}${big ? " pola-lg" : ""}`}>
          <button onClick={() => onSend(p)} aria-label={`Send to ${p.name}`} className="block w-full text-center transition-transform active:scale-95">
            <Photo src={p.photo} name={p.name} size={big ? 120 : 84} radius={10} className={big ? "mx-auto !h-auto !w-full aspect-square !border-0" : "mx-auto !border-0"} />
            <div className={`mt-1.5 truncate font-display font-extrabold leading-tight ${big ? "text-[17px]" : "text-[15px]"}`} style={{ color: "#22163d" }}>{p.name}</div>
            <div className="mt-1 min-h-[18px]">
              {p.tag && <span className="inline-block rounded-full px-2 py-[2px] text-[11px] font-extrabold" style={{ background: TAG_BG[p.tag] ?? "#ffd0a8", color: "#22163d" }}>{p.tag}</span>}
            </div>
          </button>
          {onEdit && (
            <button
              onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`}
              className="absolute -right-2 -top-3 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-[#ffd84a] active:scale-90"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden><path d="M4 20l1-5L16 4l4 4L9 19z" fill="#fff" stroke="#22163d" strokeWidth="2.4" strokeLinejoin="round" /></svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** "12 min ago", "2 h ago", "Yesterday 4:10 PM", or a short date. */
export function whenText(ts: number): string {
  const now = Date.now();
  const d = new Date(ts * 1000);
  const diff = Math.max(0, now - d.getTime());
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86_400_000 && d.getDate() === new Date(now).getDate()) return `${Math.floor(diff / 3_600_000)} h ago`;
  const clock = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const y = new Date(now - 86_400_000);
  if (d.toDateString() === y.toDateString()) return `Yesterday ${clock}`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h ago`;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${clock}`;
}

export function ScamAlert({ flag, onProof }: { flag: Flag; onProof: (a: string) => void }) {
  const { twinOf } = useData();
  const twin = twinOf(flag.address);
  return (
    <section className="pop relative overflow-hidden rounded-[22px] p-4" style={{ ["--i" as string]: 2, background: "#22163d", color: "#fff" }} role="alert">
      <Sparkle className="absolute right-4 top-3" size={16} />
      <Sparkle className="absolute bottom-3 right-12" size={12} delay={700} color="#fff" />
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border-2 border-white" style={{ background: "#ff5d5d", transform: "rotate(-8deg)" }} aria-hidden>
          <span className="block h-[7px] w-6 rounded-sm bg-white" />
        </div>
        <div className="min-w-0">
          <div className="font-display text-[17px] font-extrabold leading-tight" style={{ color: "#fff" }}>Caught a fake {twin?.name ?? "address"}!</div>
          <p className="mt-0.5 text-[13px]" style={{ color: "rgba(255,255,255,.82)" }}>
            It can&apos;t trick you into paying.{" "}
            <button className="font-extrabold underline underline-offset-2" style={{ color: "#b8f35c" }} onClick={() => onProof(flag.address)}>See proof</button>
          </p>
        </div>
      </div>
    </section>
  );
}

export function HomeTab({
  onSend, onReceive, onPick, onProof, onPeople,
}: {
  onSend: () => void; onReceive: () => void; onPick: (p: Person) => void; onProof: (a: string) => void; onPeople: () => void;
}) {
  const { owner, balance, people, contactsLoading, flags, stopped, activity, activityLoading, canGoBack, lookFurtherBack, removed } = useData();
  const qc = useQueryClient();
  const [minting, setMinting] = useState(false);
  const [mintErr, setMintErr] = useState<string>();
  const bal = balance === undefined ? undefined : Number(formatUnits(balance, TUSD_DECIMALS));
  const ck = `safesend:minted:${owner.toLowerCase()}`;
  const notes = getNotes(owner);
  const claimed = (() => { try { return localStorage.getItem(ck) === "1"; } catch { return false; } })();

  // Home shows exactly three polaroids: Alyx, Taiyo, Garcia (falls back to the first three people).
  const three = useMemo(() => {
    const pick = ["alyx", "taiyo", "garcia"].map((n) => people.find((p) => p.name.trim().toLowerCase() === n));
    const found = pick.filter((p): p is Person => !!p);
    if (found.length === 3) return found;
    const rest = people.filter((p) => !found.includes(p));
    return [...found, ...rest].slice(0, 3);
  }, [people]);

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

  // payments with contacts you removed stay out of Recent (they remain on the public record)
  const visible = useMemo(() => {
    const crew = new Set(people.map((p) => p.address.toLowerCase()));
    return activity.filter((a) => {
      const other = (a.from.toLowerCase() === owner.toLowerCase() ? a.to : a.from).toLowerCase();
      return !(removed.has(other) && !crew.has(other));
    });
  }, [activity, removed, people, owner]);

  const who = (a: string) => {
    const l = a.toLowerCase();
    const person = people.find((p) => p.address.toLowerCase() === l);
    if (person) return { name: person.name, photo: person.photo };
    if (l === JAR.toLowerCase()) return { name: "Piggy Jar", photo: undefined, jar: true };
    return { name: short(a), photo: undefined, unknown: true };
  };

  return (
    <div className="space-y-5">
      <section className="pop" style={{ ["--i" as string]: 1 }}>
        <div className="text-[14px] font-extrabold text-muted">In your pocket</div>
        <div className="font-display font-extrabold leading-none" style={{ fontSize: 58, letterSpacing: -2 }}>
          {bal === undefined ? "$…" : <Ticker value={bal} />}
        </div>
        <div className="mt-2 flex items-center gap-2 text-[13px] font-extrabold">
          <Sparkle size={16} />
          <span>Shield on · {stopped} {stopped === 1 ? "fake" : "fakes"} stopped</span>
        </div>
      </section>

      <div className="pop flex gap-3" style={{ ["--i" as string]: 2 }}>
        <button className="btn btn-orange shimmer flex-1 !min-h-0 !rounded-[18px] !text-[18px]" style={{ height: 54 }} onClick={onSend}>Send</button>
        <button className="btn flex-1 !min-h-0 !rounded-[18px] !text-[18px]" style={{ height: 54 }} onClick={onReceive}>Receive</button>
      </div>

      {bal === 0 && !claimed && (
        <div className="sticker-flat pop flex items-center justify-between gap-3 p-3" style={{ ["--i" as string]: 3 }}>
          <span className="text-sm">Your pocket is empty. Grab free test money.</span>
          <button className="btn btn-lime btn-sm shrink-0" disabled={minting} onClick={mint}>{minting ? "…" : "Get $100"}</button>
          {mintErr && <p className="basis-full text-sm font-extrabold text-danger">{mintErr}</p>}
        </div>
      )}

      {flags[0] && <ScamAlert flag={flags[0]} onProof={onProof} />}

      <section>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-[21px] font-extrabold leading-tight">Your crew</h2>
            <p className="text-[12px] text-muted">People you send to and get paid by most</p>
          </div>
          <button className="min-h-9 pt-0.5 text-[13px] font-extrabold text-acct underline underline-offset-2" onClick={onPeople}>See more</button>
        </div>
        {contactsLoading ? (
          <p className="mt-4 text-muted">Loading your people…</p>
        ) : people.length === 0 ? (
          <div className="sticker-flat mt-3 p-4 text-center text-muted">No favourites yet. Open People to add a friend.</div>
        ) : (
          <div className="mt-5 flex justify-between px-0.5">
            {three.map((p, i) => <Pola key={p.address} p={p} i={i} onSend={onPick} />)}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 font-display text-[21px] font-extrabold leading-tight">Recent</h2>
        {visible.length === 0 ? (
          <div className="sticker-flat p-4 text-center text-muted">{activityLoading ? "Looking for recent payments…" : "Nothing yet. Payments will show up here."}</div>
        ) : (
          <ul className="space-y-2.5">
            {visible.slice(0, 8).map((a, i) => {
              const out = a.from.toLowerCase() === owner.toLowerCase();
              const other = who(out ? a.to : a.from);
              const minted = !out && /^0x0{40}$/.test(a.from);
              const amt = Number(formatUnits(BigInt(a.value), TUSD_DECIMALS));
              const text = minted ? "Test money added" : "jar" in other ? "You saved to Piggy Jar" : out ? `You sent ${other.name}` : `${other.name} sent you`;
              return (
                <li key={`${a.hash}${i}`} className="pop flex items-center gap-3 rounded-[16px] bg-card p-2.5 shadow-[0_2px_8px_rgba(34,22,61,.12)]" style={{ ["--i" as string]: i + 4 }}>
                  <Photo src={other.photo} name={minted ? "✦" : "jar" in other ? "🫙" : "unknown" in other ? "?" : other.name} size={34} radius={17} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-extrabold">{text}</div>
                    <div className="text-[11px] font-semibold text-muted">{[a.ts ? whenText(a.ts) : "", notes[a.hash.toLowerCase()]].filter(Boolean).join(" · ")}</div>
                  </div>
                  <a href={txUrl(a.hash)} target="_blank" rel="noreferrer" aria-label="See receipt" className={`font-display text-[16px] font-extrabold ${out ? "text-ink" : "text-moneyin"}`}>
                    {out ? "−" : "+"}${amt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        {canGoBack && visible.length > 0 && (
          <button className="btn btn-sm mt-4 w-full" disabled={activityLoading} onClick={lookFurtherBack}>{activityLoading ? "Looking…" : "Look further back"}</button>
        )}
      </section>
    </div>
  );
}

export function PeopleTab({ onAdd, onEdit, onPick }: { onAdd: () => void; onEdit: (p: Person) => void; onPick: (p: Person) => void }) {
  const { people, contactsLoading } = useData();
  const [q, setQ] = useState("");
  const list = useMemo(() => people.filter((p) => `${p.name} ${p.tag}`.toLowerCase().includes(q.trim().toLowerCase())), [people, q]);
  return (
    <div className="space-y-5">
      <div className="pop flex items-end justify-between pt-1">
        <h1 className="text-4xl">People</h1>
        <button className="btn btn-orange btn-sm" onClick={onAdd}>+ Add</button>
      </div>
      <input className="field" placeholder="Search people" value={q} aria-label="Search people" onChange={(e) => setQ(e.target.value)} />
      {contactsLoading && people.length === 0 ? (
        <div className="grid grid-cols-3 justify-items-center gap-x-2 gap-y-8 pt-4" aria-busy="true" aria-label="Loading people">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="pola animate-pulse" style={{ transform: `rotate(${[-5, 3, -2][i % 3]}deg)` }}>
              <div className="mx-auto h-[84px] w-[84px] rounded-[10px]" style={{ background: "#22163d1f" }} />
              <div className="mx-auto mt-2 h-3.5 w-14 rounded-full" style={{ background: "#22163d26" }} />
              <div className="mx-auto mt-2 h-[18px] w-16 rounded-full" style={{ background: "#22163d14" }} />
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="sticker-flat p-5 text-center text-muted">{people.length === 0 ? "No favourites yet." : "Nobody matches that."}</div>
      ) : (
        <div className="grid grid-cols-3 justify-items-center gap-x-2 gap-y-8 pt-4 lg:grid-cols-4">
          {list.map((p, i) => <Pola key={p.address} p={p} i={i} onSend={onPick} onEdit={onEdit} />)}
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
