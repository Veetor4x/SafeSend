import type { Abi, Address } from "viem";
import addressesJson from "../../shared/addresses.json";
import registryAbi from "../../shared/abi/ContactRegistry.json";
import safeSendAbi from "../../shared/abi/SafeSend.json";
import testUsdAbi from "../../shared/abi/TestUSD.json";
import profilesAbi from "../../shared/abi/ContactProfiles.json";
import jarAbi from "../../shared/abi/SaveJar.json";

export const addresses = addressesJson as typeof addressesJson;

export const REGISTRY = addresses.ContactRegistry as Address;
export const SAFESEND = addresses.SafeSend as Address;
export const TESTUSD = addresses.TestUSD as Address;
export const REACTIVE = addresses.PoisonGuardReactive as Address;
export const PROFILES = addresses.ContactProfiles as Address;
export const JAR = addresses.SaveJar as Address;
export const PIGGY = addresses.PiggyJarReactive as Address;

export const registryAbiT = registryAbi as Abi;
export const safeSendAbiT = safeSendAbi as Abi;
export const testUsdAbiT = testUsdAbi as Abi;
export const profilesAbiT = profilesAbi as Abi;
export const jarAbiT = jarAbi as Abi;

export const BASESCAN = addresses.chains["base-sepolia"].explorer;
export const REACTSCAN = addresses.chains.lasna.explorer;

export const TUSD_DECIMALS = 6;
/** Lookalike rule: same first N + last N hex chars (matches the Reactive contract's default). */
export const MATCH_N = 4;

export const REASONS = { 1: "LOOKALIKE", 2: "DUST" } as const;
export type ReasonName = (typeof REASONS)[keyof typeof REASONS];

export type Contact = { address: Address; label: string; avatarURI: string; verified: boolean };
export type Flag = { address: Address; reason: ReasonName; txHash: `0x${string}`; flaggedAt: number };

export type Profile = { name: string; avatar: string; tag: string; updatedAt: number };
export const SITE = "https://getsafesend.vercel.app";
export const TAGS = ["Teammate", "Friend", "Employer", "Family", "Crush", "Big bro"] as const;
export const GITHUB = "https://github.com/Veetor4x/SafeSend";
