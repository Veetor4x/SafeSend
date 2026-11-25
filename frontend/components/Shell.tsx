"use client";

import { useState } from "react";
import type { Address } from "viem";
import { DataProvider, type Person } from "@/hooks/useData";
import { HomeTab, PeopleTab, ShieldTab } from "./Tabs";
import { HoodTab } from "./Hood";
import { SendSheet } from "./SendSheet";
import { ReceiveSheet } from "./ReceiveSheet";
import { ProfileSheet, type ProfileMode } from "./ProfileSheet";
import { PickSheet } from "./PickSheet";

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
              className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full border-[3px] px-1 transition-transform active:scale-95 ${on ? "border-ink bg-lime" : "border-transparent"}`}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22163d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[t]}</svg>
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
  const [pick, setPick] = useState(false);
  const [receive, setReceive] = useState(false);
  const [sendTo, setSendTo] = useState<Person>();
  const [profile, setProfile] = useState<ProfileMode>();
  const [proofFor, setProofFor] = useState<string>();

  const openProof = (a: string) => {
    setPick(false);
    setProofFor(a);
    setTab("hood");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const go = (t: Tab) => {
    setTab(t);
    if (t !== "hood") setProofFor(undefined);
    window.scrollTo({ top: 0 });
  };

  return (
    <DataProvider owner={owner}>
      <main className="mx-auto w-full max-w-[460px] px-4 pb-32 pt-5">
        {tab === "home" && (
          <HomeTab
            onSend={() => setPick(true)} onReceive={() => setReceive(true)}
            onAdd={() => setProfile({ kind: "add" })} onEdit={(p) => setProfile({ kind: "edit", person: p })}
            onPick={setSendTo} onProof={openProof} onPeople={() => go("people")}
          />
        )}
        {tab === "people" && <PeopleTab onAdd={() => setProfile({ kind: "add" })} onEdit={(p) => setProfile({ kind: "edit", person: p })} onPick={setSendTo} />}
        {tab === "shield" && <ShieldTab onProof={openProof} />}
        {tab === "hood" && <HoodTab proofFor={proofFor} onCloseProof={() => setProofFor(undefined)} />}
      </main>
      <Dock tab={tab} setTab={go} />

      {pick && (
        <PickSheet
          onClose={() => setPick(false)}
          onPick={(p) => { setPick(false); setSendTo(p); }}
          onAdd={(a) => { setPick(false); setProfile({ kind: "add", prefill: a }); }}
          onProof={openProof}
        />
      )}
      {receive && <ReceiveSheet onClose={() => setReceive(false)} />}
      {sendTo && <SendSheet person={sendTo} onClose={() => setSendTo(undefined)} />}
      {profile && <ProfileSheet key={profile.kind === "edit" ? profile.person.address : `add-${profile.prefill ?? ""}`} mode={profile} onClose={() => setProfile(undefined)} />}
    </DataProvider>
  );
}
