"use client";

import { useEffect, useState } from "react";
import { Confetti, Photo, Sparkle } from "./ui";

const SCENES = [
  { ms: 5000, text: "Taiyo is in your crew. Your wallet knows his address, and so does safesend." },
  { ms: 6000, text: "A scammer sends you a tiny payment from a lookalike address, hoping you'll copy it by mistake later." },
  { ms: 6000, text: "Our always-on guard on Reactive Network compares the sender with your crew. Same start and same end? That's a fake." },
  { ms: 6000, text: "Within seconds the guard marks it as fake on Base. safesend. now says no to it." },
  { ms: 5000, text: "The real Taiyo is verified and safe, so your payment to him goes through." },
];

function Addr({ start, mid, end, tone }: { start: string; mid: string; end: string; tone: "ok" | "bad" }) {
  return (
    <span className="font-mono text-[13px]">
      <b className="rounded px-1 on-pastel" style={{ background: "var(--second)" }}>{start}</b>
      <span className={tone === "bad" ? "text-danger" : "text-muted"}> {mid} </span>
      <b className="rounded px-1 on-pastel" style={{ background: "var(--second)" }}>{end}</b>
    </span>
  );
}

const Scammer = () => (
  <svg viewBox="0 0 64 64" width="70" height="70" aria-hidden>
    <path d="M8 62c0-18 10-28 24-28s24 10 24 28z" fill="#3a2f5a" stroke="var(--ink)" strokeWidth="3" />
    <circle cx="32" cy="24" r="14" fill="#ffd0a8" stroke="var(--ink)" strokeWidth="3" />
    <rect x="16" y="20" width="32" height="9" rx="3" fill="#22163d" />
    <circle cx="26" cy="24.5" r="2" fill="#ff5d5d" /><circle cx="38" cy="24.5" r="2" fill="#ff5d5d" />
  </svg>
);
const Guard = ({ mad }: { mad?: boolean }) => (
  <svg viewBox="0 0 64 64" width="84" height="84" aria-hidden>
    <circle cx="32" cy="32" r="22" fill="var(--second)" stroke="var(--ink)" strokeWidth="3" />
    <circle cx="25" cy="29" r="3.2" fill="#22163d" /><circle cx="39" cy="29" r="3.2" fill="#22163d" />
    {mad ? <path d="M23 43q9-7 18 0" fill="none" stroke="#22163d" strokeWidth="3" strokeLinecap="round" /> : <path d="M24 39q8 6 16 0" fill="none" stroke="#22163d" strokeWidth="3" strokeLinecap="round" />}
    <path d="M32 6v7" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" /><circle cx="32" cy="5" r="3" fill="var(--accent)" stroke="var(--ink)" strokeWidth="2" />
  </svg>
);

/** A 28-second CSS/SVG story of the whole loop. No video files. */
export function Story() {
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [run, setRun] = useState(0); // bumps to restart scene animations

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing || reduced) return;
    const t = setTimeout(() => {
      if (scene < SCENES.length - 1) setScene(scene + 1);
      else setPlaying(false);
    }, SCENES[scene].ms);
    return () => clearTimeout(t);
  }, [playing, scene, reduced]);

  const to = (n: number) => { setScene(n); setRun((r) => r + 1); };
  const start = () => { to(0); setPlaying(true); };

  return (
    <section className="space-y-3">
      <h2 className="text-2xl">Watch how it works</h2>
      <div className="sticker relative overflow-hidden" style={{ minHeight: 270 }}>
        <div key={`${scene}-${run}`} className="fade-in flex h-[200px] items-center justify-center px-3">
          {scene === 0 && (
            <div className="flex items-center gap-4">
              <div className="bob"><Photo src="" name="Taiyo" size={84} /></div>
              <div className="space-y-1">
                <div className="font-display text-xl font-extrabold">Taiyo</div>
                <span className="chip">Friend</span>
                <div><Addr start="0x5aB5" mid="f221b4…" end="745d" tone="ok" /></div>
              </div>
            </div>
          )}
          {scene === 1 && (
            <div className="relative flex w-full items-center justify-between px-2">
              <Scammer />
              <div className="story-coin absolute left-1/2 top-1/2 -ml-4 -mt-4 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-ink bg-orange on-pastel font-display font-extrabold">$</div>
              <div className="text-right">
                <div className="mb-1 text-xs font-extrabold text-muted">Fake sender</div>
                <Addr start="0x5ab5" mid="db5941…" end="745d" tone="bad" />
                <div className="mt-2 text-xs font-extrabold text-muted">→ your wallet</div>
              </div>
            </div>
          )}
          {scene === 2 && (
            <div className="relative flex w-full items-center justify-around">
              <div className="space-y-2 text-center">
                <div className="text-xs font-extrabold text-muted">Your crew</div>
                <Addr start="0x5aB5" mid="f221b4…" end="745d" tone="ok" />
                <div className="text-xs font-extrabold text-muted">Sender</div>
                <Addr start="0x5ab5" mid="db5941…" end="745d" tone="bad" />
                <div className="pop font-display text-xl font-extrabold text-danger" style={{ ["--i" as string]: 12 }}>Same start, same end!</div>
              </div>
              <div className="relative"><Guard /><div className="story-scan absolute left-1/2 top-1/2 h-1 w-24 -translate-x-1/2 rounded-full bg-orange" /></div>
            </div>
          )}
          {scene === 3 && (
            <div className="flex w-full flex-col items-center gap-3">
              <div className="flex items-center gap-3"><Guard mad /><span className="story-flag text-4xl">🚩</span></div>
              <div className="story-shake alert-card relative w-full max-w-[280px] rounded-[20px] border-[3px] p-3 text-center">
                <Sparkle className="absolute right-3 top-2" size={14} />
                <div className="font-display text-2xl font-extrabold on-alert-danger">BLOCKED</div>
                <div className="alert-muted text-xs">Marked as fake on Base</div>
              </div>
            </div>
          )}
          {scene === 4 && (
            <div className="relative flex w-full flex-col items-center gap-3">
              <Confetti pieces={24} />
              <div className="flex items-center gap-3"><Photo src="" name="Taiyo" size={64} /><div className="font-display text-xl font-extrabold">Send $1 to Taiyo</div></div>
              <div className="pop flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-ink bg-lime on-pastel text-3xl font-extrabold" style={{ ["--i" as string]: 6 }}>✓</div>
            </div>
          )}
        </div>
        <p className="min-h-[3.5rem] px-4 text-center text-base font-semibold" aria-live="polite">{SCENES[scene].text}</p>
        <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1">
          <button className="btn btn-sm !px-3" aria-label="Previous scene" disabled={scene === 0} onClick={() => { setPlaying(false); to(scene - 1); }}>←</button>
          <div className="flex gap-1.5" aria-hidden>
            {SCENES.map((_, i) => <span key={i} className="h-2.5 w-2.5 rounded-full border-2 border-ink" style={{ background: i === scene ? "var(--accent)" : "transparent" }} />)}
          </div>
          {playing ? (
            <button className="btn btn-sm" onClick={() => setPlaying(false)}>Pause</button>
          ) : (
            <button className="btn btn-orange btn-sm" onClick={start}>{scene === SCENES.length - 1 ? "Replay" : "Play"}</button>
          )}
          <button className="btn btn-sm !px-3" aria-label="Next scene" disabled={scene === SCENES.length - 1} onClick={() => { setPlaying(false); to(scene + 1); }}>→</button>
        </div>
      </div>
    </section>
  );
}
