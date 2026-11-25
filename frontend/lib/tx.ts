import { getAccount, getPublicClient, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { ContractFunctionRevertedError, type Abi, type Address } from "viem";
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
  // Estimate gas ourselves (Base RPC) so (a) a real revert shows its reason instead of a vague wallet error and
  // (b) the wallet doesn't have to estimate through its own RPC, which is what mobile wallets sometimes fail at.
  let gas: bigint | undefined;
  const account = getAccount(wagmiConfig).address;
  const pc = getPublicClient(wagmiConfig, { chainId: CHAIN.id });
  if (pc && account) {
    try {
      const est = await pc.estimateContractGas({ ...p, account } as never);
      // Advanced switch (footer): send the bare minimal request and let the wallet fill gas itself.
      let walletGas = false;
      try {
        walletGas = localStorage.getItem("safesend:walletGas") === "1";
      } catch {
        /* ignore */
      }
      gas = walletGas ? undefined : (est * 125n) / 100n;
    } catch (e) {
      if ((e as { walk?: (f: (x: unknown) => boolean) => unknown }).walk?.((x) => x instanceof ContractFunctionRevertedError)) throw e;
      // transient RPC problem: let the wallet estimate instead
    }
  }
  const hash = await writeContract(wagmiConfig, { ...p, chainId: CHAIN.id, ...(gas ? { gas } : {}) } as never);
  onHash?.(hash);
  const r = await waitForTransactionReceipt(wagmiConfig, { hash });
  if (r.status !== "success") throw new Error("Transaction reverted on-chain.");
  return hash;
}
