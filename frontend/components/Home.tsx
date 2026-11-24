"use client";

import { useEffect, useState } from "react";
import { useBalance, useReadContract, useReadContracts } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { formatUnits, isAddress, parseUnits, type Address } from "viem";
import { REGISTRY, registryAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS, type Contact, type Flag } from "@/lib/contracts";
import { addrUrl, errMessage, isLookalike, short, timeAgo, txUrl } from "@/lib/utils";
import { sendTx } from "@/lib/tx";
import { useFlags } from "@/hooks/useFlags";
import { useFlagTx } from "@/hooks/useFlagTx";
import { Avatar } from "./Avatar";
import { AddContact } from "./AddContact";
import { SendSheet } from "./SendSheet";
import { useToast } from "./Toast";

const card = "rounded-2xl border border-white/10 bg-white/5 p-4";

export function Home({ owner }: { owner: Address }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [prefill, setPrefill] = useState<string>();
  const [sendTo, setSendTo] = useState<Contact>();

  const { data: ethBal } = useBalance({ address: owner });
  const { data: tusd } = useReadContract({ address: TESTUSD, abi: testUsdAbiT, functionName: "balanceOf", args: [owner], query: { refetchInterval: 8000 } });
  const { data: rawContacts, isLoading: contactsLoading } = useReadContract({
    address: REGISTRY,
    abi: registryAbiT,
    functionName: "getContacts",
    args: [owner],
    query: { refetchInterval: 8000 },
  });
  const contacts: Contact[] = ((rawContacts as { addr: Address; label: string; avatarURI: string; verified: boolean }[] | undefined) ?? []).map((c) => ({
    address: c.addr,
    label: c.label,
    avatarURI: c.avatarURI,
    verified: c.verified,
  }));

  const { flags, loading: flagsLoading, refetchStatus } = useFlags(owner, () => {
    toast("Scam address blocked", "danger");
    qc.invalidateQueries();
  });

  return (
    <div className="space-y-5 pt-5">
      <Balances owner={owner} eth={ethBal?.value} tusd={tusd as bigint | undefined} />

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Your contacts</h2>
          {!adding && (
            <button onClick={() => { setPrefill(undefined); setAdding(true); }} className="rounded-lg bg-indigo-500 px-3 py-1.5 text-sm font-semibold">
              + Add contact
            </button>
          )}
        </div>
        {adding && <div className="mb-4"><AddContact key={prefill ?? "new"} owner={owner} contacts={contacts} prefill={prefill} onClose={() => setAdding(false)} /></div>}
        {contactsLoading ? (
          <p className="text-sm text-zinc-400">Loading contacts…</p>
        ) : contacts.length === 0 ? (
          <p className={`${card} text-center text-sm text-zinc-400`}>No contacts yet. Add a friend to send them money safely.</p>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {contacts.map((c) => (
              <button key={c.address} onClick={() => setSendTo(c)} className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/5 p-3 text-center transition active:scale-95 hover:bg-white/10">
                <Avatar src={c.avatarURI} label={c.label} size={64} />
                <span className="w-full truncate text-sm font-semibold">{c.label}</span>
                <span className="font-mono text-[10px] text-zinc-400">{short(c.address)}</span>
                {c.verified && <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">✓ Verified</span>}
              </button>
            ))}
          </div>
        )}
      </section>

      <PasteSend
        owner={owner}
        contacts={contacts}
        flags={flags}
        onSend={setSendTo}
        onAdd={(a) => { setPrefill(a); setAdding(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}
      />

      <Blocked owner={owner} flags={flags} contacts={contacts} loading={flagsLoading} onUnflagged={() => { refetchStatus(); qc.invalidateQueries(); }} />

      {sendTo && <SendSheet owner={owner} contact={sendTo} onClose={() => setSendTo(undefined)} />}
    </div>
  );
}

function Balances({ owner, eth, tusd }: { owner: Address; eth?: bigint; tusd?: bigint }) {
  const qc = useQueryClient();
  const [claimed, setClaimed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const ck = `safesend:minted:${owner.toLowerCase()}`;
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setClaimed(localStorage.getItem(ck) === "1");
    } catch {
      /* ignore */
    }
  }, [ck]);

  async function mint() {
    setBusy(true);
    setErr(undefined);
    try {
      await sendTx({ address: TESTUSD, abi: testUsdAbiT, functionName: "mint", args: [owner, parseUnits("100", TUSD_DECIMALS)] });
      try { localStorage.setItem(ck, "1"); } catch { /* ignore */ }
      setClaimed(true);
      await qc.invalidateQueries();
    } catch (e) {
      setErr(errMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const showMint = tusd !== undefined && tusd === 0n && !claimed;
  return (
    <section className={card}>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-xs uppercase tracking-wide text-zinc-400">TestUSD</div>
          <div className="text-2xl font-bold">{tusd === undefined ? "…" : Number(formatUnits(tusd, TUSD_DECIMALS)).toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wide text-zinc-400">ETH (test)</div>
          <div className="text-2xl font-bold">{eth === undefined ? "…" : Number(formatUnits(eth, 18)).toFixed(4)}</div>
        </div>
      </div>
      {showMint && (
        <div className="mt-4 border-t border-white/10 pt-3">
          <button disabled={busy} onClick={mint} className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-semibold hover:bg-white/20 disabled:opacity-50">
            {busy ? "Confirm in wallet…" : "Get test USD (one time)"}
          </button>
          <p className="mt-1.5 text-xs text-zinc-400">Gives you 100 free TestUSD. It uses limited testnet funds, so it&apos;s one per wallet and disappears once you have a balance.</p>
          {err && <p className="mt-1 text-xs text-red-400">{err}</p>}
        </div>
      )}
    </section>
  );
}

function PasteSend({
  owner, contacts, flags, onSend, onAdd,
}: { owner: Address; contacts: Contact[]; flags: Flag[]; onSend: (c: Contact) => void; onAdd: (a: string) => void }) {
  const [v, setV] = useState("");
  const a = v.trim();
  const valid = isAddress(a, { strict: false });
  const { data } = useReadContracts({
    allowFailure: false,
    query: { enabled: valid, refetchInterval: 4000 },
    contracts: [
      { address: REGISTRY, abi: registryAbiT, functionName: "isVerifiedContact", args: [owner, a as Address] },
      { address: REGISTRY, abi: registryAbiT, functionName: "isFlagged", args: [owner, a as Address] },
      { address: REGISTRY, abi: registryAbiT, functionName: "flagReason", args: [owner, a as Address] },
    ],
  });
  const [verified, flagged, reason] = (data as [boolean, boolean, number] | undefined) ?? [];
  const flag = flags.find((f) => f.address.toLowerCase() === a.toLowerCase());
  const contact = contacts.find((c) => c.address.toLowerCase() === a.toLowerCase());
  // Not in the scanned history? Look the flag tx up by timestamp instead of linking to the registry.
  const lookup = useFlagTx(owner, valid ? (a as Address) : undefined, valid && flagged === true && !flag);
  const flagHash = flag?.txHash ?? lookup.data ?? undefined;

  return (
    <section className={card}>
      <h2 className="mb-2 text-lg font-bold">Paste an address</h2>
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="0x… address to check"
        autoCapitalize="none" autoCorrect="off" spellCheck={false}
        className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-3 font-mono text-sm outline-none focus:border-indigo-400"
      />
      {a && !valid && <p className="mt-2 text-xs text-red-400">Not a valid address.</p>}
      {valid && !data && <p className="mt-2 text-xs text-zinc-400">Checking…</p>}
      {valid && data && flagged && (
        <div className="mt-3 rounded-2xl border-2 border-red-500 bg-red-600/20 p-4 text-center" role="alert">
          <div className="text-2xl font-extrabold text-red-300">🚫 BLOCKED</div>
          <p className="mt-1 text-sm text-red-100">
            This address was flagged as a scam ({reason === 2 ? "DUST" : "LOOKALIKE"}). SafeSend won&apos;t send to it.
          </p>
          {flagHash ? (
            <a className="mt-2 inline-block text-sm text-red-200 underline" href={txUrl(flagHash)} target="_blank" rel="noreferrer">View the flag transaction</a>
          ) : lookup.isLoading ? (
            <p className="mt-2 text-sm text-red-200">Finding the flag transaction…</p>
          ) : (
            <a className="mt-2 inline-block text-sm text-red-200 underline" href={addrUrl(REGISTRY)} target="_blank" rel="noreferrer">Flag tx not found: view registry on Basescan</a>
          )}
        </div>
      )}
      {valid && data && !flagged && !verified && (
        <div className="mt-3 rounded-2xl border border-amber-400/50 bg-amber-400/10 p-4 text-center">
          <p className="font-semibold text-amber-200">Add them as a contact first.</p>
          <p className="mt-1 text-xs text-amber-100/80">SafeSend only sends to people you&apos;ve added, so a lookalike can&apos;t slip in.</p>
          <button onClick={() => onAdd(a)} className="mt-3 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-black">Add contact</button>
        </div>
      )}
      {valid && data && !flagged && verified && (
        <div className="mt-3 rounded-2xl border border-emerald-400/50 bg-emerald-400/10 p-4 text-center">
          <p className="font-semibold text-emerald-200">✓ Safe: {contact?.label ?? "verified contact"}</p>
          <button disabled={!contact} onClick={() => contact && onSend(contact)} className="mt-3 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-black">Send</button>
        </div>
      )}
    </section>
  );
}

function Blocked({ owner, flags, contacts, loading, onUnflagged }: { owner: Address; flags: Flag[]; contacts: Contact[]; loading: boolean; onUnflagged: () => void }) {
  void owner;
  const [busy, setBusy] = useState<string>();
  const [err, setErr] = useState<string>();
  async function unflag(a: Address) {
    setBusy(a);
    setErr(undefined);
    try {
      await sendTx({ address: REGISTRY, abi: registryAbiT, functionName: "unflag", args: [a] });
      onUnflagged();
    } catch (e) {
      setErr(errMessage(e));
    } finally {
      setBusy(undefined);
    }
  }
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">Blocked addresses</h2>
      {flags.length === 0 ? (
        <p className={`${card} text-center text-sm text-zinc-400`}>{loading ? "Scanning for flagged addresses…" : "Nothing blocked. Scam lookalikes will show up here automatically."}</p>
      ) : (
        <div className="space-y-3">
          {flags.map((f) => {
            const twin = contacts.find((c) => isLookalike(c.address, f.address));
            return (
              <div key={f.address} className="rounded-2xl border-2 border-red-500 bg-red-600/15 p-4">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold">{f.reason}</span>
                  <span className="text-xs text-red-200">{timeAgo(f.flaggedAt)}</span>
                </div>
                <div className="mt-2 break-all font-mono text-xs text-red-100">{f.address}</div>
                {twin && <p className="mt-1 text-sm text-red-200">Imitates your contact <b>{twin.label}</b> ({short(twin.address)})</p>}
                <div className="mt-3 flex items-center justify-between">
                  <a className="text-sm text-red-200 underline" href={txUrl(f.txHash)} target="_blank" rel="noreferrer">Flag tx on Basescan</a>
                  <button disabled={busy === f.address} onClick={() => unflag(f.address)} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold disabled:opacity-50">
                    {busy === f.address ? "Confirm in wallet…" : "Unflag"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {err && <p className="mt-2 text-sm text-red-400">{err}</p>}
    </section>
  );
}
