# SafeSend frontend

Next.js (App Router) + TypeScript + wagmi v2 + viem + Tailwind. Base Sepolia only, injected wallet only (Rabby recommended on mobile), system fonts, no WalletConnect project ID.

Addresses come from `../shared/addresses.json` and ABIs from `../shared/abi/*.json`. Nothing is hard-coded. Re-export them after every contract deploy and the app picks them up.

## Run

```bash
cd frontend
npm install
npm run dev      # http://localhost:3000
npm run build && npm run lint
```

Phone testing: open the deployed URL in the **Rabby Wallet** in-app browser (rabby.io). MetaMask mobile's in-app browser kept failing with `RPC endpoint returned HTTP client error (code -32080)` in our tests (its own RPC endpoint rejects the request; the app sends only `from`, `to`, `data` and `gas`). A footer "Advanced" switch sends no gas field at all, as another option.

## Optional env (see `.env.example`)

- `NEXT_PUBLIC_BASE_SEPOLIA_RPC`: custom RPC (the public one caps `eth_getLogs` at 200 blocks).
- `NEXT_PUBLIC_LOGS_WINDOW` / `NEXT_PUBLIC_LOGS_LOOKBACK`: log window size and how far back to scan for flags (defaults 200 / 40000 blocks, about 2 h). Flags found are cached in localStorage, and "is this address blocked" checks always read on-chain state.

## Deploy on Vercel (free)

1. vercel.com -> Add New Project -> import `Veetor4x/SafeSend`.
2. **Root Directory: `frontend`**. Keep "Include source files outside of the Root Directory" **enabled** (needed for `/shared`).
3. Framework: Next.js (auto). Deploy. No env vars required.

## Notes

- No mint spam: "Get test USD" mints 100 once, only while the wallet balance is 0 and not already claimed.
- The app never sends transactions on its own; every write needs a wallet confirmation.
