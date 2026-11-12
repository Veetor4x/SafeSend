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
- [ ] `PoisonGuardReactive` on Lasna: lookalike + dust detection, callback to flag
- [ ] Deploy to Base Sepolia + Lasna, fund the callback contract
- [ ] `scripts/poison.ts`: generate a lookalike address and send dust (demo)
- [ ] Export ABIs to `/shared/abi`, addresses to `/shared/addresses.json`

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
