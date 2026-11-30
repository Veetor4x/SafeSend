# SafeSend

**Send crypto by tapping a friend's photo. Scam lookalike addresses get blocked automatically.**

Built for the **Reactive Omni Buildathon** (track: "Set It and Forget It"). Testnet only: Base Sepolia (origin and destination) and Reactive Lasna (the reactive contract).

- **Demo video (under 3 min):** https://youtu.be/Cvh6i7SFiok
- **Live app:** https://getsafesend.vercel.app (the older https://safesend-veetor4x.vercel.app still works; open it in the **Rabby Wallet** in-app browser on a phone, or a desktop wallet extension)
- Status: working end to end on testnet. Open source.

## The problem: address poisoning

Wallet addresses are long and unreadable, so people check only the first and last few characters. In an *address poisoning* attack the scammer creates an address that matches a victim's real contact at both ends, then sends the victim a tiny (often fake-token) transfer so the lookalike shows up in their history. Later the victim copies "their friend's" address from the history and sends the money to the scammer. The transfer is irreversible.

## The solution

SafeSend is an anti-scam address book with two layers:

1. **You can only send to contacts you added yourself.** `SafeSend.send` reverts unless the recipient is a verified contact of the sender (on-chain, not just in the UI).
2. **A Reactive contract watches for lookalikes and flags them automatically.** When a token transfer into or out of your wallet involves an address that looks like one of your contacts, the lookalike is flagged on-chain and `SafeSend` refuses to send to it. No bot, no server and no manual step ("set it and forget it").

## How it works

```
  Base Sepolia (origin)                Reactive Lasna                 Base Sepolia (destination)
 ------------------------          ----------------------          ---------------------------------
  user: addContact(friend)  ----->  PoisonGuardReactive
  ContactAdded event                 mirrors the contact list,
                                     subscribes to the owner's
                                     Transfer events

  scammer token emits       ----->  react(): the other party
  Transfer(lookalike -> you)         matches a contact's first 4
  (any ERC-20 contract)              and last 4 hex chars?
                                            |
                                            |  requestCallbackV_1_0(...)
                                            v
                                                              --->  ContactRegistry.flagAddress(
                                                                      owner, lookalike, LOOKALIKE)
                                                                    emits AddressFlagged
                                                                            |
  user: SafeSend.send(lookalike) <---- reverts with RecipientFlagged -------+
  user: SafeSend.send(friend)    <---- succeeds
```

1. **Origin event (Base Sepolia).** `ContactRegistry` emits `ContactAdded`; any ERC-20 `Transfer` touching a watched wallet is an origin event too.
2. **Reactive contract (Lasna).** `PoisonGuardReactive` mirrors each owner's contacts. On an owner's first contact it subscribes to `Transfer` events where the owner is the sender or the recipient. For each transfer it takes the other party and checks the lookalike rule (same first N and last N hex characters as any contact, N = 4 by default).
3. **Callback (Base Sepolia).** The Reactive network calls `ContactRegistry.flagAddress` through the callback proxy. Only the callback proxy, and only on behalf of the registered reactive contract, can flag. The registry then blocks sends to that address for that owner.

## Features

- Four colour themes (Lilac, Mint Soda, Peach Fizz, Ocean Pop), each light and dark, all text at 4.5:1 contrast or better, chosen on a first-open "Pick your vibe" screen and changeable from the wallet chip. Step-by-step send flow (who, amount keypad, review, send, confetti), plus a 28-second animated "Watch how it works" story in Under the hood.
- "Sticker Pop" mobile-first UI: polaroid favourites with photo + tag (saved on-chain in `ContactProfiles`), Send / Receive (QR) sheets, real activity list, scam alert card, and an "Under the hood" tab with the full loop and every contract link.
- Photo address book on-chain: `ContactRegistry` (max 20 contacts per owner, label and avatar URL, owner-verified).
- `SafeSend.send` (ERC-20) and `sendNative` (ETH): only to verified, unflagged contacts. Custom errors, `ReentrancyGuard`, `SafeERC20`.
- `PoisonGuardReactive`: LOOKALIKE detection on ERC-20 Transfers into **and** out of watched wallets; owner-configurable N; optional DUST rule (incoming amount at or below a threshold from a non-contact; **off by default**, unit tested, not exercised on testnet).
- Web app (mobile first, dark): balances, contacts grid with photos and Verified badge, add-contact form with a lookalike warning, send sheet (approve then send, or ETH), "Paste an address" check with a BLOCKED card linking to the real flag transaction, blocked-addresses list with Unflag, live polling of `AddressFlagged` with a red "Scam address blocked" toast, footer with all contract links.
- A one-time "Get test USD" button (hidden once the wallet has a balance) so the demo can't spam paid reacts.

