# Contracts

Owner: Veetor4x. Branch: `contracts-dev`.

- `ContactRegistry`: contacts with photos, plus flagged addresses
- `SafeSend`: only sends to verified, unflagged contacts
- `PoisonGuardReactive` (Lasna): watches incoming transfers and flags lookalike or dust senders through a callback

Use Foundry. After deploying, export ABIs to `/shared/abi` and addresses to `/shared/addresses.json`.
