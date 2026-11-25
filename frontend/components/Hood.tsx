"use client";

import { useQuery } from "@tanstack/react-query";
import { createPublicClient, defineChain, formatEther, http } from "viem";
import type { Address } from "viem";
import { addresses, BASESCAN, GITHUB, REACTIVE, REACTSCAN, SITE } from "@/lib/contracts";
import { JAR_LOOP, LASNA_RPC, LOOP, TESTS } from "@/lib/proof";
import { timeAgo, txUrl } from "@/lib/utils";
import { useData } from "@/hooks/useData";
import { useFlagTx } from "@/hooks/useFlagTx";
import type { Receipt } from "./SendFlow";
import { AdvancedToggle } from "./AdvancedToggle";
import { Sparkle } from "./ui";
import { Story } from "./Story";

const lasna = defineChain({
  id: 5318007, name: "Reactive Lasna", nativeCurrency: { name: "lREACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: [LASNA_RPC] } },
});
const COST_PER_CHECK = 0.0124; // lREACT per guard check that ends in a flag (measured)

const CONTRACTS: { name: string; line: string; addr: string; chain: "base" | "lasna" }[] = [
  { name: "SafeSend", line: "The send button. It refuses fakes and strangers.", addr: addresses.SafeSend, chain: "base" },
  { name: "ContactRegistry", line: "Your crew list, plus the marks on fake addresses.", addr: addresses.ContactRegistry, chain: "base" },
  { name: "ContactProfilesV2", line: "Your crew's names, photos and tags.", addr: addresses.ContactProfiles, chain: "base" },
  { name: "PoisonGuardReactive", line: "The always-on guard. It lives on Reactive Network.", addr: addresses.PoisonGuardReactive, chain: "lasna" },
  { name: "SaveJar", line: "Your Piggy Jar. It holds what auto-save sets aside.", addr: addresses.SaveJar, chain: "base" },
  { name: "PiggyJarReactive", line: "The always-on saver. It moves a little of each payment into your jar.", addr: addresses.PiggyJarReactive, chain: "lasna" },
  { name: "TestUSD", line: "Play money for testing (a labelled mock).", addr: addresses.TestUSD, chain: "base" },
  { name: "PoisonToken", line: "A pretend scam token that makes our demo fake (a labelled mock).", addr: addresses.PoisonToken, chain: "base" },
];

function Step({ n, title, children, art }: { n: number; title: string; children: React.ReactNode; art: React.ReactNode }) {
  return (
    <li className="sticker-flat flex gap-3 p-3">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-lilac">{art}</div>
      <div className="min-w-0">
        <div className="text-xs font-extrabold uppercase tracking-wide text-muted">Step {n}</div>
        <div className="font-display text-lg font-extrabold leading-tight">{title}</div>
        <p className="mt-0.5 text-sm font-semibold text-muted">{children}</p>
      </div>
    </li>
  );
}

const Art1 = () => (
  <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden>
    <rect x="6" y="14" width="22" height="22" rx="5" fill="#b4a0ff" stroke="var(--ink)" strokeWidth="3" />
    <rect x="36" y="28" width="22" height="22" rx="5" fill="#ffd84a" stroke="var(--ink)" strokeWidth="3" />
    <path d="M28 25h12M34 21l6 4-6 4" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="50" cy="14" r="6" fill="#ff5d5d" stroke="var(--ink)" strokeWidth="3" />
  </svg>
);
const Art2 = () => (
  <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden>
    <circle cx="32" cy="32" r="20" fill="var(--second)" stroke="var(--ink)" strokeWidth="3" />
    <circle cx="26" cy="29" r="3" fill="#22163d" /><circle cx="38" cy="29" r="3" fill="#22163d" />
    <path d="M24 38q8 6 16 0" fill="none" stroke="#22163d" strokeWidth="3" strokeLinecap="round" />
    <path d="M32 6v6M10 32H4M60 32h-6" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
const Art3 = () => (
  <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden>
    <path d="M14 8v48" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
    <path d="M16 10h34l-8 12 8 12H16z" fill="#ff5d5d" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
  </svg>
);

const Proof = ({ href, n, label, sub }: { href: string; n: string; label: string; sub: string }) => (
  <a className="sticker-flat flex min-h-14 items-center gap-3 p-3" target="_blank" rel="noreferrer" href={href}>
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[3px] border-ink bg-lime on-pastel font-display text-sm font-extrabold">{n}</span>
    <span className="min-w-0 flex-1"><span className="block text-base font-extrabold">{label}</span><span className="block text-xs font-semibold text-muted">{sub}</span></span>
    <span aria-hidden>↗</span>
  </a>
);

function ReceiptCard({ r, onClose }: { r: Receipt; onClose: () => void }) {
  return (
    <section className="sticker pop space-y-2 p-5">
      <div className="font-display text-2xl font-extrabold">Your receipt</div>
      <p className="text-base">You sent <b>{r.amount}</b> to <b>{r.name}</b>.</p>
      <p className="text-sm font-semibold text-moneyin">✓ Safety check passed: {r.name} was in your crew and not marked as fake.</p>
      <a className="btn btn-lime btn-sm" target="_blank" rel="noreferrer" href={txUrl(r.hash)}>See it on the public record ↗</a>
      <p className="text-xs text-muted">The public record is Basescan, a website that shows every payment on the Base network.</p>
      <button className="btn btn-sm" onClick={onClose}>Close</button>
    </section>
  );
}

function ProofCard({ address, onClose }: { address: string; onClose: () => void }) {
  const { owner, flags, twinOf } = useData();
  const flag = flags.find((f) => f.address.toLowerCase() === address.toLowerCase());
  const lookup = useFlagTx(owner, address as Address, !flag);
  const hash = flag?.txHash ?? lookup.data ?? undefined;
  const twin = twinOf(address);
  return (
    <section className="sticker alert-card pop relative space-y-3 overflow-hidden p-5">
      <Sparkle className="absolute right-4 top-4" size={18} />
      <div className="font-display text-2xl font-extrabold">Proof for this catch</div>
      <p className="alert-muted text-base">
        {twin ? `A fake copy of ${twin.name} was caught` : "A fake address was caught"}
        {flag ? ` ${timeAgo(flag.flaggedAt)}` : ""}, with no human involved.
      </p>
      <div className="space-y-2">
        <Proof href={`${REACTSCAN}/address/${REACTIVE}`} n="2" label="Guard caught it" sub="The always-on guard's record on Reactive Network" />
        {hash ? (
          <Proof href={txUrl(hash)} n="3" label="Marked as fake" sub="The mark on Base that makes SafeSend say no" />
        ) : (
          <p className="alert-muted text-sm">{lookup.isLoading ? "Finding the record…" : "We couldn't find that record just now."}</p>
        )}
      </div>
      <button className="btn btn-sm" onClick={onClose}>Close proof</button>
    </section>
  );
}

export function HoodTab({ proofFor, receipt, onClear }: { proofFor?: string; receipt?: Receipt; onClear: () => void }) {
  const { people, stopped, radar } = useData();
  const guard = useQuery({
    queryKey: ["guardBalance"], refetchInterval: 30000, retry: 1,
    queryFn: async () => Number(formatEther(await createPublicClient({ chain: lasna, transport: http() }).getBalance({ address: REACTIVE }))),
  });
  const fuel = guard.data;
  const link = "underline decoration-2 underline-offset-2";
  return (
    <div className="space-y-6">
      <header className="pop pt-1">
        <h1 className="text-4xl">Under the hood</h1>
        <p className="mt-1 text-base text-muted">How safesend. keeps you safe, in plain words, with receipts you can check.</p>
      </header>

      {receipt && <ReceiptCard r={receipt} onClose={onClear} />}
      {proofFor && <ProofCard address={proofFor} onClose={onClear} />}

      <section>
        <h2 className="mb-3 text-2xl">How SafeSend protects you</h2>
        <ol className="space-y-3">
          <Step n={1} title="A payment touches your wallet" art={<Art1 />}>
            Anything sent to or from your wallet leaves a public record on Base, the network where your money lives.
          </Step>
          <Step n={2} title="Our always-on guard on Reactive Network checks if the sender looks like someone in your crew" art={<Art2 />}>
            Reactive Network runs small programs that never sleep. Ours spots senders that copy the start and end of a friend&apos;s address.
          </Step>
          <Step n={3} title="If it's a fake, the guard marks it on Base within seconds, and SafeSend blocks it" art={<Art3 />}>
            SafeSend then refuses to pay that address, so you can&apos;t send to it by mistake.
          </Step>
        </ol>
      </section>

      <Story />

      <section className="space-y-3">
        <h2 className="text-2xl">Automation #2: Piggy Jar</h2>
        <ol className="space-y-2 text-base">
          <li className="sticker-flat p-3"><b>1.</b> Someone in your crew pays you on Base.</li>
          <li className="sticker-flat p-3"><b>2.</b> A second always-on program on Reactive Network sees it and works out your share (5, 10 or 20%).</li>
          <li className="sticker-flat p-3"><b>3.</b> It tells SaveJar on Base to move that share into your jar, with no tap from you. A SafeLock date can keep it untouchable.</li>
        </ol>
        <p className="text-sm text-muted">Payments from fakes or strangers are never saved from.</p>
        <div className="space-y-2">
          <Proof href={txUrl(JAR_LOOP.payment)} n="1" label="Taiyo pays" sub="A crew payment lands on Base" />
          <Proof href={`${REACTSCAN}/tx/${JAR_LOOP.reactive}`} n="2" label="Saver reacts" sub="Reactive Network works out the share" />
          <Proof href={txUrl(JAR_LOOP.saved)} n="3" label="Saved to jar" sub="The jar receives its share on Base" />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-2xl">Community Scam Radar</h2>
        <p className="text-sm text-muted">
          Every fake the guard catches is marked in public on Base, so SafeSend can read them all and count how many wallets each fake tried to trick.
          {radar.ready ? <> Seen so far: <b className="text-ink">{radar.total}</b> {radar.total === 1 ? "fake address" : "fake addresses"} (recent history only).</> : null}
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-2xl">Live right now</h2>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="sticker-flat p-3"><div className="font-display text-2xl font-extrabold">{people.length}</div><div className="text-xs font-semibold text-muted">friends protected</div></div>
          <div className="sticker-flat p-3"><div className="font-display text-2xl font-extrabold">{stopped}</div><div className="text-xs font-semibold text-muted">fakes caught</div></div>
          <div className="sticker-flat p-3">
            <div className="font-display text-2xl font-extrabold">{fuel === undefined ? "n/a" : fuel.toFixed(2)}</div>
            <div className="text-xs font-semibold text-muted">guard fuel left</div>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          The guard pays a tiny fuel fee (lREACT) each time it checks something.
          {fuel !== undefined && <> Enough for about {Math.floor(fuel / COST_PER_CHECK)} more catches.</>}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl">Check our work</h2>
        <ul className="space-y-2">
          {CONTRACTS.map((c) => (
            <li key={c.name} className="sticker-flat p-3">
              <div className="font-display text-lg font-extrabold">{c.name}</div>
              <div className="text-sm font-semibold text-muted">{c.line}</div>
              <div className="mt-1 break-all font-mono text-[11px] text-muted">{c.addr}</div>
              <a className={`mt-1 inline-flex min-h-11 items-center text-sm font-extrabold ${link}`} target="_blank" rel="noreferrer"
                href={c.chain === "base" ? `${BASESCAN}/address/${c.addr}#code` : `${REACTSCAN}/address/${c.addr}`}>
                {c.chain === "base" ? "View code ✓ verified" : "View on Reactscan"}
              </a>
            </li>
          ))}
        </ul>

        <h3 className="pt-2 text-xl">Latest proof</h3>
        <p className="text-sm text-muted">One real catch, start to finish, about {LOOP.seconds} second end to end.</p>
        <div className="space-y-2">
          <Proof href={txUrl(LOOP.origin)} n="1" label="Scam transaction" sub="The fake sends us a payment on Base" />
          <Proof href={`${REACTSCAN}/tx/${LOOP.reactive}`} n="2" label="Guard caught it" sub="Our guard spots the lookalike on Reactive Network" />
          <Proof href={txUrl(LOOP.callback)} n="3" label="Marked as fake" sub="The guard marks it on Base, and SafeSend blocks it" />
        </div>

        <div className="sticker-flat space-y-1 p-3 text-sm">
          <div className="font-extrabold">✓ {TESTS.count} automatic tests passed</div>
          <p className="text-muted">They cover {TESTS.linesCovered} of our contract code.</p>
          <a className={`inline-flex min-h-11 items-center font-extrabold ${link}`} target="_blank" rel="noreferrer" href={GITHUB}>See all the code on GitHub ↗</a>
          <a className={`flex min-h-11 items-center font-extrabold ${link}`} target="_blank" rel="noreferrer" href={SITE}>Live app: getsafesend.vercel.app ↗</a>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xl">Words we used</h3>
        <dl className="sticker-flat space-y-2 p-3 text-sm">
          <div><dt className="inline font-extrabold">Base: </dt><dd className="inline text-muted">the public network where your payments are recorded.</dd></div>
          <div><dt className="inline font-extrabold">Reactive Network: </dt><dd className="inline text-muted">a network of always-on programs, like our guard.</dd></div>
          <div><dt className="inline font-extrabold">Testnet: </dt><dd className="inline text-muted">a practice network. The money here is pretend.</dd></div>
          <div><dt className="inline font-extrabold">Lookalike: </dt><dd className="inline text-muted">an address that copies the start and end of a real one.</dd></div>
        </dl>
        <AdvancedToggle />
        <p className="pb-4 text-xs text-muted">Built for the Reactive Omni Buildathon. Never use real funds.</p>
      </section>
    </div>
  );
}
