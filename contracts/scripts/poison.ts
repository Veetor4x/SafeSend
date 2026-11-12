// SafeSend demo: one full address-poisoning loop on testnet.
//
//   cd contracts && npm install && node --experimental-strip-types scripts/poison.ts
//
// Env (values live in the git-ignored .env / the cloud environment, never printed here):
//   PRIVATE_KEY        burner testnet wallet = the demo "victim" (needs a little Base Sepolia ETH)
//   BASE_SEPOLIA_RPC   default https://sepolia.base.org
//   LASNA_RPC          default https://lasna-rpc.rnk.dev
//   FRIEND             optional 0x address to use as the friend (default: a fresh random address, no key kept)
//   LOOP_OUT           optional path: write the run summary as JSON (public data only)
//   DRY_RUN=1          run the guards and build the addresses, send nothing
//   RESUME_POISON_TX   resume after the poison tx was already sent (needs FRIEND and LOOKALIKE too): collects the
//                      reactive/callback hashes and runs step 4 without sending a second poison
//
// Flow (each tx is sent exactly once, never auto-retried; any failure or timeout stops the run):
//   0. guards: enough lREACT in the reactive contract and ETH on Base for the demo
//   1. mint TestUSD to the victim FIRST and approve SafeSend (BEFORE any contact exists, so the victim is not
//      watched yet and these Transfers cost no reactive tx)
//   2. addContact(friend)                    -> ContactAdded -> reactive tx on Lasna (mirror + Transfer subscriptions)
//   3. PoisonToken.poison(lookalike->victim) -> forged Transfer -> reactive tx -> callback -> registry.flagAddress
//   4. prove it: SafeSend.send to the lookalike reverts (eth_call only), SafeSend.send of 1 tUSD to the friend works
//
// DEMO ONLY: PoisonToken is a labelled mock. It emits a Transfer with a forged `from`, exactly how fake-token
// address poisoning looks on a real chain. No vanity mining is needed because `from` is forged.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  formatEther,
  formatUnits,
  getAddress,
  http,
  keccak256,
  parseAbiItem,
  toHex,
} from "viem";
import type { Address, Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";

// ---------------------------------------------------------------- config

const here = dirname(fileURLToPath(import.meta.url));
const shared = join(here, "..", "..", "shared");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const addrs = readJson(join(shared, "addresses.json"));
const abi = (name: string) => readJson(join(shared, "abi", `${name}.json`));

const REGISTRY = addrs.ContactRegistry as Address;
const SAFESEND = addrs.SafeSend as Address;
const REACTIVE = addrs.PoisonGuardReactive as Address;
const TUSD = addrs.TestUSD as Address;
const POISON = addrs.PoisonToken as Address;
const PROXY = addrs.chains["base-sepolia"].callbackProxy as Address;
const SYSTEM = "0x8888888888888888888888888888888888888888" as Address;

const lasna = defineChain({
  id: 5318007,
  name: "Reactive Lasna",
  nativeCurrency: { name: "lREACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: [process.env.LASNA_RPC ?? "https://lasna-rpc.rnk.dev"] } },
});

const pk = process.env.PRIVATE_KEY as Hex | undefined;
if (!pk) throw new Error("PRIVATE_KEY is not set");
const account = privateKeyToAccount(pk.startsWith("0x") ? pk : (`0x${pk}` as Hex));
const victim = account.address;

const base = createPublicClient({
  chain: baseSepolia,
  transport: http(process.env.BASE_SEPOLIA_RPC ?? "https://sepolia.base.org"),
});
const lasnaClient = createPublicClient({ chain: lasna, transport: http() });
const wallet = createWalletClient({
  account,
  chain: baseSepolia,
  transport: http(process.env.BASE_SEPOLIA_RPC ?? "https://sepolia.base.org"),
});

const registryAbi = abi("ContactRegistry");
const safeSendAbi = abi("SafeSend");
const reactiveAbi = abi("PoisonGuardReactive");
const tusdAbi = abi("TestUSD");
const poisonAbi = abi("PoisonToken");
const debtAbi = [parseAbiItem("function debt(address) view returns (uint256)")];

const MIN_REACTIVE_LREACT = 40_000_000_000_000_000n; // 0.04: add contact + poison react + final send react
const MIN_BASE_ETH = 50_000_000_000_000n; // 0.00005
const WAIT_MS = 120_000;
const POLL_MS = 400;

const explorer = {
  base: (h: string) => `https://sepolia.basescan.org/tx/${h}`,
  lasna: (h: string) => `https://lasna.reactscan.net/tx/${h}`,
};

// ---------------------------------------------------------------- helpers

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (m: string) => console.log(`[${new Date().toISOString().slice(11, 23)}] ${m}`);

/** Address that shares the first n and last n hex chars with `a` but has a different middle. */
function lookalikeOf(a: Address, n: number): Address {
  const h = a.slice(2).toLowerCase();
  const midLen = 40 - 2 * n;
  if (midLen < 1) throw new Error("N too large to build a lookalike");
  for (let i = 0; i < 16; i++) {
    const mid = keccak256(toHex(`${a}:${Date.now()}:${i}`)).slice(2, 2 + midLen);
    if (mid !== h.slice(n, n + midLen)) return getAddress(`0x${h.slice(0, n)}${mid}${h.slice(40 - n)}`);
  }
  throw new Error("could not build a distinct lookalike");
}

async function until<T>(what: string, fn: () => Promise<T | undefined | false>, ms = WAIT_MS): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const v = await fn();
    if (v) return v;
    await sleep(POLL_MS);
  }
  throw new Error(`timeout after ${ms / 1000}s waiting for: ${what}`);
}

