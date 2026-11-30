"use client";

import { useMemo, useState } from "react";
import { formatUnits } from "viem";
import { JAR, TUSD_DECIMALS } from "@/lib/contracts";
import { short, txUrl } from "@/lib/utils";
import { getNotes } from "@/lib/notes";
import { useData, type Person } from "@/hooks/useData";
import { ICONS, type Tab } from "./navIcons";
import { Pola, ScamAlert, whenText } from "./Tabs";
import { Photo, Sparkle, SpeakerButton, ThemeButton, Ticker, Wordmark } from "./ui";

const NAV: { tab: Tab; label: string }[] = [
  { tab: "home", label: "Home" },
  { tab: "people", label: "People" },
  { tab: "jar", label: "Piggy Jar" },
  { tab: "shield", label: "Shield" },
  { tab: "hood", label: "Under the hood" },
];

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Desktop (1024px and up): full-height left sidebar that replaces the phone dock. */
export function DesktopSidebar({ tab, go, owner, onTheme }: { tab: Tab; go: (t: Tab) => void; owner: string; onTheme: () => void }) {
  const { jarDrop } = useData();
  const [seen, setSeen] = useState(0);
  return (
    <aside className="flex h-full w-[248px] shrink-0 flex-col border-r-[3px] border-ink bg-card px-4 pb-6 pt-7">
      <div className="px-2"><Wordmark size={26} /></div>
      <nav aria-label="Main" className="mt-9 flex flex-col gap-2">
        {NAV.map(({ tab: t, label }) => {
          const on = tab === t;
          return (
            <button
              key={t}
              onClick={() => { if (t === "jar") setSeen(jarDrop); go(t); }}
              aria-current={on ? "page" : undefined}
              className={`relative flex w-full items-center gap-3 rounded-[16px] border-[3px] px-[14px] py-[12px] text-left text-[16px] font-extrabold transition-transform active:scale-[.98] ${on ? "border-ink bg-lime on-pastel" : "border-transparent hover:bg-lilac"}`}
              style={on ? { boxShadow: "3px 3px 0 var(--shade)" } : undefined}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[t]}</svg>
              <span>{label}</span>
              {t === "jar" && jarDrop > seen && tab !== "jar" && (
                <span key={jarDrop} className="dock-badge ml-auto flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink text-[11px] font-extrabold" style={{ background: "#ffd84a", color: "#22163d" }} aria-label="New save">$</span>
              )}
            </button>
          );
        })}
      </nav>
      <div className="mt-auto space-y-3">
        <div className="flex items-center gap-3 px-1">
          <SpeakerButton size={44} />
          <ThemeButton size={44} onClick={onTheme} />
        </div>
        <button
          onClick={onTheme} aria-label="Wallet and settings"
          className="w-full truncate rounded-full border-[3px] border-ink px-3 py-2 text-left font-mono text-[13px] font-bold"
        >
          {short(owner)}
        </button>
      </div>
    </aside>
  );
}

/** Same three people as the phone Home (Alyx, Taiyo, Garcia, else the first three). */
function pickCrew(people: Person[]): Person[] {
  const found = ["alyx", "taiyo", "garcia"].map((n) => people.find((p) => p.name.trim().toLowerCase() === n)).filter((p): p is Person => !!p);
  if (found.length === 3) return found;
  return [...found, ...people.filter((p) => !found.includes(p))].slice(0, 3);
}

