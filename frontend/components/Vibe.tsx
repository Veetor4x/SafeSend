"use client";

import { useTheme } from "@/lib/theme";
import { ModeSwitch, ThemeCards } from "./ThemePicker";
import { Sparkle, Wordmark } from "./ui";

/** First open: pick a theme pack. Tapping a card recolours this whole screen live. */
export function Vibe() {
  const { finishVibe } = useTheme();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[460px] flex-col gap-6 px-4 pb-10 pt-8">
      <div className="pop flex items-center justify-between"><Wordmark /><Sparkle size={22} /></div>
      <div className="pop space-y-2" style={{ ["--i" as string]: 1 }}>
        <h1 className="text-[2.6rem] leading-[1.05]">Pick your <span className="text-acct">vibe</span></h1>
        <p className="text-lg text-muted">Choose the look you like. You can change it any time in settings.</p>
      </div>
      <div className="pop" style={{ ["--i" as string]: 2 }}><ThemeCards /></div>
      <div className="pop space-y-2" style={{ ["--i" as string]: 3 }}>
        <div className="text-sm font-extrabold text-muted">Light or dark?</div>
        <ModeSwitch />
      </div>
      <div className="flex-1" />
      <button className="btn btn-orange shimmer pop w-full !min-h-[60px] !text-xl" style={{ ["--i" as string]: 4 }} onClick={finishVibe}>
        Let&apos;s go
      </button>
    </main>
  );
}
