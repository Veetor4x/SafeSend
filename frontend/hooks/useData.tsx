"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useReadContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import type { Address } from "viem";
import {
  PROFILES, profilesAbiT, REGISTRY, registryAbiT, TESTUSD, testUsdAbiT, type Contact, type Flag, type Profile,
} from "@/lib/contracts";
import { isLookalike } from "@/lib/utils";
import { useFlags } from "./useFlags";
import { useActivity, type Activity } from "./useActivity";
import { useToast } from "@/components/Toast";

export type Person = Contact & { name: string; photo: string; tag: string; hasProfile: boolean; sends: number };

type Data = {
  owner: Address;
  balance: bigint | undefined;
  people: Person[];
  contactsLoading: boolean;
  flags: Flag[];
  stopped: number;
  flagsLoading: boolean;
  activity: Activity[];
  activityLoading: boolean;
  canGoBack: boolean;
  lookFurtherBack: () => void;
  twinOf: (a: string) => Person | undefined;
  nameFor: (a: string) => string | undefined;
  setNickname: (a: string, n: string) => void;
  refresh: () => void;
  refetchFlagStatus: () => void;
};
const Ctx = createContext<Data | null>(null);
export const useData = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData outside provider");
  return v;
};

const nickKey = (o: string) => `safesend:nick:${o.toLowerCase()}`;
const readNicks = (o: string): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(nickKey(o)) ?? "{}");
  } catch {
    return {};
  }
};

export function DataProvider({ owner, children }: { owner: Address; children: React.ReactNode }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [nicks, setNicks] = useState<Record<string, string>>(() => (typeof window === "undefined" ? {} : readNicks(owner)));

  const { data: balance } = useReadContract({ address: TESTUSD, abi: testUsdAbiT, functionName: "balanceOf", args: [owner], query: { refetchInterval: 8000 } });
  const { data: raw, isLoading: contactsLoading } = useReadContract({
    address: REGISTRY, abi: registryAbiT, functionName: "getContacts", args: [owner], query: { refetchInterval: 8000 },
  });
  const contacts: Contact[] = useMemo(
    () =>
      ((raw as { addr: Address; label: string; avatarURI: string; verified: boolean }[] | undefined) ?? []).map((c) => ({
        address: c.addr, label: c.label, avatarURI: c.avatarURI, verified: c.verified,
      })),
    [raw],
  );
  const { data: rawProfiles } = useReadContract({
    address: PROFILES, abi: profilesAbiT, functionName: "getProfiles", args: [owner, contacts.map((c) => c.address)],
    query: { enabled: contacts.length > 0, refetchInterval: 8000 },
  });

  const { flags, stopped, loading: flagsLoading, refetchStatus } = useFlags(owner, () => {
    toast("Fake blocked! It can't trick you.", "danger");
    qc.invalidateQueries();
  });
  const act = useActivity(owner);

  const people: Person[] = useMemo(() => {
    const profiles = (rawProfiles as { avatar: string; tag: string; updatedAt: bigint }[] | undefined) ?? [];
    const sends = new Map<string, number>();
    for (const a of act.items) if (a.from.toLowerCase() === owner.toLowerCase()) sends.set(a.to.toLowerCase(), (sends.get(a.to.toLowerCase()) ?? 0) + 1);
    const list = contacts.map((c, i): Person => {
      const p: Profile | undefined = profiles[i] ? { avatar: profiles[i].avatar, tag: profiles[i].tag, updatedAt: Number(profiles[i].updatedAt) } : undefined;
      return {
        ...c,
        name: nicks[c.address.toLowerCase()] || c.label,
        photo: p?.avatar || c.avatarURI,
        tag: p?.tag ?? "",
        hasProfile: !!p && p.updatedAt > 0,
        sends: sends.get(c.address.toLowerCase()) ?? 0,
      };
    });
    // people you've set up in the photo book first, then by how often you pay them
    return list.sort((a, b) => Number(b.hasProfile) - Number(a.hasProfile) || b.sends - a.sends || a.name.localeCompare(b.name));
  }, [contacts, rawProfiles, act.items, nicks, owner]);

  const twinOf = useCallback((a: string) => people.find((p) => isLookalike(p.address, a)), [people]);
  const nameFor = useCallback((a: string) => people.find((p) => p.address.toLowerCase() === a.toLowerCase())?.name, [people]);
  const setNickname = useCallback(
    (a: string, n: string) => {
      setNicks((cur) => {
        const next = { ...cur };
        if (n.trim()) next[a.toLowerCase()] = n.trim();
        else delete next[a.toLowerCase()];
        try {
          localStorage.setItem(nickKey(owner), JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [owner],
  );
  const refresh = useCallback(() => void qc.invalidateQueries(), [qc]);

  const value: Data = {
    owner, balance: balance as bigint | undefined, people, contactsLoading, flags, stopped, flagsLoading,
    activity: act.items, activityLoading: act.loading, canGoBack: act.canGoBack, lookFurtherBack: act.lookFurtherBack,
    twinOf, nameFor, setNickname, refresh, refetchFlagStatus: () => void refetchStatus(),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
