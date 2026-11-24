import { ConnectButton } from "./WalletButtons";

export function Landing() {
  return (
    <section className="flex flex-col items-center gap-8 px-1 pt-10 text-center">
      <div className="text-5xl">🛡️</div>
      <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
        Send crypto by tapping a friend&apos;s photo.
        <span className="mt-2 block text-xl font-semibold text-indigo-300 sm:text-2xl">
          Scam lookalike addresses get blocked automatically.
        </span>
      </h1>
      <ConnectButton big />
      <div className="w-full rounded-2xl border border-white/10 bg-white/5 p-5 text-left">
        <h2 className="text-lg font-bold">What is address poisoning?</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-300">
          Crypto addresses are long and unreadable, so people only check the first and last few characters. Scammers
          exploit that: they create an address that <b>looks the same at both ends</b> and send you a tiny
          transaction so it appears in your history. Later you copy it by mistake, and your money is gone for good.
        </p>
        <div className="mt-4 space-y-1 rounded-xl bg-black/40 p-3 font-mono text-xs">
          <div className="text-emerald-300">Real: 0xA1b2<span className="text-zinc-500">…7f3c9d…</span>e5F6</div>
          <div className="text-red-300">Fake: 0xA1b2<span className="text-zinc-500">…1e8a04…</span>e5F6</div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          SafeSend only lets you send to contacts <i>you</i> added, and it automatically flags lookalikes so they are
          blocked before any money moves.
        </p>
      </div>
    </section>
  );
}
