"use client";

import { useEffect, useState } from "react";
import { parseAbiItem, toEventSelector, type Address } from "viem";
import { REGISTRY } from "@/lib/contracts";
import { fetchLogs, topicOf } from "@/lib/logsApi";

const REMOVED_TOPIC = toEventSelector(parseAbiItem("event ContactRemoved(address indexed owner, address indexed addr)"));

/** Addresses this owner once had as contacts and later removed (lower-case). Used to hide their payments from Recent. */
export function useRemoved(owner: Address | undefined): Set<string> {
  const [set, setSet] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!owner) return;
    let stop = false;
    (async () => {
      const logs = await fetchLogs({ address: REGISTRY, topic0: REMOVED_TOPIC, topic1: topicOf(owner) });
      if (stop || !logs) return;
      setSet(new Set(logs.map((l) => `0x${l.topics[2].slice(26)}`.toLowerCase())));
    })();
    return () => {
      stop = true;
    };
  }, [owner]);
  return set;
}
