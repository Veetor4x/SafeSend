"use client";

/**
 * Tiny Web Audio engine: soft UI effects + an optional ambient loop, all synthesized in code (no audio files).
 * Settings live on the phone. Effects are ~-24 dB, never overlap, and are skipped under prefers-reduced-motion.
 */
import { useSyncExternalStore } from "react";

type Prefs = { sfx: boolean; music: boolean; muted: boolean };
const KEY = "safesend:sound";
const DEFAULTS: Prefs = { sfx: true, music: false, muted: false };

let prefs: Prefs = DEFAULTS;
let loaded = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object") prefs = { ...DEFAULTS, ...v };
  } catch {
    /* defaults */
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;

const SFX_LEVEL = 0.063; // about -24 dB
const MUSIC_LEVEL = 0.03; // about -30 dB

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);
  }
  // Desktop browsers keep the context suspended until a real click or key press: resume on every gesture
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  return ctx;
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let busyUntil = 0; // one effect at a time

function tone(freq: number, start: number, dur: number, peak: number, type: OscillatorType = "sine", glideTo?: number) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g);
  g.connect(master!);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function effect(len: number, play: (t: number) => void) {
  load();
  if (!prefs.sfx || prefs.muted || reduced()) return;
  const c = ensure();
  if (!c || c.state !== "running") return;
  const now = c.currentTime;
  if (now < busyUntil) return;
  busyUntil = now + len;
  play(now + 0.005);
}

export const sfx = {
  /** gentle tick on button press */
  tick: () => effect(0.05, (t) => tone(1800, t, 0.04, SFX_LEVEL * 0.5, "triangle", 1200)),
  /** soft pop when a sheet opens */
  pop: () => effect(0.16, (t) => tone(420, t, 0.14, SFX_LEVEL * 0.9, "sine", 760)),
  /** coin clink when a jar save lands */
  clink: () =>
    effect(0.55, (t) => {
      tone(1568, t, 0.3, SFX_LEVEL * 0.8, "sine");
      tone(2093, t + 0.09, 0.42, SFX_LEVEL * 0.7, "sine");
    }),
  /** warm chime on a successful send */
  chime: () =>
    effect(0.9, (t) => {
      tone(523.25, t, 0.6, SFX_LEVEL * 0.8, "sine");
      tone(659.25, t + 0.12, 0.6, SFX_LEVEL * 0.7, "sine");
      tone(783.99, t + 0.24, 0.7, SFX_LEVEL * 0.7, "sine");
    }),
  /** low soft thunk when something is blocked */
  thunk: () => effect(0.3, (t) => tone(140, t, 0.26, SFX_LEVEL * 1.2, "sine", 70)),
};

// ---------- ambient music ----------
const BPM = 70;
const BEAT = 60 / BPM;
const CHORDS = [
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [130.81, 196.0, 261.63, 329.63], // Cmaj7
  [196.0, 246.94, 293.66, 392.0], // G
];
let musicTimer: ReturnType<typeof setInterval> | undefined;
let nextChordAt = 0;
let chordIndex = 0;
let playing = false;

function scheduleChord(at: number) {
  const c = ctx!;
  const chord = CHORDS[chordIndex++ % CHORDS.length];
  const len = BEAT * 4;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  lp.connect(musicBus!);
  for (const f of chord) {
    for (const det of [-4, 4]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      o.detune.value = det;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.12, at + len * 0.35);
      g.gain.linearRampToValueAtTime(0.0001, at + len + 0.6);
      o.connect(g);
      g.connect(lp);
      o.start(at);
      o.stop(at + len + 0.7);
    }
  }
  // gentle pulse: soft low tick on every beat
  for (let b = 0; b < 4; b++) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(90, at + b * BEAT);
    o.frequency.exponentialRampToValueAtTime(55, at + b * BEAT + 0.18);
    g.gain.setValueAtTime(0.0001, at + b * BEAT);
    g.gain.exponentialRampToValueAtTime(b === 0 ? 0.2 : 0.1, at + b * BEAT + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + b * BEAT + 0.22);
    o.connect(g);
    g.connect(musicBus!);
    o.start(at + b * BEAT);
    o.stop(at + b * BEAT + 0.3);
  }
}

function startMusic() {
  const c = ensure();
  if (!c || playing) return;
  playing = true;
  chordIndex = 0;
  nextChordAt = c.currentTime + 0.2;
  const pump = () => {
    while (nextChordAt < c.currentTime + 6) {
      scheduleChord(nextChordAt);
      nextChordAt += BEAT * 4;
    }
  };
  pump();
  musicTimer = setInterval(pump, 1500);
  musicBus!.gain.cancelScheduledValues(c.currentTime);
  musicBus!.gain.setValueAtTime(musicBus!.gain.value, c.currentTime);
  musicBus!.gain.linearRampToValueAtTime(MUSIC_LEVEL, c.currentTime + 2);
}

function stopMusic() {
  if (!ctx || !playing) return;
  playing = false;
  const c = ctx;
  musicBus!.gain.cancelScheduledValues(c.currentTime);
  musicBus!.gain.setValueAtTime(musicBus!.gain.value, c.currentTime);
  musicBus!.gain.linearRampToValueAtTime(0, c.currentTime + 2);
  const t = musicTimer;
  musicTimer = undefined;
  setTimeout(() => {
    if (t) clearInterval(t);
  }, 2100);
}

/** Reconcile the music with the settings (call after any change, from a tap so the browser allows audio). */
function sync() {
  load();
  if (prefs.music && !prefs.muted) startMusic();
  else stopMusic();
}

// ---------- settings (React) ----------
export const soundPrefs = {
  get: (): Prefs => {
    load();
    return prefs;
  },
  set(p: Partial<Prefs>) {
    load();
    prefs = { ...prefs, ...p };
    save();
    emit();
    sync();
  },
  /** First tap anywhere unlocks audio (browsers need a gesture). */
  unlock() {
    load();
    const c = ensure();
    if (prefs.music && !prefs.muted && !playing) startMusic();
    // if the first resume was refused, the next gesture retries (see the listeners in Shell)
    return c?.state === "running";
  },
};

export function useSoundPrefs(): Prefs {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => soundPrefs.get(),
    () => DEFAULTS,
  );
}
