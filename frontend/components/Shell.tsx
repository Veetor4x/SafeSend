"use client";

import { useEffect, useState } from "react";
import { sfx, soundPrefs, useSoundPrefs } from "@/lib/sound";
import { useData } from "@/hooks/useData";
import type { Address } from "viem";
import { DataProvider, type Person } from "@/hooks/useData";
import { HomeTab, PeopleTab, ShieldTab } from "./Tabs";
import { HoodTab } from "./Hood";
import { SendFlow, type Receipt } from "./SendFlow";
import { ReceiveSheet } from "./ReceiveSheet";
import { ProfileSheet, type ProfileMode } from "./ProfileSheet";
import { ThemeSheet } from "./ThemeSheet";
import { JarPage } from "./Jar";
import { ShieldBadge, Wordmark } from "./ui";

type Tab = "home" | "people" | "jar" | "shield" | "hood";

const ICONS: Record<Tab, React.ReactNode> = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  people: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6" /><circle cx="17.5" cy="9" r="2.8" /><path d="M17 14c3 0 5 1.6 5 5" /></>),
  jar: (<><path d="M8 3h8v3H8z" /><path d="M7 6h10a1 1 0 011 1v11a3 3 0 01-3 3H9a3 3 0 01-3-3V7a1 1 0 011-1z" /><path d="M9 13h6" /></>),
  shield: (<><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>),
  hood: <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />,
};
const LABEL: Record<Tab, string> = { home: "Home", people: "People", jar: "Jar", shield: "Shield", hood: "Under the hood" };

function Dock({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const { jarDrop } = useData();
  const [seen, setSeen] = useState(0);
  return (
    <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-3 z-40">
     <div className="mx-auto flex w-full max-w-[440px] justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border-[3px] border-ink bg-card p-1.5" style={{ boxShadow: "4px 4px 0 var(--shade)" }}>
        {(Object.keys(ICONS) as Tab[]).map((t) => {
          const on = tab === t;
          return (
            <button
              key={t} onClick={() => { if (t === "jar") setSeen(jarDrop); setTab(t); }} aria-label={LABEL[t]} aria-current={on ? "page" : undefined}
              className={`relative flex h-11 w-[52px] items-center justify-center rounded-full border-2 transition-transform active:scale-95 ${on ? "border-ink bg-lime on-pastel" : "border-transparent"}`}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[t]}</svg>
              {t === "jar" && jarDrop > seen && tab !== "jar" && (
                <span key={jarDrop} className="dock-badge absolute -right-0.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink text-[11px] font-extrabold" style={{ background: "#ffd84a", color: "#22163d" }} aria-label="New save">$</span>
              )}
            </button>
          );
        })}
      </div>
     </div>
    </nav>
  );
}

