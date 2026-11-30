"use client";

import { useEffect, useState } from "react";
import { sfx, soundPrefs } from "@/lib/sound";
import { useDesktop } from "@/lib/useDesktop";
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
import { DesktopHome, DesktopSidebar } from "./Desktop";
import { ICONS, type Tab } from "./navIcons";
import { ShieldBadge, SpeakerButton, ThemeButton, Wordmark } from "./ui";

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
function Backdrop({ soft }: { soft?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden md:block">
      <div className="float-a absolute -left-24 top-10 h-[420px] w-[420px] rounded-full opacity-60 blur-3xl" style={{ background: "var(--accent)" }} />
      <div className="float-b absolute -right-20 bottom-0 h-[460px] w-[460px] rounded-full opacity-50 blur-3xl" style={{ background: "var(--second)" }} />
      <div className="float-b absolute left-1/3 -top-32 h-[340px] w-[340px] rounded-full opacity-40 blur-3xl" style={{ background: "#b4a0ff" }} />
      {!soft && (<>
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
      </>)}
    </div>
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
    const gesture = () => { soundPrefs.unlock(); };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("click", gesture, true);
    window.addEventListener("keydown", gesture, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("click", gesture, true);
      window.removeEventListener("keydown", gesture, true);
    };
  }, []);
  const desktop = useDesktop();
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
      {desktop ? (
        <>
          <Backdrop soft />
          <div className="relative z-[1] flex h-dvh w-full overflow-hidden">
            <DesktopSidebar tab={tab} go={go} owner={owner} onTheme={() => setThemes(true)} />
            <div key={tab} className="tab-in h-full min-w-0 flex-1 overflow-y-auto">
              {tab === "home" ? (
                <DesktopHome onSend={() => setFlow({})} onReceive={() => setReceive(true)} onPick={(p) => setFlow({ start: p })} onProof={openProof} go={go} />
              ) : (
                <div className="mx-auto w-full max-w-[760px] px-9 py-8">
                  {tab === "people" && <PeopleTab onAdd={() => setProfile({ kind: "add" })} onEdit={edit} onPick={(p) => setFlow({ start: p })} />}
                  {tab === "jar" && <JarPage />}
                  {tab === "shield" && <ShieldTab onProof={openProof} />}
                  {tab === "hood" && <HoodTab proofFor={proofFor} receipt={receipt} onClear={() => { setProofFor(undefined); setReceipt(undefined); }} />}
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
      <>
      <Backdrop />
      <main className="relative z-[1] mx-auto w-full max-w-[440px] px-4 pb-[calc(98px+env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="mb-4 flex items-center justify-between">
          <Wordmark />
          <div className="flex items-center gap-2.5">
            <SpeakerButton />
            <ThemeButton onClick={() => setThemes(true)} />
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
      </>
      )}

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
