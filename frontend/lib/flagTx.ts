import { parseAbiItem, type Address, type PublicClient } from "viem";
import { REGISTRY } from "./contracts";

const EVENT = parseAbiItem(
  "event AddressFlagged(address indexed owner, address indexed addr, uint8 reason, uint256 flaggedAt)",
);

/**
 * Smallest block number whose timestamp is >= ts. The public RPC prunes old history, so instead of searching from
 * block 0 we gallop backwards from head (doubling steps) until we pass ts, then binary-search that bracket.
 */
async function blockAtOrAfter(client: PublicClient, ts: bigint): Promise<bigint> {
  const stamp = async (n: bigint) => (await client.getBlock({ blockNumber: n, includeTransactions: false })).timestamp;
  let hi = await client.getBlockNumber();
  if ((await stamp(hi)) < ts) return hi;
  let step = 1000n;
  let lo = hi > step ? hi - step : 0n;
  while (lo > 0n && (await stamp(lo)) >= ts) {
    hi = lo;
    step *= 2n;
    lo = hi > step ? hi - step : 0n;
  }
  // invariant: stamp(lo) < ts <= stamp(hi) (or lo == 0)
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    if ((await stamp(mid)) < ts) lo = mid + 1n;
    else hi = mid;
  }
  return lo;
}

/**
 * Finds the AddressFlagged tx for (owner, addr). The registry stores block.timestamp as `flaggedAt`,
 * so we binary-search the block by timestamp, then query a tiny window (the public RPC caps getLogs at 200 blocks).
 * Several 200 ms blocks can share one timestamp, hence the small forward window.
 */
export async function findFlagTx(
  client: PublicClient,
  owner: Address,
  addr: Address,
  flaggedAt: bigint,
): Promise<`0x${string}` | undefined> {
  const start = await blockAtOrAfter(client, flaggedAt);
  const from = start > 5n ? start - 5n : 0n;
  const logs = await client.getLogs({
    address: REGISTRY,
    event: EVENT,
    args: { owner, addr },
    fromBlock: from,
    toBlock: from + 60n,
  });
  const hit = logs.filter((l) => l.args.flaggedAt === flaggedAt).pop() ?? logs.pop();
  return hit?.transactionHash ?? undefined;
}
