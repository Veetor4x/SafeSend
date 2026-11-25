// Latest full on-chain loop (docs/loop-1.json), copied here because the deployed site only ships /frontend and /shared.
export const LOOP = {
  origin: "0x6591ae413cb98dabedab9454b03df0b32de8a458cc3344f2affb69eae989e5f8", // Base Sepolia: forged Transfer
  reactive: "0x7f4ac0f99786e30efd52f26616589f2f3fc0f2e3f9304bf6fafac96857c91a20", // Lasna: react()
  callback: "0xdd855a8f9e770362c66c3723066818c53400739b0bcf0245d024cdf620e76bae", // Base Sepolia: flagAddress
  seconds: 1,
};
export const TESTS = { count: 139, linesCovered: "99%", note: "Foundry: 139 tests passing, 99% line coverage on the contracts" };
// Piggy Jar demo: Taiyo paid 5 TestUSD, the jar saved 0.5 (10%).
export const JAR_LOOP = {
  payment: "0x23fdaedcf20de6320d150c3b445a11fbebb5b343f3357121a88159ca0442c5c9", // Base: Taiyo pays
  reactive: "0xf658d54bd9040bfeb6e6d090ee3a333e23f6432ebb1e4326ab22269b9561adef", // Lasna: react()
  saved: "0x98d69bd81485eef9e4e390a9129cf716e4ab8d0a7835e9fdc64ea40752229f28", // Base: autoSave callback
};
export const LASNA_RPC = "https://lasna-rpc.rnk.dev";
