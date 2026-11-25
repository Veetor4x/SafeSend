# Tasks

Tick items off as you finish them (edit on your branch, merge with a PR).

## Frontend (frontend lead), branch `frontend-dev`
- [ ] Set up Next.js + wagmi/viem + wallet connect (Base Sepolia)
- [ ] Mock data: contacts with photos, flagged addresses, balances
- [ ] Animated wallet map (balances/positions as nodes, contacts as avatars)
- [ ] Add-contact flow with photo/GIF upload or URL
- [ ] Tap-to-send flow (sign in wallet)
- [ ] Red warning UI for flagged lookalikes, with tx link
- [ ] Swap mocks for real contracts using `/shared` (after Nov 22)

## Contracts (Veetor4x), branch `contracts-dev`
- [x] Foundry setup (forge 1.5.1, solc 0.8.30, reactive-lib-omni, OpenZeppelin v5.7.0, forge-std)
- [x] Smoke contracts + tests (PingOrigin, PingReactive, PingReceiver; 9 tests pass)
- [x] Smoke loop deployed; origin -> reactive -> callback confirmed (~2 s), 3 tx hashes in docs/TXS.md
- [x] `ContactRegistry` + tests (22 tests, 100% coverage)
- [x] `SafeSend` + tests (17 tests: blocks non-contacts and flagged, reentrancy via native + ERC-20, fuzz)
- [x] Mocks: `TestUSD` (open mint, 6 decimals), `PoisonToken` (forged `Transfer`), 3 tests
- [ ] Read Reactive Omni docs: Omni base contract, subscriptions, callback format
- [x] `PoisonGuardReactive` on Lasna: lookalike (+ optional DUST rule, off by default), callback to flag (31 unit tests + e2e against the real registry, 100% line coverage)
- [x] Deploy to Base Sepolia + Lasna, fund the callback contract (addresses and tx hashes in docs/TXS.md)
- [x] `scripts/poison.ts`: generate a lookalike address and run the full loop (full loop #1 recorded in docs/TXS.md)
- [x] Export ABIs to `/shared/abi`, addresses to `/shared/addresses.json` (`contracts/scripts/export-abis.ts`)

## Both
- [ ] Register on the DoraHacks page ("Set It and Forget It" track)
- [ ] Run instructions + docs
- [ ] Demo video under 3 minutes
- [ ] Make repo public, collect tx hashes, submit by Dec 4

## Build log (problems and fixes)
- Foundry not preinstalled in the cloud container; `curl | bash` installer was blocked, so the official release tarball (v1.5.1) was downloaded and extracted instead.
- `https://lasna-omni-rpc.rnk.dev` returned 502 through the proxy; `https://lasna-rpc.rnk.dev` works (chain ID 5318007 confirmed via `cast chain-id`).
- Omni `AbstractCallback` takes the reactive address as an immutable constructor arg, but the receiver must exist before the reactive contract. Our receivers use `AbstractPayer` plus a one-time `setReactive()` instead.
- Tests etch a `MockSystem` at 0x8888...8888 (SYSTEM is a constant in `AbstractReactive`).
- `eth_getLogs` on Base Sepolia RPC is limited to a 200-block range (about 40 s at 200 ms blocks); query narrow windows around the tx.
- Lasna gas price is ~100-200 gwei, so a reactive contract deploy costs ~0.05 lREACT. Funding 0.1 lREACT on top was enough; 0.3 lREACT from 0.003 ETH covers the smoke test.
- Smoke budget used on Base Sepolia: about 0.0035 ETH (0.003 faucet + 0.0005 receiver + gas under 0.00005).
- Step 3 design decisions (ContactRegistry): `flagAddress` returns silently (no revert) for an existing contact or an already-flagged address, so duplicate callbacks are not billed as failures and the first `flaggedAt` is kept. It reverts on wrong proxy, wrong/unset reactive, invalid reason, zero addresses. `addContact` rejects a currently flagged address until the owner calls `unflag`. `isVerifiedContact(owner, addr)` = contact AND verified AND not flagged; SafeSend also checks `isFlagged` first for a clearer error.
- Mutation check on step 3: removing `nonReentrant`, the flag check, or the `rvmSender` check each makes the matching tests fail.
- `forge test` total: 51 passing (smoke 9, registry 22, SafeSend 17, mocks 3). Nothing deployed for step 3.

### Step 4: PoisonGuardReactive
- Design: mirrors contacts from `ContactAdded`/`ContactRemoved` (emitter must be the registry); on an owner's first contact subscribes `Transfer` (chain = origin, any contract) with topic2 = owner (incoming) and topic1 = owner (outgoing); unsubscribes both (exact same args) when the last contact is removed. `react` returns instead of reverting on everything that does not match (opCode != 3 incl. ERC-721, wrong chain/emitter, dirty topic bits, mints/burns, self transfers, unwatched owners).
- "Already flagged" on the reactive side = a flag callback was already requested for (owner, suspect); the reactive contract cannot read the registry. Consequence: if an owner unflags a false positive, it is not re-flagged.
- Same-chain callback: destination chain = origin chain (Base Sepolia), recipient = registry, `flagAddress(address(0), owner, suspect, reason)`. Gas limit 250k (owner-settable).
- Owner-only config: `setMatchN` (1..20), `setDustConfig(enabled, threshold)` (raw token units, off by default), `setCallbackGasLimit`.
- Tests: 82 total passing. Mutation check (opCode check, exact-contact skip, dedupe, mirror removal, watched check, prefix match, registry-emitter check) all caught.
- Cost finding: every ERC-20 transfer into/out of a watched wallet triggers a reactive tx (smoke test: ~84k gas at 100 gwei, about 0.0084 lREACT; with a callback ~0.0124 lREACT in total). Worth mentioning in the README as the running cost of "set it and forget it"; the narrow per-owner subscriptions keep it to watched wallets only.
- Deploy scripts `DeployBase.s.sol` / `DeployReactive.s.sol` written and dry-run only (not broadcast). Lasna estimate for the reactive deploy: 1,562,527 gas (about 0.156 lREACT at 100 gwei, upper bound); Base deploys 3.29M gas (about 0.00004 ETH).

### Full deploy budget (step 5, not yet run)
| Chain | Item | Amount |
|---|---|---|
| Lasna | PoisonGuardReactive deploy (upper bound) | 0.157 lREACT |
| Lasna | Fund PoisonGuardReactive (about 16 reactive txs) | 0.20 lREACT |
| Lasna | **Total** (deployer has 0.149) | **about 0.36 lREACT** |
| Base Sepolia | lREACT faucet purchase (0.25 lREACT) | 0.0025 ETH |
| Base Sepolia | Deploy 4 contracts + link + demo txs (gas) | about 0.0001 ETH |
| Base Sepolia | Fund ContactRegistry for callbacks | 0.0002 ETH |
| Base Sepolia | **Total** (deployer has about 0.0015) | **about 0.0029 ETH** |

### Step 5: deploy (lean budget)
- Deployed with about 0.0015 ETH and 0.149 lREACT: bought 0.11 lREACT via the faucet (0.0011 ETH), deployed the reactive contract unfunded (new env `REACTIVE_FUNDING_WEI`, default 0), then topped it up with 0.1 lREACT by plain transfer (it has `receive()`).
- Problem: the first Lasna broadcast was rejected before sending ("insufficient funds ... tx cost 0.4027"). Forge padded the gas limit (about 2M) and priced at 200 gwei, and Lasna checks balance >= gas limit x max fee up front, although the real charge is gas used x 100 gwei. Nothing was spent. Fix: `--with-gas-price 100000000000 --gas-estimate-multiplier 110`.
- Exported ABIs and addresses with `node --experimental-strip-types scripts/export-abis.ts` (env: REGISTRY_ADDR, SAFESEND_ADDR, REACTIVE_ADDR, TEST_USD_ADDR, POISON_TOKEN_ADDR). `shared/addresses.json` keeps the original flat keys and adds TestUSD, PoisonToken and a `chains` block.
- Remaining runway: about 16 reactive txs worth of lREACT in the reactive contract (0.1 lREACT, about 0.0084-0.0124 each); about 0.00018 ETH on Base for the demo txs. Top up the reactive contract with a plain transfer when needed.

### Step 6: full loop #1
- `contracts/scripts/poison.ts` (viem, run with `node --experimental-strip-types`): guards, mint + approve BEFORE the first contact (victim not watched yet, so free), addContact, wait for the ContactAdded react, poison, wait for react + callback, simulate a send to the lookalike (reverts `RecipientFlagged`), send 1 tUSD to the friend. `DRY_RUN=1` sends nothing; `RESUME_POISON_TX` resumes after the poison tx. `docs/loop-1.json` holds the machine-readable result.
- Problem: the first run stopped after the poison tx with "isFlagged is true but no AddressFlagged log was found". The Base RPC's `eth_call` node was ahead of its `eth_getLogs` node; the log was there moments later. Fix: poll for the logs. Nothing was re-sent: the loop was resumed from the poison tx hash.
- Result: poison -> callback in 5 Base blocks (1 s by timestamps). Lasna block timestamps run about 1 s behind Base, so the Lasna hop cannot be timed separately; no wall-clock measurement for this run (it died before it).
- Cost finding: reacts are not cheap and not all equal: ContactAdded react 176,564 gas (two subscribes), poison react 124,508 gas (plus the callback), and a plain transfer of a watched wallet to a contact about 0.0118 lREACT with no callback. The reactive contract has 0.0503 lREACT left, enough for roughly 3 more reacts.

- Lasna funding transfer got stuck in the mempool for about 35 min: two txs at maxFee 175-200 gwei with a 1-2 wei tip were never included (other users' txs at the same price were stuck too). A replacement with a 1 gwei priority fee (`--priority-gas-price 1000000000 --gas-price 260000000000 --gas-limit 30000`) mined within seconds. Use a real tip on Lasna. A replacement tx must bump BOTH maxFee and tip by 10%+ (`replacement transaction underpriced` otherwise).
- Only 0.005 ETH of the expected 0.01 faucet ETH arrived, so the lREACT purchase was 0.002 ETH (0.2 lREACT) to keep about 0.003 ETH on Base.

### Sticker Pop redesign
- Rebuilt /frontend: tokens (lilac/ink/orange/lime), self-hosted Bricolage Grotesque + Nunito via @fontsource, sticker buttons that squish, polaroid favourites, scam alert card, floating dock (Home, People, Shield, Under the hood), spring bottom sheets, balance ticker, shimmer, orbiting shield dot, twinkles, `prefers-reduced-motion` respected. Technical wording lives only in Under the hood.
- Activity list reads real TestUSD Transfer logs for the owner (200-block `eth_getLogs` windows, cached in localStorage, "Look further back" button).
- Name edits are device-local (the registry has no rename; changing it on-chain would cost a react). Photo + tag go on-chain via ContactProfiles.
- Problem: this sandbox blocks dicebear, so default avatars show as initials in screenshots; on a normal network they load.

### Final design (themes, send flow, plain-words Under the hood)
- 4 theme packs x light/dark via CSS variables on `<html data-theme data-mode>`; boot script avoids a flash; crossfade on change; contrast-checked palette (all text >= 4.5:1, verified in a headless browser across 8 variants x tabs, sheets and story scenes).
- First-open "Pick your vibe" screen (localStorage `safesend:vibe`), settings sheet behind the wallet chip.
- Send flow: who -> amount (custom keypad, chips, note saved on the phone only) -> review -> sending -> success with confetti and a receipt in Under the hood.
- Problem found by the audit: my unlayered `.sticker` background beat the `bg-lime` Tailwind utility (dark text on a dark card in dark mode). Fixed with an explicit `.sticker-lime`.
- Under the hood rewritten in plain words; optional CSS/SVG "Watch how it works" story added.
- No lREACT spent in this task.

### Follow-ups
- Added Veetor (Crush) and Temmy (Big bro); 0.0329 lREACT used. Send note labelled optional; Dollars/ETH choice; chain names only in Under the hood; README What's next (multi-chain, not built).

### Round: polish (Part A)
- Theme button (palette) in the header replaces the first-open vibe screen; wallet chip opens a small account sheet.
- Fee on the review step is real: gas estimate x current gas price (+ USD from CoinGecko when reachable).
- Compact sizing via root 14px + small CSS overrides; touch targets kept at 44px+.
- Problem: unlayered `!important` loses to Tailwind's layered `!important`, so button heights set with `!min-h-[..]` had to be edited in the JSX.

- Round B/C: Piggy Jar (SaveJar + PiggyJarReactive, 40 tests, live demo) and Community Scam Radar (frontend only). Guard needs lREACT top-up; deployer needs Base ETH.
