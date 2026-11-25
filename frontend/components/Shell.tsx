"use client";

import { useState } from "react";
import type { Address } from "viem";
import { DataProvider, type Person } from "@/hooks/useData";
import { short } from "@/lib/utils";
import { HomeTab, PeopleTab, ShieldTab } from "./Tabs";
import { HoodTab } from "./Hood";
import { SendFlow, type Receipt } from "./SendFlow";
import { ReceiveSheet } from "./ReceiveSheet";
import { ProfileSheet, type ProfileMode } from "./ProfileSheet";
import { AccountSheet } from "./AccountSheet";
import { ThemeSheet } from "./ThemeSheet";
import { JarSheet } from "./Jar";
import { ShieldBadge, Wordmark } from "./ui";

type Tab = "home" | "people" | "shield" | "hood";

const ICONS: Record<Tab, React.ReactNode> = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  people: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6" /><circle cx="17.5" cy="9" r="2.8" /><path d="M17 14c3 0 5 1.6 5 5" /></>),
  shield: (<><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>),
  hood: (<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" /></>),
};
const LABEL: Record<Tab, string> = { home: "Home", people: "People", shield: "Shield", hood: "Under the hood" };

function Dock({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-4">
      <div className="sticker flex w-full max-w-[420px] items-center justify-between gap-1 !rounded-full p-1.5">
        {(Object.keys(ICONS) as Tab[]).map((t) => {
          const on = tab === t;
          return (
            <button
              key={t} onClick={() => setTab(t)} aria-label={LABEL[t]} aria-current={on ? "page" : undefined}
              className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full border-[3px] px-1 transition-transform active:scale-95 ${on ? "border-ink bg-lime on-pastel" : "border-transparent"}`}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[t]}</svg>
              <span className="text-[10px] font-extrabold leading-none">{t === "hood" ? "Hood" : LABEL[t]}</span>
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
  const [account, setAccount] = useState(false);
  const [themes, setThemes] = useState(false);
  const [jarOpen, setJarOpen] = useState(false);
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
      <main className="mx-auto w-full max-w-[460px] px-4 pb-32 pt-5">
        <header className="mb-5 flex items-center justify-between">
          <Wordmark />
          <div className="flex items-center gap-2">
            <button
              onClick={() => setThemes(true)} aria-label="Theme"
              className="flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-ink bg-card transition-transform active:scale-95"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3a9 9 0 100 18c1.4 0 2-.9 2-1.8 0-1.2-1.1-1.5-1.1-2.6 0-1 .8-1.6 1.8-1.6H17a4 4 0 004-4c0-4-4-8-9-8z" />
                <circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7" r="1" fill="currentColor" /><circle cx="15" cy="7" r="1" fill="currentColor" />
              </svg>
            </button>
            <button
              onClick={() => setAccount(true)} aria-label="Your wallet"
              className="min-h-11 rounded-full border-[3px] border-ink bg-card px-3 font-mono text-xs font-extrabold transition-transform active:scale-95"
            >
              {short(owner)}
            </button>
            <ShieldBadge size={40} />
          </div>
        </header>
        <div key={tab} className="tab-in">
          {tab === "home" && (
            <HomeTab
              onSend={() => setFlow({})} onReceive={() => setReceive(true)}
              onAdd={() => setProfile({ kind: "add" })} onEdit={edit}
              onPick={(p) => setFlow({ start: p })} onProof={openProof} onPeople={() => go("people")} onJar={() => setJarOpen(true)}
            />
          )}
          {tab === "people" && <PeopleTab onAdd={() => setProfile({ kind: "add" })} onEdit={edit} onPick={(p) => setFlow({ start: p })} />}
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
      {account && <AccountSheet onClose={() => setAccount(false)} />}
      {jarOpen && <JarSheet onClose={() => setJarOpen(false)} />}
      {themes && <ThemeSheet onClose={() => setThemes(false)} />}
      {profile && <ProfileSheet key={profile.kind === "edit" ? profile.person.address : `add-${profile.prefill ?? ""}`} mode={profile} onClose={() => setProfile(undefined)} />}
    </DataProvider>
  );
}
