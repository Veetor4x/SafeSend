"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useReadContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { formatUnits, type Address } from "viem";
import {
  PROFILES, profilesAbiT, REGISTRY, registryAbiT, TESTUSD, testUsdAbiT, TUSD_DECIMALS, type Contact, type Flag, type Profile,
} from "@/lib/contracts";
import { isLookalike } from "@/lib/utils";
import { DAD_AVATAR } from "@/lib/avatars";
import { loadOrder, orderPeople, saveOrder } from "@/lib/order";
import { useFlags } from "./useFlags";
import { useActivity, type Activity } from "./useActivity";
import { useJar } from "./useJar";
import { useRadar } from "./useRadar";
import { useRemoved } from "./useRemoved";
import { sfx } from "@/lib/sound";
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
  refresh: () => void;
  refetchFlagStatus: () => void;
  jar: ReturnType<typeof useJar>;
  jarDrop: number;
  radar: ReturnType<typeof useRadar>;
  removed: Set<string>;
  move: (address: string, dir: -1 | 1) => void;
};
const Ctx = createContext<Data | null>(null);
export const useData = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData outside provider");
  return v;
};

export function DataProvider({ owner, children }: { owner: Address; children: React.ReactNode }) {
  const toast = useToast();
  const qc = useQueryClient();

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
    sfx.thunk();
    toast("Fake blocked! It can't trick you.", "danger");
    qc.invalidateQueries();
  });
  const act = useActivity(owner);
  const radar = useRadar();
  const removed = useRemoved(owner);
  const [jarDrop, setJarDrop] = useState(0);
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(loadOrder(owner));
  }, [owner]);
  const nameRef = useRef<(a: string) => string | undefined>(() => undefined);
  const jar = useJar(owner, (e) => {
    const who = e.from ? nameRef.current(e.from) : undefined;
    toast(`+$${Number(formatUnits(BigInt(e.amount), TUSD_DECIMALS)).toFixed(2)} saved${who ? ` from ${who}'s payment` : ""}`, "ok");
    sfx.clink();
    setJarDrop((n) => n + 1);
    qc.invalidateQueries();
  });

  const people: Person[] = useMemo(() => {
    const profiles = (rawProfiles as { name: string; avatar: string; tag: string; updatedAt: bigint }[] | undefined) ?? [];
    const sends = new Map<string, number>();
    for (const a of act.items) if (a.from.toLowerCase() === owner.toLowerCase()) sends.set(a.to.toLowerCase(), (sends.get(a.to.toLowerCase()) ?? 0) + 1);
    const list = contacts.map((c, i): Person => {
      const p: Profile | undefined = profiles[i] ? { name: profiles[i].name, avatar: profiles[i].avatar, tag: profiles[i].tag, updatedAt: Number(profiles[i].updatedAt) } : undefined;
      return {
        ...c,
        name: p?.name || c.label,
        photo: p?.avatar || ((p?.name || c.label).trim().toLowerCase() === "dad" ? DAD_AVATAR : c.avatarURI),
        tag: p?.tag ?? "",
        hasProfile: !!p && p.updatedAt > 0,
        sends: sends.get(c.address.toLowerCase()) ?? 0,
      };
    });
    // people you've set up in the photo book first, then by how often you pay them
    return orderPeople(list, saved);
  }, [contacts, rawProfiles, act.items, owner, saved]);

  const twinOf = useCallback((a: string) => people.find((p) => isLookalike(p.address, a)), [people]);
  const nameFor = useCallback((a: string) => people.find((p) => p.address.toLowerCase() === a.toLowerCase())?.name, [people]);
  useEffect(() => {
    nameRef.current = nameFor;
  });
  const move = useCallback(
    (address: string, dir: -1 | 1) => {
      const order = people.map((p) => p.address.toLowerCase());
      const i = order.indexOf(address.toLowerCase());
      const j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
      saveOrder(owner, order);
      setSaved(order);
    },
    [people, owner],
  );
  const refresh = useCallback(() => void qc.invalidateQueries(), [qc]);

  const value: Data = {
    owner, balance: balance as bigint | undefined, people, contactsLoading, flags, stopped, flagsLoading,
    activity: act.items, activityLoading: act.loading, canGoBack: act.canGoBack, lookFurtherBack: act.lookFurtherBack,
    twinOf, nameFor, refresh, refetchFlagStatus: () => void refetchStatus(), jar, jarDrop, radar, removed, move,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
