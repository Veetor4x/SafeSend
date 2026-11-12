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
- [ ] Smoke loop deployed + 3 tx hashes in docs/TXS.md
- [ ] `ContactRegistry` + tests
- [ ] `SafeSend` + tests (blocks unverified and flagged addresses)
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