/** Big soft sticker shapes that fill the empty sides on tablets and desktops. */
function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden md:block">
      <div className="float-a absolute -left-24 top-10 h-[420px] w-[420px] rounded-full opacity-60 blur-3xl" style={{ background: "var(--accent)" }} />
      <div className="float-b absolute -right-20 bottom-0 h-[460px] w-[460px] rounded-full opacity-50 blur-3xl" style={{ background: "var(--second)" }} />
      <div className="float-b absolute left-1/3 -top-32 h-[340px] w-[340px] rounded-full opacity-40 blur-3xl" style={{ background: "#b4a0ff" }} />
      <div className="float-a absolute left-[7%] top-[52%] w-[170px] rotate-[-9deg] rounded-[18px] bg-white p-3 pb-5 shadow-[0_16px_36px_rgba(34,22,61,.25)]">
        <div className="h-[140px] rounded-[10px]" style={{ background: "linear-gradient(135deg,#ffd84a,#ff8a3d)" }} />
        <div className="mx-auto mt-3 h-3 w-16 rounded-full bg-[#22163d]/20" />
      </div>
      <div className="float-b absolute right-[9%] top-[14%] flex h-28 w-28 items-center justify-center rounded-full border-[5px] text-5xl font-extrabold" style={{ background: "#ffd84a", borderColor: "#22163d", color: "#22163d", transform: "rotate(12deg)" }}>$</div>
      <svg className="float-a absolute bottom-[12%] left-[14%] h-36 w-36 rotate-[8deg]" viewBox="0 0 48 52">
        <path d="M24 3l17 6v13c0 12-7 21-17 26C14 43 7 34 7 22V9z" fill="var(--second)" stroke="#22163d" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M16 25l6 6 11-12" fill="none" stroke="#22163d" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg className="float-b absolute right-[16%] top-[58%] h-24 w-24 rotate-[-14deg]" viewBox="0 0 24 24">
        <path d="M12 1l2.6 7.4L22 11l-7.4 2.6L12 21l-2.6-7.4L2 11l7.4-2.6z" fill="#ffd84a" stroke="#22163d" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function SpeakerButton() {
  const { muted } = useSoundPrefs();
  return (
    <button
      onClick={() => soundPrefs.set({ muted: !muted })} aria-label={muted ? "Unmute sounds" : "Mute all sounds"} aria-pressed={muted}
      className="flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-ink bg-card transition-transform active:scale-95"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9v6h4l5 4V5L8 9z" />
        {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
      </svg>
    </button>
  );
}

export function Shell({ owner }: { owner: Address }) {
  // sounds: the first tap unlocks audio; every button press gets a gentle tick
  useEffect(() => {
    const down = (e: PointerEvent) => {
      soundPrefs.unlock();
      const t = e.target as Element | null;
      if (t?.closest("button, a, [role='button'], [role='radio']")) sfx.tick();
    };
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, []);
  const [tab, setTab] = useState<Tab>("home");
  const [flow, setFlow] = useState<{ start?: Person }>();
  const [receive, setReceive] = useState(false);
  const [themes, setThemes] = useState(false);
  const [profile, setProfile] = useState<ProfileMode>();
  const [proofFor, setProofFor] = useState<string>();
  const [receipt, setReceipt] = useState<Receipt>();

  const toHood = () => {
    setFlow(undefined);
    setTab("hood");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openProof = (a: string) => { setReceipt(undefined); setProofFor(a); toHood(); };
  const openReceipt = (r: Receipt) => { setProofFor(undefined); setReceipt(r); toHood(); };
  const go = (t: Tab) => {
    setTab(t);
    if (t !== "hood") { setProofFor(undefined); setReceipt(undefined); }
    window.scrollTo({ top: 0 });
  };
  const edit = (p: Person) => setProfile({ kind: "edit", person: p });

  return (
    <DataProvider owner={owner}>
      <Backdrop />
      <main className="relative z-[1] mx-auto w-full max-w-[440px] px-4 pb-[calc(98px+env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="mb-4 flex items-center justify-between">
          <Wordmark />
          <div className="flex items-center gap-2.5">
            <SpeakerButton />
            <button
              onClick={() => setThemes(true)} aria-label="Look and settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-ink bg-card transition-transform active:scale-95"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3a9 9 0 100 18c1.4 0 2-.9 2-1.8 0-1.2-1.1-1.5-1.1-2.6 0-1 .8-1.6 1.8-1.6H17a4 4 0 004-4c0-4-4-8-9-8z" />
                <circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7" r="1" fill="currentColor" /><circle cx="15" cy="7" r="1" fill="currentColor" />
              </svg>
            </button>
            <ShieldBadge size={48} />
          </div>
        </header>
        <div key={tab} className="tab-in">
          {tab === "home" && (
            <HomeTab
              onSend={() => setFlow({})} onReceive={() => setReceive(true)}
              onPick={(p) => setFlow({ start: p })} onProof={openProof} onPeople={() => go("people")}
            />
          )}
          {tab === "people" && <PeopleTab onAdd={() => setProfile({ kind: "add" })} onEdit={edit} onPick={(p) => setFlow({ start: p })} />}
          {tab === "jar" && <JarPage />}
          {tab === "shield" && <ShieldTab onProof={openProof} />}
          {tab === "hood" && <HoodTab proofFor={proofFor} receipt={receipt} onClear={() => { setProofFor(undefined); setReceipt(undefined); }} />}
        </div>
      </main>
      <Dock tab={tab} setTab={go} />

      {flow && (
        <SendFlow
          key={flow.start?.address ?? "who"}
          start={flow.start}
          onClose={() => setFlow(undefined)}
          onAdd={(a) => { setFlow(undefined); setProfile({ kind: "add", prefill: a }); }}
          onProof={openProof}
          onReceipt={openReceipt}
        />
      )}
      {receive && <ReceiveSheet onClose={() => setReceive(false)} />}
      {themes && <ThemeSheet onClose={() => setThemes(false)} />}
      {profile && <ProfileSheet key={profile.kind === "edit" ? profile.person.address : `add-${profile.prefill ?? ""}`} mode={profile} onClose={() => setProfile(undefined)} />}
    </DataProvider>
  );
}
