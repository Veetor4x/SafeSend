// Latest full on-chain loop (docs/loop-1.json), copied here because the deployed site only ships /frontend and /shared.
export const LOOP = {
  origin: "0x6591ae413cb98dabedab9454b03df0b32de8a458cc3344f2affb69eae989e5f8", // Base Sepolia: forged Transfer
  reactive: "0x7f4ac0f99786e30efd52f26616589f2f3fc0f2e3f9304bf6fafac96857c91a20", // Lasna: react()
  callback: "0xdd855a8f9e770362c66c3723066818c53400739b0bcf0245d024cdf620e76bae", // Base Sepolia: flagAddress
  seconds: 1,
};
export const TESTS = { count: 92, linesCovered: "99%", note: "Foundry: 92 tests passing, 99% line coverage on the contracts" };
export const LASNA_RPC = "https://lasna-rpc.rnk.dev";
