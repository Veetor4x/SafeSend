# Transaction log

Every loop tx hash with explorer links. Base Sepolia: https://sepolia.basescan.org  ·  Lasna: https://lasna.reactscan.net
Deployer (burner testnet wallet): `0xd7a193Ae8a09b5BDc7E0888AFa51C20759bd9E68`

## Smoke loop (Ping -> reactive -> callback): WORKED, callback ~2 s after the origin event

| Step | Chain | Tx hash |
|---|---|---|
| 1. `PingOrigin.ping()` emits `Ping` (block 57947905) | Base Sepolia | [0xb96bd3bf…4cce](https://sepolia.basescan.org/tx/0xb96bd3bfba5532e8bbc353e4522342a4d25f12fdbf517a9dbe1137a480914cce) |
| 2. `PingReactive.react()` (reactive tx, status success) | Lasna | [0x0fcacd58…cb35](https://lasna.reactscan.net/tx/0x0fcacd5841a9c553a07850d16bcbffa49e9fab32372c6da86c9b2f1bbd06cb35) |
| 3. `PingReceiver.onPing()` callback, emits `Pinged` (block 57947914) | Base Sepolia | [0xdfb34eab…009c](https://sepolia.basescan.org/tx/0xdfb34eab279cd77dba9b85a2b32b8b5d1d85d7252da30545ccee4ff030c5009c) |

Full hashes:
- Origin: `0xb96bd3bfba5532e8bbc353e4522342a4d25f12fdbf517a9dbe1137a480914cce`
- Reactive: `0x0fcacd5841a9c553a07850d16bcbffa49e9fab32372c6da86c9b2f1bbd06cb35`
- Callback: `0xdfb34eab279cd77dba9b85a2b32b8b5d1d85d7252da30545ccee4ff030c5009c`

## Smoke deployment

| Contract | Chain | Address |
|---|---|---|
| PingOrigin | Base Sepolia | [0xB627ed34419055DF5Eba71930a4250CcF40ba818](https://sepolia.basescan.org/address/0xB627ed34419055DF5Eba71930a4250CcF40ba818) |
| PingReceiver | Base Sepolia | [0x0a57F213FE8bD3e172BbEAEC1217B91513D3a0Ab](https://sepolia.basescan.org/address/0x0a57F213FE8bD3e172BbEAEC1217B91513D3a0Ab) |
| PingReactive | Lasna | [0x91d4303577665fA729dFFEeF438dCd0C5B387Ed7](https://lasna.reactscan.net/address/0x91d4303577665fA729dFFEeF438dCd0C5B387Ed7) |

Setup txs:
- lREACT faucet `request()` (0.003 ETH -> 0.3 lREACT), Base Sepolia: [0xf925f2e8…9911](https://sepolia.basescan.org/tx/0xf925f2e86837bf47a5ec54c2eaabb98133370e215b46f4651bf15031f9139911)
- Deploy PingOrigin: [0x1979dcd6…8371](https://sepolia.basescan.org/tx/0x1979dcd66eea659e721bd6d7a8c42c0edb01783b868a615f35fc9f1ca1a98371)
- Deploy PingReceiver: [0x48678f55…8d4b](https://sepolia.basescan.org/tx/0x48678f55b145d9049529c02b76e1fff807134042b8977f11e1165998fce38d4b)
- Fund PingReceiver (0.0005 ETH): [0x62522ad7…b249](https://sepolia.basescan.org/tx/0x62522ad7abf651cd7014aa56fb53c2d19ea6a34137899e977a94841d4b28b249)
- Deploy PingReactive (funded 0.1 lREACT), Lasna: [0x7f941e4c…56d8](https://lasna.reactscan.net/tx/0x7f941e4c099c22da1a7a2669f32568f8ea04bb4ddc53f4e30115d675568256d8)
- `PingReceiver.setReactive()`: [0x94fa0326…f671](https://sepolia.basescan.org/tx/0x94fa0326874a4baa99e44e6351da5b460457d5761361e8675e0d6438aab0f671)

---

## Main deployment (ContactRegistry + SafeSend + PoisonGuardReactive)

Deployed with `DeployBase.s.sol` / `DeployReactive.s.sol`. The poison demo has NOT been run yet.

### Addresses

| Contract | Chain | Address |
|---|---|---|
| ContactRegistry | Base Sepolia | [0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc](https://sepolia.basescan.org/address/0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc) |
| SafeSend | Base Sepolia | [0x4515f485E84657fB10A9F5ddeBE63DcFa9AdDf1E](https://sepolia.basescan.org/address/0x4515f485E84657fB10A9F5ddeBE63DcFa9AdDf1E) |
| TestUSD (mock, open mint) | Base Sepolia | [0x65E8044a1cf1735930A55f99dAB10ccF75df9f28](https://sepolia.basescan.org/address/0x65E8044a1cf1735930A55f99dAB10ccF75df9f28) |
| PoisonToken (mock, forged Transfer) | Base Sepolia | [0xf408331A5f1c4D57565b2f262cfC546bF0EE6877](https://sepolia.basescan.org/address/0xf408331A5f1c4D57565b2f262cfC546bF0EE6877) |
| PoisonGuardReactive (N = 4) | Lasna | [0xB627ed34419055DF5Eba71930a4250CcF40ba818](https://lasna.reactscan.net/address/0xB627ed34419055DF5Eba71930a4250CcF40ba818) |

Callback proxy (Base Sepolia): `0x476F44b11F5C942c58f4c8E3d0300E5710743585`. Lasna SYSTEM: `0x8888888888888888888888888888888888888888`.
Wiring checked on chain: `registry.reactive() == PoisonGuardReactive`, `PoisonGuardReactive.registry() == ContactRegistry`, `originChainId == 84532`, `matchN == 4`, DUST rule off.

### Deployment txs

| Step | Chain | Tx |
|---|---|---|
| lREACT faucet `request()` (0.0011 ETH -> 0.11 lREACT) | Base Sepolia | [0xacb7e903…8c14](https://sepolia.basescan.org/tx/0xacb7e903e2aa237825884e34115ab59383936c793d39bef8bd42164e468d8c14) |
| Deploy ContactRegistry | Base Sepolia | [0xb52f1517…2fd5](https://sepolia.basescan.org/tx/0xb52f151712c33ed371c5a8713c4521576599f5664cfdb9539f1154dd34c22fd5) |
| Deploy SafeSend | Base Sepolia | [0xfbad51e1…4c1d](https://sepolia.basescan.org/tx/0xfbad51e173053f7f4e2725e8ef7efd3555136d1205a0ee4d1dce83d65ceb4c1d) |
| Deploy TestUSD | Base Sepolia | [0xd23c1bfb…bf0b](https://sepolia.basescan.org/tx/0xd23c1bfb65b9bb61b8fee6be2b8173b16fecd4a4f28c9df35d15925d53c7bf0b) |
| Deploy PoisonToken | Base Sepolia | [0x7d7c582a…ebb3](https://sepolia.basescan.org/tx/0x7d7c582a6e78c44a6fa14b2c22a14a5174f3d41e6698020e1191c48f6fb4ebb3) |
| Fund ContactRegistry (0.0002 ETH for callback billing) | Base Sepolia | [0x49783a52…7269](https://sepolia.basescan.org/tx/0x49783a52639b9955b5bcf0241853559860bc07c6649b5d025a846bc7cf5e7269) |
| Deploy PoisonGuardReactive (subscribes to ContactAdded/Removed) | Lasna | [0x2f41da98…a043](https://lasna.reactscan.net/tx/0x2f41da983ab1497e631ca0ba88be6f9189d955756211d5e36c8f6b47a461a043) |
| Fund PoisonGuardReactive (0.1 lREACT) | Lasna | [0x7f483026…7cd0](https://lasna.reactscan.net/tx/0x7f4830263d70f49053c71e088eb03193a41ff976c565bc363a786b1ee7ec7cd0) |
| `ContactRegistry.setReactive(PoisonGuardReactive)` | Base Sepolia | [0x6726525c…e2e4](https://sepolia.basescan.org/tx/0x6726525c5e43402d7362f6bac44c7a771c972e7ddd97732c5181420344dbe2e4) |

### Costs actually paid
- Lasna: PoisonGuardReactive deploy 0.1549 lREACT (about 1.55M gas at 100 gwei), funded with 0.1 lREACT. Deployer has about 0.0019 lREACT left.
- Base Sepolia: gas for the 4 deploys + setReactive about 0.00003 ETH, registry funded with 0.0002 ETH. Deployer has about 0.00018 ETH left.

---

## Full loop #1 (address poisoning -> reactive -> flag -> blocked send)

Run with `contracts/scripts/poison.ts`. The deployer `0xd7a193Ae8a09b5BDc7E0888AFa51C20759bd9E68` is the victim; the friend is a freshly generated address (no key kept). Machine-readable record: [`docs/loop-1.json`](loop-1.json).

| Role | Address |
|---|---|
| Friend (contact, label "Friend") | [0x2995587919C67aE234fb50eF41EE5406b964657d](https://sepolia.basescan.org/address/0x2995587919C67aE234fb50eF41EE5406b964657d) |
| Lookalike (same first 4 and last 4 hex chars: `2995…657d`) | [0x29955C628BD8efae1D24f3e8C2ed16f338e4657D](https://sepolia.basescan.org/address/0x29955C628BD8efae1D24f3e8C2ed16f338e4657D) |

### The loop

| # | Step | Chain | Tx |
|---|---|---|---|
| 1 | Mint 5 tUSD to the victim (before any contact, so no paid react) | Base Sepolia | [0xe88b9514…a683](https://sepolia.basescan.org/tx/0xe88b9514aa361418fbff72be98467b28e55ddbde332d77a97a4f6bfe4137a683) |
| 2 | Approve SafeSend for 5 tUSD | Base Sepolia | [0x4befd842…6a25](https://sepolia.basescan.org/tx/0x4befd84240935c84c42d3f327902f4f988e319009c32ab83431a042cde296a25) |
| 3 | `addContact(friend, "Friend", avatar)` emits `ContactAdded` | Base Sepolia | [0x2220cc05…7517](https://sepolia.basescan.org/tx/0x2220cc05c78ba0973956dda4fec1f58fabf905f7bcf58b89796fb847035b7517) |
| 4 | Reactive tx for `ContactAdded`: mirrors the contact, subscribes to the victim's Transfers (176,564 gas) | Lasna | [0xfbccebda…6f66](https://lasna.reactscan.net/tx/0xfbccebdaac2c017b75203f167fd8dfce85be6c9945fe6006b2bc98b8feb06f66) |
| 5 | **Poison**: `PoisonToken.poison(lookalike -> victim, 1)` emits a forged `Transfer` (block 57966486) | Base Sepolia | [0x6591ae41…e5f8](https://sepolia.basescan.org/tx/0x6591ae413cb98dabedab9454b03df0b32de8a458cc3344f2affb69eae989e5f8) |
| 6 | **Reactive tx** for the Transfer: lookalike detected, callback requested (124,508 gas) | Lasna | [0x7f4ac0f9…1a20](https://lasna.reactscan.net/tx/0x7f4ac0f99786e30efd52f26616589f2f3fc0f2e3f9304bf6fafac96857c91a20) |
| 7 | **Callback**: `ContactRegistry.flagAddress(...)` via the callback proxy, emits `AddressFlagged` (reason 1 = LOOKALIKE, block 57966491) | Base Sepolia | [0xdd855a8f…6bae](https://sepolia.basescan.org/tx/0xdd855a8f9e770362c66c3723066818c53400739b0bcf0245d024cdf620e76bae) |
| 8 | `SafeSend.send(tUSD, lookalike, 1)`: **reverts with `RecipientFlagged`** (eth_call simulation only, nothing broadcast) | Base Sepolia | not broadcast |
| 9 | `SafeSend.send(tUSD, friend, 1 tUSD)`: **succeeds**, friend holds exactly 1 tUSD | Base Sepolia | [0xce5641ef…6bbc](https://sepolia.basescan.org/tx/0xce5641ef106e98d66f2379bf828e5f7bb00bf7c1ff1d7bffb76939f1017c6bbc) |

Origin event -> reactive contract -> callback for the judges: steps **5 -> 6 -> 7**.

### Latency (poison -> flag callback)
- **Poison block 57966486 (timestamp 1794515166) -> callback block 57966491 (timestamp 1794515167): 5 Base blocks, 1 s by on-chain timestamps** (timestamps have 1 s resolution; 5 blocks at 200 ms is consistent with about 1 s).
- Not captured: a wall-clock measurement from the send. The first script run stopped right after the poison tx because `eth_getLogs` lagged the `eth_call` node (the flag was already on chain), so the run was resumed from the poison tx hash (`RESUME_POISON_TX`). That is also why the poison tx was not re-sent.
- Lasna block timestamps run about 1 s behind Base's (the Lasna reactive tx shows a timestamp 1 s before the poison block), so the middle hop cannot be timed below about 1-2 s; only the Base-to-Base total above is reliable.

### Cost of the loop
- Reactive contract: 0.1 -> 0.0503 lREACT (about 0.0497 for three reacts: the ContactAdded react, the poison react + callback, and one react for the final tUSD send, which is an outgoing transfer of a watched wallet and requests no callback, about 0.0118 lREACT).
- ContactRegistry callback billing: 0.0002 -> 0.00019925 ETH (about 0.00000075 ETH per callback). No debt on either side.
- Victim Base ETH: 0.00018012 -> 0.00017755 (about 0.0000026 ETH for 5 txs).
- Left after the loop: **reactive contract 0.0503 lREACT** (room for roughly 3 more reacts), **deployer 0.0019 lREACT**, **deployer 0.0001776 ETH**, ContactRegistry 0.00019925 ETH.

### Mocks used (labelled)
- `PoisonToken` is a demo-only mock: it forges the `from` of a `Transfer` event, as real fake-token address poisoning does. `TestUSD` is a mock with an open `mint`.
- The lookalike is built by copying the friend's first and last 4 hex chars (no vanity mining; it is the forged `from`, it never signs anything).

## Top-up for the demo (2026-11-24)

| Step | Chain | Tx |
|---|---|---|
| lREACT faucet `request()` (0.002 ETH -> 0.2 lREACT) | Base Sepolia | [0x9b7f14e0…89c0](https://sepolia.basescan.org/tx/0x9b7f14e08494add6d0f996aeab20d604d143ec4aaed12954e8f2facf44a089c0) |
| Fund PoisonGuardReactive (0.18 lREACT, plain transfer) | Lasna | [0x2c9f347e…1be2](https://lasna.reactscan.net/tx/0x2c9f347e391191ca606a97b7eea31f747fccb88e07737d783b69d0d77abb1be2) |

Balances after: PoisonGuardReactive 0.2303 lREACT (debt 0), deployer 0.0198 lREACT and 0.0032 ETH on Base, registry 0.0002 ETH.

## Rehearsal loop (2026-11-25, phone watching)

Victim/owner = deployer wallet `0xd7a193Ae8a09b5BDc7E0888AFa51C20759bd9E68`. Friend (Emma) `0x1f23f4AA41283979087790965cCeADFCbe31C941`, lookalike `0x1F23D3A2a3220920dCB4e8FD1dc610788314C941`.

| Step | Chain | Tx |
|---|---|---|
| `addContact(friend)` | Base Sepolia | [0x90b0bc8b…f700](https://sepolia.basescan.org/tx/0x90b0bc8b4100695515d84d6e9be71e6041eda47b269abe70cae7c9e12d42f700) |
| React to `ContactAdded` (`ContactMirrored`) | Lasna | [0x5ed471a0…4541](https://lasna.reactscan.net/tx/0x5ed471a0e4cf99a59fc8cfb45ff64dcc5c90dbe994b7d942f7322ff080ba4541) |
| `PoisonToken.poison(lookalike -> victim, 1)` | Base Sepolia | [0x4a46bb1b…8450](https://sepolia.basescan.org/tx/0x4a46bb1b1c9f07f43a746b7cd2033107682ea19642d04d592e48dca7d4e08450) |
| React to the forged `Transfer` (`FlagRequested`) | Lasna | [0xa3888d5b…15a7](https://lasna.reactscan.net/tx/0xa3888d5bcb73fb0db20b3a933387b252f15b1058ae9ff378aa78d47676d715a7) |
| Callback `flagAddress` (`AddressFlagged`) | Base Sepolia | [0xe60b8dcc…5430](https://sepolia.basescan.org/tx/0xe60b8dcc3e853439ad841751fdf5cc87992b8faa54d555dc414f377034ff5430) |

Timing: poison block ts 1795588960 -> Lasna react block ts 1795588959 (chain clocks differ by ~1 s) -> callback block ts 1795588961, so about 1 s on-chain; about 5 s wall clock from send until `isFlagged` was true. lREACT used for the 3 txs (ContactAdded react, Transfer react, callback billing): 0.2303 -> 0.1971.


---

## Sticker Pop redesign: ContactProfiles + demo seeding

`ContactProfiles` (the photo book): `setProfile(contact, avatar, tag)` / `getProfile(owner, contact)` / `getProfiles(owner, contacts[])`, owner-only per `msg.sender`, avatar up to 8192 bytes (URL or `data:` URI), tag up to 24 bytes, event `ProfileSet`. Not watched by the Reactive contract (no lREACT cost). 10 Foundry tests (92 total), 100% coverage on the contract.
Gas decision: a 4 KB photo costs about 3.04M gas, about 0.00002 ETH at 0.006 gwei, so photos are stored on-chain (browser resizes to 96x96 JPEG, under about 4 KB).

| Contract | Address |
|---|---|
| ContactProfiles (Base Sepolia, verified) | [0x1497e32b78e183D0343150EFf36e1785a0eAEFb6](https://sepolia.basescan.org/address/0x1497e32b78e183D0343150EFf36e1785a0eAEFb6#code) |

Deploy tx: [0x5fa1c645…e1fe](https://sepolia.basescan.org/tx/0x5fa1c6455701b2d3207a3cb8c586350b4a354cc6897ddc659a5b6ac37d7ee1fe)

### Demo seeding (nothing flagged, no poison sent)

| Step | Tx |
|---|---|
| Fund Taiyo with 0.00005 ETH | [0x72da5e62…a4d6](https://sepolia.basescan.org/tx/0x72da5e628aed6ffb217719303ce2a2d7e53a8f39eefb2e5ee5dc2305099ba4d6) |
| Mint 5 TestUSD to Taiyo (not a watched wallet: no react) | [0x7f1bc680…7c22](https://sepolia.basescan.org/tx/0x7f1bc680d363df54389ceeff6aab7de7767097c32b9693e3d8207a3ecacb7c22) |
| addContact Alyx (react cost 0.0164 lREACT) | [0x48f33d56…5ebb](https://sepolia.basescan.org/tx/0x48f33d560cbdf29c7ecfc344bb100187d857fa6462abdfd49b827a7e21e45ebb) |
| addContact Taiyo | [0xd68f3a8d…6769](https://sepolia.basescan.org/tx/0xd68f3a8d2b26ea4762af0d5038492c8a529a2a3eba61cc99f201f43dabfc6769) |
| addContact Garcia (Taiyo + Garcia together: 0.0329 lREACT) | [0x0effcc5e…9117](https://sepolia.basescan.org/tx/0x0effcc5e03be2acecec42a18ea1e8d220a6371a0019e152f2f1e8271f06e9117) |
| setProfile Alyx = Teammate | [0xfe18ff60…4bd6](https://sepolia.basescan.org/tx/0xfe18ff608abc31b53354925384a5eead29b92daca16c4d5d1efb080b2ae94bd6) |
| setProfile Taiyo = Friend | [0x1c2105d7…b788](https://sepolia.basescan.org/tx/0x1c2105d759dc6fc97d08bc51e2b1bfe2545825e159a426c133f5669ac742b788) |
| setProfile Garcia = Employer | [0xa537ee45…aed3](https://sepolia.basescan.org/tx/0xa537ee457f6ed6f7d82d845386560ebcc0bdfd7706d081e372b0eca6dbb8aed3) |
| Taiyo sends 1 TestUSD to the deployer (react 0.0118 lREACT) | [0x34da5314…2764](https://sepolia.basescan.org/tx/0x34da5314d3b9bb42a011ecf24e36f2cbb4575c9daba4820b769a7c3601922764) |
| Deployer sends Alyx 2 TestUSD via SafeSend (react about 0.0118 lREACT) | [0x6394527f…c65d](https://sepolia.basescan.org/tx/0x6394527fe54ed99b8a80f78b58ea326ba13dfba5364aaee3cfd0c6ca2e26c65d) |

People: Alyx `0x7CCb7eE420Ce9434cc087C5a4CB6EECC4dB0be16`, Taiyo `0x5aB5f221b49dbE4819Bab22a41BFFb658297745d`, Garcia `0x2D62066FeEa0D87537111b5796341d9C6B32C6AE`.
lREACT: guard went 0.18535 -> 0.11246 (used 0.0729, under the approved 0.08). Removing the old Emma/Friend contacts would cost a react each, so they stay and sort last.
Taiyo's key and a ready-made lookalike of Taiyo for the demo video are in the git-ignored `contracts/.env.taiyo` (local to the session's machine, never committed).


---

## Crew additions: Veetor (Crush) and Temmy (Big bro)

Fresh addresses, no keys kept. Veetor `0xa189d92FD7F2C58aC60700f4A3FF26117c1Df15C`, Temmy `0xe50EAE4F99be8420aD71C4f6C630B1e4315dD2b1`.

| Step | Tx |
|---|---|
| addContact Veetor | [0x080df73f…ae84](https://sepolia.basescan.org/tx/0x080df73fe5e036d9f09b2a3735ccae39c6310302b866f906b58156293c06ae84) |
| addContact Temmy | [0xf6a36aec…9ef9](https://sepolia.basescan.org/tx/0xf6a36aec947d0d7bc6b943a759a89dab7dba67527a173ad3725d88914c6d9ef9) |
| setProfile Veetor = Crush | [0xbb8b3133…0be2](https://sepolia.basescan.org/tx/0xbb8b31331ca01740345d6bee402d6c821ec8c387e47f326338ae7753228c0be2) |
| setProfile Temmy = Big bro | [0xbdfd0809…c0b9](https://sepolia.basescan.org/tx/0xbdfd08092339e152a47b374cc30a7357838665c523320c6bacdd1836f739c0b9) |

lREACT: guard went 0.11246 -> 0.07958 (used 0.0329 for the two contact adds; tags cost no lREACT).


---

## Round: new URL, ContactProfilesV2 (names), compact UI

- New app URL: https://getsafesend.vercel.app (safesend.vercel.app and safesend-app.vercel.app were taken). The old https://safesend-veetor4x.vercel.app keeps working as an alias.
- **ContactProfilesV2** `0xf5ea4da7d438a7804e6e9c31213b27383cd6adee` (verified on Basescan): `setProfile(contact, name, avatar, tag)`. Deploy tx [0xbb1fc7961b…](https://sepolia.basescan.org/tx/0xbb1fc7961bebf55a9ae71e6593f31a484f80a6b6b7d3ed3baf534ae909d2ba1b). 7 new tests (99 total).
- Migrated every v1 profile (photos and tags kept) and set Emma's display name to "Dad" (tag Family):

| Contact | Tx |
|---|---|
| Emma -> name "Dad", tag Family | [0x30ce19f5…80a6](https://sepolia.basescan.org/tx/0x30ce19f5036cb60ce68ad0a2b68a9e29de542ca64f88600615254aa099d980a6) |
| Alyx (Teammate, photo kept) | [0xc5aa0c82…d06d](https://sepolia.basescan.org/tx/0xc5aa0c82ecb7cd031b75c40c62071f8f347df8d7dc14fb447a309ac7c676d06d) |
| Taiyo (Friend, photo kept) | [0x461a31ca…70e2](https://sepolia.basescan.org/tx/0x461a31caedbd780bb712e8c8e1cdc393a58636493350ea93c27d48278c2f70e2) |
| Garcia (Employer, photo kept) | [0xfe2cc468…0ca7](https://sepolia.basescan.org/tx/0xfe2cc468d376fe53a02c7718188d0e1b355a166fa56613e736ff968df9b00ca7) |
| Veetor (Crush) | [0x7893dd07…176e](https://sepolia.basescan.org/tx/0x7893dd07380f6e0807b65a0d787302806d3bfe157a376a05f9f646b75290176e) |
| Temmy (Big bro, photo kept) | [0x9921ecad…e6be](https://sepolia.basescan.org/tx/0x9921ecad6042af3c3813a4b3f01da9446e1b57158ac7ba3142186094692de6be) |

No lREACT spent. v1 ContactProfiles `0x1497e32b78e183D0343150EFf36e1785a0eAEFb6` is left in place (replaced in the app by V2).

## Piggy Jar (automation #2) and Scam Radar

- **SaveJar** (Base) `0xeD134f49805bb9d00AAf7Cb66f2f7D0187Ec43d7` (verified), deploy tx [0x0dc4ec8e…6e61](https://sepolia.basescan.org/tx/0x0dc4ec8e), setReactive [0x5863bc6d…a9c2](https://sepolia.basescan.org/tx/0x5863bc6d).
- **PiggyJarReactive** (Lasna) `0x897B39c28C169A8Ee61c924856919b2501124ba2`, deploy cost 0.1312 lREACT. seedCrew(Taiyo) 0.0051, funded 0.045 lREACT.
- Demo (rule 10%, Taiyo pays 5 TestUSD, jar saved 0.5):

| Step | Chain | Tx |
|---|---|---|
| setRule(10%) | Base | 0x9f903a61…d2a5 |
| RuleSet react (subscribes to Transfers) | Lasna | [0xfaf33345…cd6edf](https://lasna.reactscan.net/tx/0xfaf33345b863030c9af075dc08ad2c282fd0e3ca87d3406895e7bc6163cd6edf) |
| Taiyo pays 5 TestUSD | Base | [0x23fdaedc…c5c9](https://sepolia.basescan.org/tx/0x23fdaedcf20de6320d150c3b445a11fbebb5b343f3357121a88159ca0442c5c9) |
| PiggyJar react | Lasna | [0xf658d54b…adef](https://lasna.reactscan.net/tx/0xf658d54bd9040bfeb6e6d090ee3a333e23f6432ebb1e4326ab22269b9561adef) |
| autoSave callback (Saved) | Base | [0x98d69bd8…9f28](https://sepolia.basescan.org/tx/0x98d69bd81485eef9e4e390a9129cf716e4ab8d0a7835e9fdc64ea40752229f28) |

lREACT costs: RuleSet react ~0.0141, each auto-save ~0.0132 on PiggyJar plus ~0.0262 on the Guard (the jar's transferFrom is an outgoing Transfer from a watched wallet, so the Guard reacts too). Guard balance after demo ~0.0304, needs a top-up.
Mocked/limits: crew mirror only learns contacts added after deploy; `seedCrew` is an owner-trusted backfill. Scam Radar reads only recent history (public RPC 200-block log cap), cached on the device. 139 tests.

## Fuel top-up (Reactive lREACT)

- Faucet: 0.022 ETH on Base Sepolia -> 2.2 lREACT to the deployer, tx [0x8117db69…3865](https://sepolia.basescan.org/tx/0x8117db6935fa4c9f4666ee86950b8b0c045afd7fb6e372cb5c118e3d65193865).
- PoisonGuardReactive +1.2 lREACT: [0xadfe66f6…c07c](https://lasna.reactscan.net/tx/0xadfe66f603f91ebabf19a62c12d3039c05ea6586b2056876fb2a2afa720bc07c).
- PiggyJarReactive +0.6 lREACT: [0x7ea87370…b0b](https://lasna.reactscan.net/tx/0x7ea8737020c30120fee57ba527ef0f8824b5e8c0dffeb7cfd1de0485e7d1b0b5).
- Balances after: Guard 1.2304, PiggyJarReactive 0.6054, deployer 0.4021 lREACT; deployer ~0.0040 ETH. Debts on both: 0.
