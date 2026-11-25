// Copies every ContactProfiles (v1) profile of the deployer into ContactProfilesV2 and sets display names.
//   PRIVATE_KEY=.. BASE_SEPOLIA_RPC=.. V2=0x.. node --experimental-strip-types scripts/migrate-profiles.ts
// Names to set come from NAMES below (address -> name/tag). Nothing is printed except addresses and tx hashes.
import { createPublicClient, createWalletClient, http, parseAbi, getAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";

const V1 = "0x1497e32b78e183D0343150EFf36e1785a0eAEFb6";
const REGISTRY = "0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc";
const V2 = getAddress(process.env.V2 as string);
const rpc = process.env.BASE_SEPOLIA_RPC;
const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);

const reg = parseAbi(["function getContacts(address) view returns ((address addr,string label,string avatarURI,bool verified)[])"]);
const v1 = parseAbi(["function getProfiles(address,address[]) view returns ((string avatar,string tag,uint64 updatedAt)[])"]);
const v2 = parseAbi(["function setProfile(address,string,string,string)"]);

// display-name overrides (by registry label)
const OVERRIDE: Record<string, { name: string; tag?: string }> = { Emma: { name: "Dad", tag: "Family" } };

const pub = createPublicClient({ chain: baseSepolia, transport: http(rpc) });
const wallet = createWalletClient({ account, chain: baseSepolia, transport: http(rpc) });

const contacts = await pub.readContract({ address: REGISTRY, abi: reg, functionName: "getContacts", args: [account.address] });
const old = await pub.readContract({ address: V1, abi: v1, functionName: "getProfiles", args: [account.address, contacts.map((c) => c.addr)] });

for (let i = 0; i < contacts.length; i++) {
  const c = contacts[i];
  const p = old[i];
  const o = OVERRIDE[c.label];
  if (!(p.updatedAt > 0n) && !o) continue; // nothing to carry over
  const name = o?.name ?? "";
  const tag = o?.tag ?? p.tag;
  const hash = await wallet.writeContract({ address: V2, abi: v2, functionName: "setProfile", args: [c.addr, name, p.avatar, tag] });
  const r = await pub.waitForTransactionReceipt({ hash });
  console.log(`${c.label.padEnd(8)} -> name="${name}" tag="${tag}" avatarBytes=${p.avatar.length} ${r.status} ${hash}`);
}