## Tech stack

- **Contracts:** Solidity 0.8.30, Foundry, OpenZeppelin, `reactive-lib-omni` (Reactive Omni, no RVM).
- **Frontend:** Next.js (App Router), TypeScript, wagmi v2, viem, Tailwind, injected-wallet connector only (no WalletConnect).
- **Hosting:** Vercel (free tier).

## Deployed addresses (testnets)

| Contract | Chain | Address |
|---|---|---|
| ContactRegistry | Base Sepolia (84532) | [`0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc`](https://sepolia.basescan.org/address/0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc) |
| SafeSend | Base Sepolia | [`0x4515f485E84657fB10A9F5ddeBE63DcFa9AdDf1E`](https://sepolia.basescan.org/address/0x4515f485E84657fB10A9F5ddeBE63DcFa9AdDf1E) |
| TestUSD (mock) | Base Sepolia | [`0x65E8044a1cf1735930A55f99dAB10ccF75df9f28`](https://sepolia.basescan.org/address/0x65E8044a1cf1735930A55f99dAB10ccF75df9f28) |
| PoisonToken (mock) | Base Sepolia | [`0xf408331A5f1c4D57565b2f262cfC546bF0EE6877`](https://sepolia.basescan.org/address/0xf408331A5f1c4D57565b2f262cfC546bF0EE6877) |
| ContactProfilesV2 (photo book with names) | Base Sepolia | [`0xf5EA4dA7D438A7804e6e9C31213B27383cd6aDEe`](https://sepolia.basescan.org/address/0xf5EA4dA7D438A7804e6e9C31213B27383cd6aDEe#code) |
| ContactProfiles v1 (replaced) | Base Sepolia | [`0x1497e32b78e183D0343150EFf36e1785a0eAEFb6`](https://sepolia.basescan.org/address/0x1497e32b78e183D0343150EFf36e1785a0eAEFb6#code) |
| SaveJar (Piggy Jar) | Base Sepolia | [`0xeD134f49805bb9d00AAf7Cb66f2f7D0187Ec43d7`](https://sepolia.basescan.org/address/0xeD134f49805bb9d00AAf7Cb66f2f7D0187Ec43d7#code) |
| PoisonGuardReactive | Reactive Lasna (5318007) | [`0xB627ed34419055DF5Eba71930a4250CcF40ba818`](https://lasna.reactscan.net/address/0xB627ed34419055DF5Eba71930a4250CcF40ba818) |
| PiggyJarReactive | Reactive Lasna | [`0x897B39c28C169A8Ee61c924856919b2501124ba2`](https://lasna.reactscan.net/address/0x897B39c28C169A8Ee61c924856919b2501124ba2) |
| PingOrigin (smoke test) | Base Sepolia | [`0xB627ed34419055DF5Eba71930a4250CcF40ba818`](https://sepolia.basescan.org/address/0xB627ed34419055DF5Eba71930a4250CcF40ba818) |
| PingReceiver (smoke test) | Base Sepolia | [`0x0a57F213FE8bD3e172BbEAEC1217B91513D3a0Ab`](https://sepolia.basescan.org/address/0x0a57F213FE8bD3e172BbEAEC1217B91513D3a0Ab) |
| PingReactive (smoke test) | Reactive Lasna | [`0x91d4303577665fA729dFFEeF438dCd0C5B387Ed7`](https://lasna.reactscan.net/address/0x91d4303577665fA729dFFEeF438dCd0C5B387Ed7) |

Base Sepolia callback proxy: `0x476F44b11F5C942c58f4c8E3d0300E5710743585`. Lasna system contract: `0x8888888888888888888888888888888888888888`. Deployer (burner testnet wallet): `0xd7a193Ae8a09b5BDc7E0888AFa51C20759bd9E68`. Addresses and ABIs are also in [`shared/`](shared/).

### Verified on Basescan

Source code is verified for these 7 Base Sepolia contracts:

- [ContactRegistry code](https://sepolia.basescan.org/address/0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc#code)
- [SafeSend code](https://sepolia.basescan.org/address/0x4515f485E84657fB10A9F5ddeBE63DcFa9AdDf1E#code)
- [TestUSD code](https://sepolia.basescan.org/address/0x65E8044a1cf1735930A55f99dAB10ccF75df9f28#code)
- [PoisonToken code](https://sepolia.basescan.org/address/0xf408331A5f1c4D57565b2f262cfC546bF0EE6877#code)
- [ContactProfiles v1 code](https://sepolia.basescan.org/address/0x1497e32b78e183D0343150EFf36e1785a0eAEFb6#code)
- [ContactProfilesV2 code](https://sepolia.basescan.org/address/0xf5EA4dA7D438A7804e6e9C31213B27383cd6aDEe#code)
- [SaveJar code](https://sepolia.basescan.org/address/0xeD134f49805bb9d00AAf7Cb66f2f7D0187Ec43d7#code)

## Proof: full loops on-chain

Each row is a real transaction. Complete logs, costs and latency notes are in [`docs/TXS.md`](docs/TXS.md).

**Smoke loop** (Ping -> reactive -> callback, callback about 2 s after the origin event)

| Step | Chain | Tx |
|---|---|---|
| `PingOrigin.ping()` emits `Ping` | Base Sepolia | [`0xb96bd3bf…4cce`](https://sepolia.basescan.org/tx/0xb96bd3bfba5532e8bbc353e4522342a4d25f12fdbf517a9dbe1137a480914cce) |
| `PingReactive.react()` | Lasna | [`0x0fcacd58…cb35`](https://lasna.reactscan.net/tx/0x0fcacd5841a9c553a07850d16bcbffa49e9fab32372c6da86c9b2f1bbd06cb35) |
| `PingReceiver.onPing()` callback | Base Sepolia | [`0xdfb34eab…009c`](https://sepolia.basescan.org/tx/0xdfb34eab279cd77dba9b85a2b32b8b5d1d85d7252da30545ccee4ff030c5009c) |

**Loop #1** (`contracts/scripts/poison.ts`): origin -> reactive -> callback

| Step | Chain | Tx |
|---|---|---|
| Poison: forged `Transfer(lookalike -> victim)` | Base Sepolia | [`0x6591ae41…e5f8`](https://sepolia.basescan.org/tx/0x6591ae413cb98dabedab9454b03df0b32de8a458cc3344f2affb69eae989e5f8) |
| Reactive tx: lookalike detected | Lasna | [`0x7f4ac0f9…1a20`](https://lasna.reactscan.net/tx/0x7f4ac0f99786e30efd52f26616589f2f3fc0f2e3f9304bf6fafac96857c91a20) |
| Callback: `flagAddress`, `AddressFlagged` | Base Sepolia | [`0xdd855a8f…6bae`](https://sepolia.basescan.org/tx/0xdd855a8f9e770362c66c3723066818c53400739b0bcf0245d024cdf620e76bae) |

After the flag, `SafeSend.send(lookalike)` reverts with `RecipientFlagged` (shown by `eth_call` simulation) and a send to the real friend succeeds ([`0xce5641ef…6bbc`](https://sepolia.basescan.org/tx/0xce5641ef106e98d66f2379bf828e5f7bb00bf7c1ff1d7bffb76939f1017c6bbc)).

**Piggy Jar loop** (automation #2: a crew payment is auto-saved; Taiyo pays 5 TestUSD, the jar saves 0.5)

| Step | Chain | Tx |
|---|---|---|
| `RuleSet` react (subscribes to Transfers) | Lasna | [`0xfaf33345…d6edf`](https://lasna.reactscan.net/tx/0xfaf33345b863030c9af075dc08ad2c282fd0e3ca87d3406895e7bc6163cd6edf) |
| Taiyo pays 5 TestUSD | Base Sepolia | [`0x23fdaedc…c5c9`](https://sepolia.basescan.org/tx/0x23fdaedcf20de6320d150c3b445a11fbebb5b343f3357121a88159ca0442c5c9) |
| PiggyJarReactive reacts | Lasna | [`0xf658d54b…adef`](https://lasna.reactscan.net/tx/0xf658d54bd9040bfeb6e6d090ee3a333e23f6432ebb1e4326ab22269b9561adef) |
| `autoSave` callback (`Saved`) | Base Sepolia | [`0x98d69bd8…9f28`](https://sepolia.basescan.org/tx/0x98d69bd81485eef9e4e390a9129cf716e4ab8d0a7835e9fdc64ea40752229f28) |

**Rehearsal** (live, with the app open on a phone)

| Step | Chain | Tx |
|---|---|---|
| `addContact` (Emma) | Base Sepolia | [`0x90b0bc8b…f700`](https://sepolia.basescan.org/tx/0x90b0bc8b4100695515d84d6e9be71e6041eda47b269abe70cae7c9e12d42f700) |
| Reactive tx for `ContactAdded` | Lasna | [`0x5ed471a0…4541`](https://lasna.reactscan.net/tx/0x5ed471a0e4cf99a59fc8cfb45ff64dcc5c90dbe994b7d942f7322ff080ba4541) |
| Poison: forged `Transfer(lookalike -> victim)` | Base Sepolia | [`0x4a46bb1b…8450`](https://sepolia.basescan.org/tx/0x4a46bb1b1c9f07f43a746b7cd2033107682ea19642d04d592e48dca7d4e08450) |
| Reactive tx: lookalike detected | Lasna | [`0xa3888d5b…15a7`](https://lasna.reactscan.net/tx/0xa3888d5bcb73fb0db20b3a933387b252f15b1058ae9ff378aa78d47676d715a7) |
| Callback: `flagAddress`, `AddressFlagged` | Base Sepolia | [`0xe60b8dcc…5430`](https://sepolia.basescan.org/tx/0xe60b8dcc3e853439ad841751fdf5cc87992b8faa54d555dc414f377034ff5430) |

**Measured latency** (poison to flag): about 1 second by on-chain timestamps in both loops (loop #1: 5 Base blocks; the rehearsal: about 1 s on-chain and about 5 s wall clock from sending the poison tx until `isFlagged` was true). An earlier smoke test (Ping -> reactive -> callback) took about 2 s.

## Tests

`cd contracts && forge test` runs **139 tests in 9 suites, all passing**: ContactRegistry (22), SaveJar (22), PoisonGuardReactive (31, with a mocked system contract), PiggyJarReactive (18), SafeSend (17), ContactProfiles (10), ContactProfilesV2 (7), smoke contracts (9) and mocks (3). `forge coverage` line coverage: ContactRegistry 100%, SafeSend 100%, PoisonGuardReactive 100% (88.9% branches), PiggyJarReactive 97.0%, SaveJar 87.1%, and 80.0% across all files including the smoke contracts. There are no automated frontend tests; the frontend is checked by `npm run lint`, `npm run build` and manual testing.

## Run it

**Contracts** (Foundry required; libraries are git submodules)

```bash
git clone --recurse-submodules https://github.com/Veetor4x/SafeSend && cd SafeSend/contracts
forge build
forge test
forge coverage --report summary
cp .env.example .env   # fresh burner testnet wallet only; never commit real values
```

Deploy scripts: `script/DeployBase.s.sol` (Base Sepolia) and `script/DeployReactive.s.sol` (Lasna). On Lasna use an explicit gas price and a real priority fee (see Known limits). `contracts/scripts/poison.ts` runs one full demo loop (it spends testnet ETH and lREACT; read its header first).

**Frontend**

```bash
cd frontend
npm install
npm run dev      # http://localhost:3000
npm run build && npm run lint
```

No environment variables are required. Deploying on Vercel: see [`frontend/README.md`](frontend/README.md).

## What is mocked (and labelled)

- **PoisonToken** is a demo-only mock. It emits a `Transfer` with a forged `from`, which is exactly how fake-token address poisoning looks on a real chain. The lookalike address never signs anything.
- **TestUSD** is a mock stablecoin with an open `mint`.
- Nothing else is mocked: the registry, SafeSend, the Reactive contract, the callbacks and the app all run against the real deployed contracts.

## Known limits

- **Every watched transfer costs a paid react.** Every ERC-20 transfer into or out of a watched wallet makes the Reactive contract run a paid react on Lasna, even when it is legitimate (about 0.008 to 0.018 lREACT each on testnet), and callbacks bill the registry in Base ETH. Someone could drain the reactive contract's lREACT by spamming transfers to a watched wallet. That is why the demo has no unlimited mint.
- **Unflag does not re-flag.** The Reactive contract cannot read the registry, so it remembers "flag already requested" per (owner, suspect). If an owner unflags a false positive, that address is not flagged again automatically.
- **Detection scope.** Only ERC-20 `Transfer` events (3 topics) are inspected. Native ETH transfers emit no event and ERC-721 transfers (4 topics) are ignored. The lookalike rule is first N plus last N hex characters (N = 4 by default).
- **Contacts only.** `SafeSend` refuses any recipient that is not a verified contact, so you must add someone before paying them.
- **MetaMask mobile.** In our testing MetaMask mobile's in-app browser kept failing with `RPC endpoint returned HTTP client error (code -32080)`: MetaMask's own RPC endpoint rejected its requests, even though the app sends only `from`, `to`, `data` and `gas`. **Use the Rabby Wallet in-app browser on a phone**; sending worked there. Desktop wallet extensions were not part of our phone testing.
- **Flag history in the app.** The public Base Sepolia RPC limits `eth_getLogs` to 200 blocks, so the app scans about 2 hours of history in the browser and caches what it finds. On-chain checks (`isFlagged`) are always exact, and the BLOCKED card finds the real flag transaction by timestamp.
- **Lasna transactions need a real priority fee.** Lasna transactions with a 1 to 2 wei tip sat unmined for about 35 minutes; a 1 gwei tip mined within seconds.
- Testnet only and unaudited.

## Limits & what's next

**Honest limits**
- **The block applies when you send through SafeSend.** SafeSend refuses to pay a flagged address, but nothing stops you from sending to it from another wallet or app.
- **Flags are public on-chain.** Anyone can read `AddressFlagged` on the registry. That means other wallets and apps could read the same flags and warn their users too. We have not built that integration yet.
- **Piggy Jar crew list:** the saver learns contacts added after it was deployed; older ones are backfilled by the owner (`seedCrew`, trusted).
- **Scam Radar counts** cover recent history only (public RPC log limits) and are cached on your device.
- Everything on this list under "Known limits" above still applies. Testnet only, unaudited.

**What's next**
- **Multi-chain support:** pick a chain first, then send its native coin or a stablecoin, powered by Reactive's multi-chain subscriptions (one guard watching many chains at once). Not built yet.
- A second origin chain (Unichain Sepolia) for the same Reactive contract.
- Exercise the DUST rule on testnet and expose its settings in the app.
- Re-flag after unflag, and per-owner match length.
- An audit before any mainnet use.

## Repository layout

- `contracts/`: Solidity sources, tests, deploy scripts and the demo script
- `frontend/`: the web app
- `shared/`: deployed addresses and ABIs read by the app
- `docs/`: transaction log (`TXS.md`), build log (`TASKS.md`), screenshots
- `CLAUDE.md`: the project brief and working rules

## License

See [`LICENSE`](LICENSE).

## Piggy Jar and Scam Radar

Piggy Jar: `SaveJar` `0xeD134f49805bb9d00AAf7Cb66f2f7D0187Ec43d7` (Base) + `PiggyJarReactive` `0x897B39c28C169A8Ee61c924856919b2501124ba2` (Lasna). Turn on 5/10/20% auto-save of crew payments, with an optional SafeLock date. Proof loop in docs/TXS.md. Scam Radar counts how many wallets each flagged address tried to trick, from public `AddressFlagged` logs.

## History and counts

The app reads full history (fakes stopped, Scam Radar, Recent payments, Jar history) through a small serverless route, `/api/logs`, that queries the Etherscan v2 API server-side. It needs an `ETHERSCAN_API_KEY` env var on the host (never sent to the browser). Without it the app falls back to scanning recent blocks over RPC (about 2 hours).

Deployed automatically from main via Vercel Git.