export function DesktopHome({
  onSend, onReceive, onPick, onProof, go,
}: {
  onSend: () => void; onReceive: () => void; onPick: (p: Person) => void; onProof: (a: string) => void; go: (t: Tab) => void;
}) {
  const { owner, balance, people, contactsLoading, flags, stopped, activity, activityLoading, canGoBack, lookFurtherBack, removed, jar } = useData();
  const bal = balance === undefined ? undefined : Number(formatUnits(balance, TUSD_DECIMALS));
  const three = useMemo(() => pickCrew(people), [people]);
  const more = Math.max(0, people.length - three.length);
  const notes = getNotes(owner);
  // the balance shrinks to fit its box so a long number never collides with the buttons
  const digits = bal === undefined ? 4 : Math.max(5, money(bal).length);

  const rows = useMemo(() => {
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

  const on = (jar.bps ?? 0) > 0;
  const saved = jar.saved === undefined ? 0 : Number(formatUnits(jar.saved, TUSD_DECIMALS));

  return (
    <div className="grid h-full min-h-[640px] grid-cols-[minmax(0,1fr)_380px] grid-rows-[minmax(0,1fr)] gap-7 px-9 py-8">
      {/* LEFT */}
      <div className="flex min-w-0 flex-col gap-[22px]">
        <section className="sticker pop flex items-center justify-between gap-6 !rounded-[28px] px-8 py-7" style={{ boxShadow: "6px 6px 0 var(--shade)", ["--i" as string]: 1 }}>
          <div className="min-w-0 flex-1 [container-type:inline-size]">
            <div className="text-[15px] font-extrabold text-muted">In your pocket</div>
            <div
              className="font-display font-extrabold leading-none"
              style={{ ["--n" as string]: digits, fontSize: "min(84px, calc(100cqw / (var(--n) * 0.6)))", letterSpacing: "-0.04em" }}
            >
              {bal === undefined ? "$…" : <Ticker value={bal} />}
            </div>
            <div className="mt-3 flex items-center gap-2 text-[14px] font-extrabold">
              <Sparkle size={16} />
              <span>Shield on · {stopped} {stopped === 1 ? "fake" : "fakes"} stopped</span>
            </div>
          </div>
          <div className="flex w-[220px] shrink-0 flex-col gap-3">
            <button className="btn btn-orange shimmer w-full !min-h-0 !rounded-[18px] !text-[20px]" style={{ height: 58 }} onClick={onSend}>Send</button>
            <button className="btn w-full !min-h-0 !rounded-[18px] !text-[20px]" style={{ height: 58 }} onClick={onReceive}>Receive</button>
          </div>
        </section>

        {flags[0] && <ScamAlert flag={flags[0]} onProof={onProof} />}

        <section style={{ ["--gap" as string]: "clamp(14px, 1.6vw, 28px)" }}>
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-[22px] font-extrabold leading-tight">Your crew</h2>
              <p className="text-[13px] text-muted">People you send to and get paid by most</p>
            </div>
            <button className="min-h-9 pt-0.5 text-[14px] font-extrabold text-acct underline underline-offset-2" onClick={() => go("people")}>See all</button>
          </div>
          {contactsLoading ? (
            <p className="mt-4 text-muted">Loading your people…</p>
          ) : people.length === 0 ? (
            <div className="sticker-flat mt-3 p-4 text-center text-muted">No favourites yet. Open People to add a friend.</div>
          ) : (
            <div className="mt-6 flex flex-nowrap items-stretch" style={{ gap: "var(--gap)" }}>
              {three.map((p, i) => (
                <div key={p.address} className="min-w-0" style={{ width: "min(140px, calc((100% - 3 * var(--gap)) / 4))" }}>
                  <Pola p={p} i={i} big onSend={onPick} />
                </div>
              ))}
              <button
                onClick={() => go("people")}
                className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-[14px] border-[3px] border-dashed border-ink px-2 text-center transition-transform active:scale-95"
                style={{ width: "min(140px, calc((100% - 3 * var(--gap)) / 4))" }}
              >
                <span className="font-display text-[26px] font-extrabold leading-none">{more > 0 ? `+${more}` : "+"}</span>
                <span className="text-[14px] font-extrabold">{more > 0 ? (more === 1 ? "more person" : "more people") : "Add people"}</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT */}
      <div className="flex min-h-0 flex-col gap-[22px]">
        <section className="pop rounded-[24px] border-[3px] border-ink p-5" style={{ background: "#FFD23F", color: "var(--onp)", boxShadow: "5px 5px 0 var(--shade)", ["--i" as string]: 2 }}>
          <div className="text-[15px] font-extrabold">Piggy Jar</div>
          <div className="mt-1 font-display text-[40px] font-extrabold leading-none" style={{ letterSpacing: "-0.03em" }}>{money(saved)}</div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-[14px] font-extrabold">{on ? `Auto-save is on · ${(jar.bps ?? 0) / 100}%` : "Auto-save is off"}</span>
            <button className="text-[14px] font-extrabold underline underline-offset-2" style={{ color: "var(--onp)" }} onClick={() => go("jar")}>Open jar</button>
          </div>
        </section>

        <section className="sticker pop flex min-h-0 flex-1 flex-col !rounded-[24px] p-5" style={{ ["--i" as string]: 3 }}>
          <h2 className="mb-3 font-display text-[22px] font-extrabold leading-tight">Recent</h2>
          <div className="-mr-2 min-h-0 flex-1 overflow-y-auto pr-2">
            {rows.length === 0 ? (
              <div className="sticker-flat p-4 text-center text-muted">{activityLoading ? "Looking for recent payments…" : "Nothing yet. Payments will show up here."}</div>
            ) : (
              <ul className="space-y-2.5">
                {rows.map((a, i) => {
                  const out = a.from.toLowerCase() === owner.toLowerCase();
                  const other = who(out ? a.to : a.from);
                  const minted = !out && /^0x0{40}$/.test(a.from);
                  const amt = Number(formatUnits(BigInt(a.value), TUSD_DECIMALS));
                  const text = minted ? "Test money added" : "jar" in other ? "You saved to Piggy Jar" : out ? `You sent ${other.name}` : `${other.name} sent you`;
                  return (
                    <li key={`${a.hash}${i}`} className="flex items-center gap-3 rounded-[16px] border-2 border-ink/15 p-2.5">
                      <Photo src={other.photo} name={minted ? "✦" : "jar" in other ? "🫙" : "unknown" in other ? "?" : other.name} size={40} radius={20} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-extrabold">{text}</div>
                        <div className="truncate text-[12px] font-semibold text-muted">{[a.ts ? whenText(a.ts) : "", notes[a.hash.toLowerCase()]].filter(Boolean).join(" · ")}</div>
                      </div>
                      <a href={txUrl(a.hash)} target="_blank" rel="noreferrer" aria-label="See receipt" className={`font-display text-[16px] font-extrabold ${out ? "text-ink" : "text-moneyin"}`}>
                        {out ? "−" : "+"}{money(amt)}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
            {canGoBack && rows.length > 0 && (
              <button className="btn btn-sm mt-3 w-full" disabled={activityLoading} onClick={lookFurtherBack}>{activityLoading ? "Looking…" : "Look further back"}</button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
