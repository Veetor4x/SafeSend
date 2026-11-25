import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";
import { BASESCAN, MATCH_N } from "./contracts";

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const txUrl = (h: string) => `${BASESCAN}/tx/${h}`;
export const addrUrl = (a: string) => `${BASESCAN}/address/${a}`;

export function isLookalike(a: string, b: string, n = MATCH_N): boolean {
  const x = a.toLowerCase().slice(2);
  const y = b.toLowerCase().slice(2);
  if (x === y) return false;
  return x.slice(0, n) === y.slice(0, n) && x.slice(-n) === y.slice(-n);
}

export function timeAgo(unixSeconds: number): string {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

const FRIENDLY: Record<string, string> = {
  NotVerifiedContact: "That address isn't one of your verified contacts. Add them as a contact first.",
  RecipientFlagged: "Blocked: this address was flagged as a scam lookalike.",
  ZeroAmount: "Enter an amount greater than zero.",
  NativeTransferFailed: "The ETH transfer failed.",
  DuplicateContact: "That address is already in your contacts.",
  SelfContact: "You can't add your own address.",
  TooManyContacts: "You've reached the 20 contact limit.",
  ZeroAddress: "That address isn't valid.",
  ContactIsFlagged: "That address is flagged as a scam.",
  NotFlagged: "That address isn't flagged.",
};

export function errMessage(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "You cancelled the request.";
    const rev = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (rev instanceof ContractFunctionRevertedError) {
      const name = rev.data?.errorName ?? "";
      if (FRIENDLY[name]) return FRIENDLY[name];
      if (name) return `Transaction would fail: ${name}`;
    }
    // Not a contract revert: a wallet / RPC failure. Don't reuse viem's "function reverted" wording; show the real cause.
    const root = e.walk() as { message?: string; details?: string; code?: number };
    const detail = (root.details || root.message || "").split("\n")[0].trim().replace(/\.+$/, "");
    const code = typeof root.code === "number" ? root.code : undefined;
    const tag = code !== undefined ? ` (code ${code})` : "";
    if (code === -32080 || /http client error/i.test(detail))
      return `Your wallet's RPC endpoint rejected the request${tag}: ${detail || "HTTP client error"}. This is usually rate limiting or an API-key rule on that endpoint, not SafeSend. Nothing was sent. On a phone, open SafeSend in the Rabby Wallet in-app browser (rabby.io), which worked in our testing. Or switch your wallet to another network connection (RPC) and retry.`;
    return `Wallet or RPC error${tag}: ${detail || e.shortMessage}. Nothing was sent. Retry in a moment, or switch your wallet's network connection (RPC).`;
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}
