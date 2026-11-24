import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import type { Abi, Address } from "viem";
import { CHAIN, wagmiConfig } from "./config";

/** Sends a tx via the connected wallet and waits for it to be mined. Returns the hash (also via onHash as soon as known). */
export async function sendTx(
  p: {
    address: Address;
    abi: Abi;
    functionName: string;
    args?: readonly unknown[];
    value?: bigint;
  },
  onHash?: (h: `0x${string}`) => void,
): Promise<`0x${string}`> {
  const hash = await writeContract(wagmiConfig, { ...p, chainId: CHAIN.id } as never);
  onHash?.(hash);
  const r = await waitForTransactionReceipt(wagmiConfig, { hash });
  if (r.status !== "success") throw new Error("Transaction reverted on-chain.");
  return hash;
}
