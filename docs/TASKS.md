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
- [ ] Foundry setup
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