async function send(label: string, p: Promise<Hex>) {
  const hash = await p; // sent exactly once, never retried
  log(`${label}: sent ${hash}`);
  const receipt = await base.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${label} reverted: ${hash}`);
  const block = await base.getBlock({ blockNumber: receipt.blockNumber });
  return { hash, blockNumber: receipt.blockNumber, timestamp: Number(block.timestamp), gasUsed: receipt.gasUsed };
}

async function lasnaLogs(event: string, args: Record<string, Address>, fromBlock: bigint) {
  const head = await lasnaClient.getBlockNumber();
  const from = head - fromBlock > 150n ? head - 150n : fromBlock; // RPCs cap the getLogs range
  return lasnaClient.getLogs({ address: REACTIVE, event: parseAbiItem(event), args, fromBlock: from, toBlock: head });
}

async function diagnostics() {
  try {
    const [rBal, rDebt, regDebt, regBal] = await Promise.all([
      lasnaClient.getBalance({ address: REACTIVE }),
      lasnaClient.readContract({ address: SYSTEM, abi: debtAbi, functionName: "debt", args: [REACTIVE] }),
      base.readContract({ address: PROXY, abi: debtAbi, functionName: "debt", args: [REGISTRY] }),
      base.getBalance({ address: REGISTRY }),
    ]);
    log(
      `DIAGNOSTICS reactive balance=${formatEther(rBal)} lREACT, reactive debt=${rDebt}, registry debt=${regDebt}, registry balance=${formatEther(regBal)} ETH`,
    );
  } catch (e) {
    log(`diagnostics failed: ${(e as Error).message}`);
  }
}

// ---------------------------------------------------------------- run

async function main() {
  const summary: Record<string, unknown> = { victim, registry: REGISTRY, safeSend: SAFESEND, reactive: REACTIVE };

  // 0. guards
  const [reactiveBal0, ethBal0, n] = await Promise.all([
    lasnaClient.getBalance({ address: REACTIVE }),
    base.getBalance({ address: victim }),
    lasnaClient.readContract({ address: REACTIVE, abi: reactiveAbi, functionName: "matchN" }) as Promise<number>,
  ]);
  log(`victim ${victim}`);
  log(`reactive lREACT ${formatEther(reactiveBal0)} | victim Base ETH ${formatEther(ethBal0)} | matchN ${n}`);
  if (reactiveBal0 < MIN_REACTIVE_LREACT) throw new Error("reactive contract has too little lREACT; top it up first");
  if (ethBal0 < MIN_BASE_ETH) throw new Error("victim has too little Base Sepolia ETH");
  const watched0 = (await lasnaClient.readContract({
    address: REACTIVE,
    abi: reactiveAbi,
    functionName: "watched",
    args: [victim],
  })) as boolean;
  if (watched0) log("note: victim is already watched (has contacts); extra transfers will cost reacts");

  const friend = process.env.FRIEND ? getAddress(process.env.FRIEND) : privateKeyToAccount(generatePrivateKey()).address;
  const resume = process.env.RESUME_POISON_TX as Hex | undefined;
  if (resume && !(process.env.FRIEND && process.env.LOOKALIKE)) throw new Error("RESUME_POISON_TX needs FRIEND and LOOKALIKE");
  const lookalike = process.env.LOOKALIKE ? getAddress(process.env.LOOKALIKE) : lookalikeOf(friend, n);
  log(`friend    ${friend}`);
  log(`lookalike ${lookalike}  (same first/last ${n} hex chars)`);
  Object.assign(summary, { friend, lookalike, matchN: n });
  const same = (x: Address, y: Address) => x.slice(2, 2 + n).toLowerCase() === y.slice(2, 2 + n).toLowerCase() && x.slice(42 - n).toLowerCase() === y.slice(42 - n).toLowerCase();
  if (!same(friend, lookalike) || friend.toLowerCase() === lookalike.toLowerCase()) throw new Error("lookalike construction is wrong");
  if (process.env.DRY_RUN) {
    log("DRY_RUN set: guards passed, addresses built, nothing sent");
    return;
  }

  if (!resume) {
  // 1. mint + approve BEFORE the first contact (victim not watched yet => free of reacts)
  const AMOUNT = 5_000_000n; // 5 tUSD (6 decimals)
  const bal = (await base.readContract({ address: TUSD, abi: tusdAbi, functionName: "balanceOf", args: [victim] })) as bigint;
  if (bal < 2_000_000n) {
    const t = await send("mint TestUSD", wallet.writeContract({ address: TUSD, abi: tusdAbi, functionName: "mint", args: [victim, AMOUNT] }));
    summary.mint = t.hash;
  }
  const allowance = (await base.readContract({ address: TUSD, abi: tusdAbi, functionName: "allowance", args: [victim, SAFESEND] })) as bigint;
  if (allowance < 1_000_000n) {
    const t = await send("approve SafeSend", wallet.writeContract({ address: TUSD, abi: tusdAbi, functionName: "approve", args: [SAFESEND, AMOUNT] }));
    summary.approve = t.hash;
  }

  // 2. add the friend; wait for the ContactAdded reactive tx on Lasna
  const lasnaStart = await lasnaClient.getBlockNumber();
  const add = await send(
    "addContact(friend)",
    wallet.writeContract({
      address: REGISTRY,
      abi: registryAbi,
      functionName: "addContact",
      args: [friend, "Friend", "https://api.dicebear.com/9.x/avataaars/svg?seed=Friend"],
    }),
  );
  const addWall = Date.now();
  const mirrored = await until("reactive contract to mirror the new contact (ContactMirrored)", async () => {
    const logs = await lasnaLogs("event ContactMirrored(address indexed owner, address indexed contact)", { owner: victim, contact: friend }, lasnaStart);
    return logs[0];
  }).catch(async (e) => {
    await diagnostics();
    throw e;
  });
  const mirrorBlock = await lasnaClient.getBlock({ blockNumber: mirrored.blockNumber! });
  const watched = (await lasnaClient.readContract({ address: REACTIVE, abi: reactiveAbi, functionName: "watched", args: [victim] })) as boolean;
  if (!watched) throw new Error("reactive contract mirrored the contact but is not watching transfers");
  Object.assign(summary, {
    addContact: { tx: add.hash, timestamp: add.timestamp },
    contactAddedReact: { tx: mirrored.transactionHash, timestamp: Number(mirrorBlock.timestamp), secondsAfterAdd: Number(mirrorBlock.timestamp) - add.timestamp, wallSeconds: (Date.now() - addWall) / 1000 },
  });
  log(`reactive tx for ContactAdded: ${mirrored.transactionHash} (${Number(mirrorBlock.timestamp) - add.timestamp}s vs addContact block time; chain clocks differ by ~1s); victim is now watched`);
  }

  // 3. the scam: forged Transfer(lookalike -> victim)
  let lasnaBeforePoison = await lasnaClient.getBlockNumber();
  let baseBeforePoison = await base.getBlockNumber();
  const POISON_AMOUNT = 1n; // a single base unit of the fake token
  let tSend: number | undefined;
  let tMined: number | undefined;
  let poison: { hash: Hex; blockNumber: bigint; timestamp: number };
  if (resume) {
    const r = await base.getTransactionReceipt({ hash: resume });
    if (r.status !== "success") throw new Error("resumed poison tx did not succeed");
    const blk = await base.getBlock({ blockNumber: r.blockNumber });
    poison = { hash: resume, blockNumber: r.blockNumber, timestamp: Number(blk.timestamp) };
    baseBeforePoison = r.blockNumber - 1n;
    lasnaBeforePoison = 0n; // lasnaLogs caps the window to the last 150 blocks
    log(`resuming from poison tx ${resume}`);
  } else {
    tSend = Date.now();
    poison = await send(
      "poison(lookalike -> victim)",
      wallet.writeContract({ address: POISON, abi: poisonAbi, functionName: "poison", args: [lookalike, victim, POISON_AMOUNT] }),
    );
    tMined = Date.now();
  }

  const flagged = await until("registry to flag the lookalike", async () => {
    const f = (await base.readContract({ address: REGISTRY, abi: registryAbi, functionName: "isFlagged", args: [victim, lookalike] })) as boolean;
    return f ? Date.now() : undefined;
  }).catch(async (e) => {
    await diagnostics();
    throw e;
  });

  // callback tx: AddressFlagged log on Base (chunked: the RPC caps getLogs at 200 blocks)
  // The eth_call node can be ahead of the eth_getLogs node, so poll for the log instead of assuming it is there.
  const flagLog = await until("AddressFlagged log to be indexed", async () => {
    const head = await base.getBlockNumber();
    for (let from = baseBeforePoison; from <= head; from += 190n) {
      const to = from + 189n > head ? head : from + 189n;
      const logs = await base.getLogs({
        address: REGISTRY,
        event: parseAbiItem("event AddressFlagged(address indexed owner, address indexed addr, uint8 reason, uint256 flaggedAt)"),
        args: { owner: victim, addr: lookalike },
        fromBlock: from,
        toBlock: to,
      });
      if (logs[0]) return logs[0];
    }
    return undefined;
  });
  const cbBlock = await base.getBlock({ blockNumber: flagLog.blockNumber! });
  const callbackTs = Number(cbBlock.timestamp);

  // reactive tx for the poison transfer: FlagRequested on Lasna
  const react = await until("FlagRequested log on Lasna", async () => {
    const logs = await lasnaLogs("event FlagRequested(address indexed owner, address indexed suspect, uint8 reason)", { owner: victim, suspect: lookalike }, lasnaBeforePoison);
    return logs[0];
  });
  const reactBlock = await lasnaClient.getBlock({ blockNumber: react.blockNumber! });

  const reason = (await base.readContract({ address: REGISTRY, abi: registryAbi, functionName: "flagReason", args: [victim, lookalike] })) as number;
  const chainSeconds = callbackTs - poison.timestamp;
  const wallSeconds = tSend ? (flagged - tSend) / 1000 : null;
  const wallSinceMined = tMined ? (flagged - tMined) / 1000 : null;
  Object.assign(summary, {
    poison: { tx: poison.hash, blockNumber: Number(poison.blockNumber), timestamp: poison.timestamp },
    poisonReact: { tx: react.transactionHash, timestamp: Number(reactBlock.timestamp), secondsAfterPoison: Number(reactBlock.timestamp) - poison.timestamp },
    flagCallback: { tx: flagLog.transactionHash, blockNumber: Number(flagLog.blockNumber), timestamp: callbackTs, reason },
    latency: { onChainSeconds: chainSeconds, wallSecondsFromSend: wallSeconds, wallSecondsFromMined: wallSinceMined },
  });
  log(`reactive tx for poison: ${react.transactionHash} (+${Number(reactBlock.timestamp) - poison.timestamp}s after poison)`);
  log(`flagAddress callback:   ${flagLog.transactionHash} reason=${reason} (LOOKALIKE=1)`);
  log(`LATENCY poison -> callback: ${chainSeconds}s on-chain timestamps (poison block ${poison.blockNumber} -> callback block ${flagLog.blockNumber}) | wall clock: ${wallSeconds === null ? "n/a (resumed)" : `${wallSeconds.toFixed(1)}s from send, ${wallSinceMined?.toFixed(1)}s from mined`}`);

  // 4a. prove: send to the lookalike must revert (eth_call only, nothing broadcast)
  let blockedBy = "";
  try {
    await base.simulateContract({ account, address: SAFESEND, abi: safeSendAbi, functionName: "send", args: [TUSD, lookalike, 1_000_000n] });
    throw new Error("EXPECTED REVERT BUT SIMULATION SUCCEEDED: SafeSend would send to the lookalike!");
  } catch (e) {
    const err = e as { walk?: (fn?: (x: unknown) => boolean) => { data?: { errorName?: string } } | null; message: string };
    if (err.message.startsWith("EXPECTED REVERT")) throw e;
    const inner = err.walk?.((x) => (x as { data?: unknown }).data !== undefined) as { data?: { errorName?: string } } | null;
    blockedBy = inner?.data?.errorName ?? err.message.split("\n")[0];
  }
  log(`SafeSend.send(lookalike) simulation REVERTED with: ${blockedBy}`);
  summary.sendToLookalike = { simulatedOnly: true, reverted: true, error: blockedBy };

  // 4b. prove: send 1 tUSD to the real friend succeeds (broadcast)
  const friendBefore = (await base.readContract({ address: TUSD, abi: tusdAbi, functionName: "balanceOf", args: [friend] })) as bigint;
  const ok = await send("SafeSend.send(friend, 1 tUSD)", wallet.writeContract({ address: SAFESEND, abi: safeSendAbi, functionName: "send", args: [TUSD, friend, 1_000_000n] }));
  const friendAfter = (await base.readContract({ address: TUSD, abi: tusdAbi, functionName: "balanceOf", args: [friend] })) as bigint;
  if (friendAfter - friendBefore !== 1_000_000n) throw new Error("friend did not receive exactly 1 tUSD");
  summary.sendToFriend = { tx: ok.hash, friendBalance: formatUnits(friendAfter, 6) };
  log(`SafeSend.send(friend) succeeded: friend now holds ${formatUnits(friendAfter, 6)} tUSD`);

  // wrap up
  const [reactiveBalEnd, ethEnd] = await Promise.all([lasnaClient.getBalance({ address: REACTIVE }), base.getBalance({ address: victim })]);
  Object.assign(summary, {
    balances: { reactiveLREACTBefore: formatEther(reactiveBal0), reactiveLREACTAfter: formatEther(reactiveBalEnd), victimBaseEthBefore: formatEther(ethBal0), victimBaseEthAfter: formatEther(ethEnd) },
    links: {
      poison: explorer.base(poison.hash),
      poisonReact: explorer.lasna(react.transactionHash),
      flagCallback: explorer.base(flagLog.transactionHash),
    },
  });
  console.log("\n===== SUMMARY =====\n" + JSON.stringify(summary, null, 2));
  if (process.env.LOOP_OUT) writeFileSync(process.env.LOOP_OUT, JSON.stringify(summary, null, 2) + "\n");
}

main().catch((e) => {
  console.error(`\nFAILED: ${(e as Error).message}`);
  process.exit(1);
});
