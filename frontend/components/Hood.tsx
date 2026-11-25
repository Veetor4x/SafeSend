"use client";

import { useQuery } from "@tanstack/react-query";
import { createPublicClient, defineChain, formatEther, http } from "viem";
import { addresses, BASESCAN, GITHUB, REACTIVE, REACTSCAN } from "@/lib/contracts";
import { LASNA_RPC, LOOP, TESTS } from "@/lib/proof";
import { timeAgo, txUrl } from "@/lib/utils";
import { useData } from "@/hooks/useData";
import { useFlagTx } from "@/hooks/useFlagTx";
import { AdvancedToggle } from "./AdvancedToggle";
import { Sparkle } from "./ui";
import type { Address } from "viem";

const lasna = defineChain({
  id: 5318007, name: "Reactive Lasna", nativeCurrency: { name: "lREACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: [LASNA_RPC] } },
});

const CONTRACTS: { name: string; addr: string; chain: "base" | "lasna"; note: string }[] = [
  { name: "ContactRegistry", addr: addresses.ContactRegistry, chain: "base", note: "address book + scam flags" },
  { name: "SafeSend", addr: addresses.SafeSend, chain: "base", note: "sends only to safe contacts" },
  { name: "ContactProfiles", addr: addresses.ContactProfiles, chain: "base", note: "photo book (photos + tags)" },
  { name: "TestUSD", addr: addresses.TestUSD, chain: "base", note: "mock test token" },
  { name: "PoisonToken", addr: addresses.PoisonToken, chain: "base", note: "mock scam token for the demo" },
  { name: "PoisonGuardReactive", addr: addresses.PoisonGuardReactive, chain: "lasna", note: "the Reactive contract on Lasna" },
];

function Step({ n, title, chain, children, art }: { n: number; title: string; chain: string; children: React.ReactNode; art: React.ReactNode }) {
  return (
    <li className="sticker-flat flex gap-3 p-3">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-lilac">{art}</div>
      <div className="min-w-0">
        <div className="text-xs font-extrabold uppercase tracking-wide text-muted">Step {n} · {chain}</div>
        <div className="font-display text-lg font-extrabold leading-tight">{title}</div>
        <p className="mt-0.5 text-sm font-semibold text-muted">{children}</p>
      </div>
    </li>
  );
}

const Art1 = () => (
  <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden>
    <rect x="6" y="14" width="22" height="22" rx="5" fill="#b4a0ff" stroke="#22163d" strokeWidth="3" />
    <rect x="36" y="28" width="22" height="22" rx="5" fill="#ffd84a" stroke="#22163d" strokeWidth="3" />
    <path d="M28 25h12M34 21l6 4-6 4" fill="none" stroke="#22163d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="50" cy="14" r="6" fill="#ff5d5d" stroke="#22163d" strokeWidth="3" />
  </svg>
);
const Art2 = () => (
  <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden>
    <circle cx="32" cy="32" r="20" fill="#b8f35c" stroke="#22163d" strokeWidth="3" />
    <path d="M36 12L22 36h10l-4 16 16-26H34z" fill="#ff8a3d" stroke="#22163d" strokeWidth="3" strokeLinejoin="round" />
  </svg>
);
const Art3 = () => (
  <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden>
    <path d="M14 8v48" stroke="#22163d" strokeWidth="4" strokeLinecap="round" />
    <path d="M16 10h34l-8 12 8 12H16z" fill="#ff5d5d" stroke="#22163d" strokeWidth="3" strokeLinejoin="round" />
  </svg>
);

function ProofCard({ address, onClose }: { address: string; onClose: () => void }) {
  const { owner, flags, twinOf } = useData();
  const flag = flags.find((f) => f.address.toLowerCase() === address.toLowerCase());
  const lookup = useFlagTx(owner, address as Address, !flag);
  const hash = flag?.txHash ?? lookup.data ?? undefined;
  const twin = twinOf(address);
  return (
    <section className="sticker pop relative overflow-hidden !bg-ink p-5 text-white">
      <Sparkle className="absolute right-4 top-4" size={18} />
      <div className="font-display text-2xl font-extrabold">Proof for this catch</div>
      <p className="mt-1 text-base text-white/80">
        {twin ? `A fake copy of ${twin.name} was flagged` : "A fake address was flagged"}
        {flag ? ` ${timeAgo(flag.flaggedAt)}` : ""}, with no human involved.
      </p>
      <ol className="mt-3 space-y-2 text-sm font-semibold">
        <li>① A forged transfer from the lookalike hit your wallet on Base Sepolia.</li>
        <li>
          ② The Reactive contract saw it on Lasna and judged it a lookalike.{" "}
          <a className="text-lime underline" target="_blank" rel="noreferrer" href={`${REACTSCAN}/address/${REACTIVE}`}>See its transactions</a>
        </li>
        <li>
          ③ It called flagAddress back on Base Sepolia.{" "}
          {hash ? (
            <a className="text-lime underline" target="_blank" rel="noreferrer" href={txUrl(hash)}>See the callback tx</a>
          ) : lookup.isLoading ? "Finding the callback transaction…" : (
            <a className="text-lime underline" target="_blank" rel="noreferrer" href={`${BASESCAN}/address/${addresses.ContactRegistry}`}>Callback tx not found: see the registry</a>
          )}
        </li>
      </ol>
      <button className="btn btn-sm mt-4" onClick={onClose}>Close proof</button>
    </section>
  );
}

export function HoodTab({ proofFor, onCloseProof }: { proofFor?: string; onCloseProof: () => void }) {
  const { people, stopped } = useData();
  const guard = useQuery({
    queryKey: ["guardBalance"], refetchInterval: 30000, retry: 1,
    queryFn: async () => formatEther(await createPublicClient({ chain: lasna, transport: http() }).getBalance({ address: REACTIVE })),
  });
  const link = "underline decoration-2 underline-offset-2";
  return (
    <div className="space-y-6">
      <header className="pop pt-1">
        <h1 className="text-4xl">Under the hood</h1>
        <p className="mt-1 text-base text-muted">For the curious (and the judges). The magic, with receipts.</p>
      </header>

      {proofFor && <ProofCard address={proofFor} onClose={onCloseProof} />}

      <section>
        <h2 className="mb-3 text-2xl">How it works</h2>
        <ol className="space-y-3">
          <Step n={1} title="Origin event" chain="Base Sepolia" art={<Art1 />}>
            A token transfer into or out of a watched wallet is emitted on-chain.
          </Step>
          <Step n={2} title="PoisonGuardReactive reacts" chain="Reactive Lasna" art={<Art2 />}>
            It sees the event and checks if the other address copies the first 4 and last 4 characters of one of your contacts.
          </Step>
          <Step n={3} title="flagAddress callback" chain="Base Sepolia" art={<Art3 />}>
            It calls the registry back and SafeSend refuses to pay that address. No bot, no server.
          </Step>
        </ol>
      </section>

      <section>
        <h2 className="mb-3 text-2xl">Live stats</h2>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="sticker-flat p-3"><div className="font-display text-xl font-extrabold">{guard.data ? Number(guard.data).toFixed(3) : "n/a"}</div><div className="text-xs text-muted">guard lREACT</div></div>
          <div className="sticker-flat p-3"><div className="font-display text-xl font-extrabold">{stopped}</div><div className="text-xs text-muted">flags</div></div>
          <div className="sticker-flat p-3"><div className="font-display text-xl font-extrabold">{people.length}</div><div className="text-xs text-muted">contacts watched</div></div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-2xl">Contracts</h2>
        <ul className="space-y-2">
          {CONTRACTS.map((c) => (
            <li key={c.name} className="sticker-flat p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-display text-lg font-extrabold">{c.name}</span>
                <span className="text-xs font-extrabold text-muted">{c.chain === "base" ? "Base Sepolia" : "Reactive Lasna"}</span>
              </div>
              <div className="break-all font-mono text-xs text-muted">{c.addr}</div>
              <div className="mt-1 text-xs text-muted">{c.note}</div>
              <a className={`mt-1.5 inline-flex min-h-11 items-center text-sm font-extrabold ${link}`} target="_blank" rel="noreferrer"
                href={c.chain === "base" ? `${BASESCAN}/address/${c.addr}#code` : `${REACTSCAN}/address/${c.addr}`}>
                {c.chain === "base" ? "✓ Verified code on Basescan" : "View on Reactscan"}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-2xl">Latest full loop</h2>
        <div className="sticker-flat space-y-2 p-3 text-sm">
          <p className="text-muted">A fake caught end to end in about {LOOP.seconds} second on-chain.</p>
          <a className={`block min-h-11 break-all font-semibold ${link}`} target="_blank" rel="noreferrer" href={txUrl(LOOP.origin)}>① Origin (Base): {LOOP.origin.slice(0, 12)}…{LOOP.origin.slice(-6)}</a>
          <a className={`block min-h-11 break-all font-semibold ${link}`} target="_blank" rel="noreferrer" href={`${REACTSCAN}/tx/${LOOP.reactive}`}>② Reactive (Lasna): {LOOP.reactive.slice(0, 12)}…{LOOP.reactive.slice(-6)}</a>
          <a className={`block min-h-11 break-all font-semibold ${link}`} target="_blank" rel="noreferrer" href={txUrl(LOOP.callback)}>③ Callback (Base): {LOOP.callback.slice(0, 12)}…{LOOP.callback.slice(-6)}</a>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl">Open source</h2>
        <div className="sticker-flat space-y-1 p-3 text-sm">
          <a className={`block min-h-11 font-extrabold ${link}`} target="_blank" rel="noreferrer" href={GITHUB}>GitHub: Veetor4x/SafeSend</a>
          <p className="text-muted">{TESTS.note}.</p>
        </div>
        <AdvancedToggle />
        <p className="pb-4 text-xs text-muted">Testnet demo built for the Reactive Omni Buildathon. Never use real funds. Mocks are labelled TestUSD and PoisonToken.</p>
      </section>
    </div>
  );
}
