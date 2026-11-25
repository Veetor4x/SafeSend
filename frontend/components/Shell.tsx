"use client";

import { useState } from "react";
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
    <nav aria-label="Main" className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-4">
      <div className="flex items-center gap-1 rounded-full border-[3px] border-ink bg-card p-1.5" style={{ boxShadow: "4px 4px 0 var(--shade)" }}>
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
    </nav>
  );
}

export function Shell({ owner }: { owner: Address }) {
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
      <main className="mx-auto w-full max-w-[430px] px-4 pb-28 pt-4">
        <header className="mb-4 flex items-center justify-between">
          <Wordmark />
          <div className="flex items-center gap-3">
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
