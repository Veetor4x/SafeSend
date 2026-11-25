// Exports ABIs (from forge's ./out) to ../shared/abi/*.json and writes ../shared/addresses.json.
//
//   cd contracts && forge build
//   REGISTRY_ADDR=0x.. SAFESEND_ADDR=0x.. REACTIVE_ADDR=0x.. TEST_USD_ADDR=0x.. POISON_TOKEN_ADDR=0x.. \
//     node --experimental-strip-types scripts/export-abis.ts
//
// Addresses are read from the environment (public addresses only, no secrets). ABI files are plain JSON arrays.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "out");
const shared = join(here, "..", "..", "shared");

const contracts = ["ContactRegistry", "SafeSend", "PoisonGuardReactive", "TestUSD", "PoisonToken", "ContactProfilesV2"];

mkdirSync(join(shared, "abi"), { recursive: true });
for (const name of contracts) {
  const artifact = JSON.parse(readFileSync(join(out, `${name}.sol`, `${name}.json`), "utf8"));
  writeFileSync(join(shared, "abi", `${name}.json`), JSON.stringify(artifact.abi, null, 2) + "\n");
  console.log(`abi  ${name}.json (${artifact.abi.length} entries)`);
}

const need = (k: string): string => {
  const v = process.env[k];
  if (!v || !/^0x[0-9a-fA-F]{40}$/.test(v)) throw new Error(`${k} must be set to a 0x address`);
  return v;
};

// Keep the original flat keys (network, ContactRegistry, SafeSend, PoisonGuardReactive) so existing readers
// keep working; everything else is additive.
const addresses = {
  network: "base-sepolia",
  ContactRegistry: need("REGISTRY_ADDR"),
  SafeSend: need("SAFESEND_ADDR"),
  PoisonGuardReactive: need("REACTIVE_ADDR"), // lives on Reactive Lasna, see `chains`
  TestUSD: need("TEST_USD_ADDR"),
  PoisonToken: need("POISON_TOKEN_ADDR"),
  ContactProfiles: need("PROFILES_ADDR"),
  chains: {
    "base-sepolia": {
      chainId: 84532,
      contracts: ["ContactRegistry", "SafeSend", "TestUSD", "PoisonToken", "ContactProfilesV2"],
      callbackProxy: "0x476F44b11F5C942c58f4c8E3d0300E5710743585",
      explorer: "https://sepolia.basescan.org",
    },
    lasna: {
      chainId: 5318007,
      contracts: ["PoisonGuardReactive"],
      explorer: "https://lasna.reactscan.net",
    },
  },
};
writeFileSync(join(shared, "addresses.json"), JSON.stringify(addresses, null, 2) + "\n");
console.log("wrote shared/addresses.json");
