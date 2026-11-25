import { addresses, BASESCAN, REACTSCAN } from "@/lib/contracts";
import { AdvancedToggle } from "./AdvancedToggle";

const ROWS: { name: string; addr: string; chain: "base" | "lasna"; note: string }[] = [
  { name: "ContactRegistry", addr: addresses.ContactRegistry, chain: "base", note: "Your address book + scam flags" },
  { name: "SafeSend", addr: addresses.SafeSend, chain: "base", note: "Sends only to safe contacts" },
  { name: "TestUSD", addr: addresses.TestUSD, chain: "base", note: "Test token (mock)" },
  { name: "PoisonToken", addr: addresses.PoisonToken, chain: "base", note: "Demo scam-token (mock)" },
  { name: "PoisonGuardReactive", addr: addresses.PoisonGuardReactive, chain: "lasna", note: "Watches transfers, on Reactive Lasna" },
];

export function Footer() {
  return (
    <footer className="mt-10 space-y-6 border-t border-white/10 pt-8 text-sm text-zinc-400">
      <div>
        <h2 className="mb-2 text-base font-bold text-zinc-100">How it works</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            <b className="text-zinc-200">Origin event (Base Sepolia):</b> a token transfer into or out of your wallet
            is emitted on-chain.
          </li>
          <li>
            <b className="text-zinc-200">Reactive contract (Lasna):</b> PoisonGuardReactive sees it and checks whether
            the other address looks like one of your contacts (same first 4 + last 4 characters).
          </li>
          <li>
            <b className="text-zinc-200">Callback (Base Sepolia):</b> it calls <code>flagAddress</code> on the registry, and
            SafeSend then refuses to send there. No bot, no server, automatic.
          </li>
        </ol>
      </div>
      <div>
        <h2 className="mb-2 text-base font-bold text-zinc-100">Contracts</h2>
        <ul className="space-y-2">
          {ROWS.map((r) => (
            <li key={r.name} className="flex flex-col rounded-lg bg-white/5 px-3 py-2">
              <span className="text-zinc-200">
                {r.name} <span className="text-xs text-zinc-500">· {r.chain === "base" ? "Base Sepolia" : "Reactive Lasna"}</span>
              </span>
              <a
                className="break-all font-mono text-xs text-indigo-300 underline"
                target="_blank"
                rel="noreferrer"
                href={`${r.chain === "base" ? BASESCAN : REACTSCAN}/address/${r.addr}`}
              >
                {r.addr}
              </a>
              <span className="text-xs text-zinc-500">{r.note}</span>
            </li>
          ))}
        </ul>
      </div>
      <AdvancedToggle />
      <p className="pb-6 text-xs text-zinc-500">Testnet demo built for the Reactive Omni Buildathon. Never use real funds.</p>
    </footer>
  );
}
