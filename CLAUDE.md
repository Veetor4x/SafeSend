# SafeSend: Claude Code Project Brief

## Project
SafeSend: an anti-scam address book. Send crypto by tapping a friend's photo; a Reactive contract automatically flags lookalike (address-poisoning) addresses, and SafeSend blocks sends to them on-chain.
Repo: github.com/Veetor4x/SafeSend (private; goes public before submitting). I'm solo now (teammate left); Claude Code builds contracts AND frontend. Branches: main (always working; PRs go straight into main, no contracts-dev/frontend-dev branches). Touch /contracts, /shared, /docs, /frontend.

## Hackathon rules that affect the build
- Reactive Omni Buildathon (DoraHacks), track "Set It and Forget It". Deadline Dec 5, 2026; we submit Dec 4.
- Judged 1-5 on Execution / Integration / Usefulness / Craft. Execution gate: reactive txs and their callbacks must be visible on-chain, or the entry isn't scored further.
- Submit: public repo, deployed addresses (Lasna + Base Sepolia), tx hashes showing the full loop (origin event -> reactive tx -> callback), demo video under 3 min.
- Everything built during the event. Open-source.
- Base Sepolia makes blocks every 200 ms: use block.timestamp, NEVER block numbers, for any timer, cooldown or deadline.

## Chains (testnets only)
- Origin + destination: Base Sepolia, chain ID 84532, RPC https://sepolia.base.org, callback proxy 0x476F44b11F5C942c58f4c8E3d0300E5710743585 (current docs; verify before deploying).
- Reactive: Reactive Lasna, chain ID 5318007, SYSTEM 0x8888888888888888888888888888888888888888.
  RPC: chainlist shows https://lasna-rpc.rnk.dev is live; test it first, then https://lasna-omni-rpc.rnk.dev. Confirm with `cast chain-id`.
  Explorer: https://lasna.reactscan.net (or lasna-omni.reactscan.net).
- lREACT faucet: on Base Sepolia, call request(address) on 0x2afaFD298b23b62760711756088F75B7409f5967 with --value (1 ETH = 100 lREACT, max 5 ETH per tx; excess is lost).

## Reactive Omni rules (read dev.reactive.network/reactive-contracts before coding)
- Library: forge install Reactive-Network/reactive-lib-omni. Base contract AbstractReactive (src/base). pragma ^0.8.29.
- NO RVM. No vmOnly/rnOnly/dual-state pattern from the old reactive-lib.
- react(LogRecord memory log_) external onlySystem. Check log_.opCode (topic count) before decoding. Non-matching logs must fall through, not revert (reverts are still billed).
- subscribe/unsubscribe take 6 args (chainId, contract, topic0..3); REACTIVE_IGNORE is the wildcard; they can be called inside react(); unsubscribe must match exactly or it fails silently. Wrap both in internal helpers.
- Callbacks: SYSTEM.requestCallbackV_1_0(CallbackConfiguration_V_1_0{chainId, recipient, gasLimit, payload}). The first payload argument MUST be address(0); Reactive overwrites it with the reactive contract's address.
- Callbacks are billed to the RECIPIENT on the destination chain. Destination contracts must hold Base Sepolia ETH and expose coverDebt(). A recipient in debt receives nothing. The reactive contract also needs lREACT. A gasLimit set too low shows up as a CallbackFailure event.
- Never subscribe to the registry's AddressFlagged event (it would create a loop).

## MVP features
MUST
1. Smoke test: PingOrigin (Base Sepolia) emits Ping -> PingReactive (Lasna) -> callback to PingReceiver (Base Sepolia). Record all 3 tx hashes. DO THIS FIRST.
2. ContactRegistry + SafeSend with Foundry tests.
3. PoisonGuardReactive: LOOKALIKE detection on ERC-20 Transfers into AND out of watched users -> callback flags the address.
4. PoisonToken mock + scripts/poison.ts: emits a spoofed Transfer from a lookalike of a contact to the user. Full loop recorded in docs/TXS.md.
5. shared/abi/*.json + shared/addresses.json exported after every deploy.
NICE: DUST rule (incoming amount <= threshold from a non-contact, configurable, off by default); owner unflag in UI; real vanity sender via `cast wallet vanity`; Unichain Sepolia (1301, proxy 0x775c9B990ADe401060B78D0e98684eEf8d2466C1) as a second origin; Basescan verification.
CUT: native ETH dust detection (no event exists), mainnet, AI features, a mobile app.

## Contracts
ContactRegistry (Base Sepolia)
- struct Contact { address addr; string label; string avatarURI; bool verified; }  // verified = true when the owner adds it
- addContact(addr, label, avatarURI), removeContact(addr): msg.sender only. Max 20 contacts per owner; no zero address, no self, no duplicates.
- getContacts(owner) -> Contact[]; isFlagged(owner, addr) -> bool; flagReason(owner, addr); unflag(addr) (owner only).
- flagAddress(address rvmSender, address owner, address suspect, uint8 reason): only if msg.sender == CALLBACK_PROXY && rvmSender == reactive. Never flag an existing contact. Store block.timestamp.
- setReactive(address): onlyOwner, one time only. receive() payable + coverDebt() for callback billing.
- Events: ContactAdded(owner indexed, addr indexed, label, avatarURI), ContactRemoved(owner indexed, addr indexed), AddressFlagged(owner indexed, addr indexed, uint8 reason, uint256 flaggedAt), AddressUnflagged(owner indexed, addr indexed).
SafeSend (Base Sepolia)
- send(token, to, amount): SafeERC20 transferFrom(msg.sender -> to). sendNative(to) payable.
- Revert unless `to` is a verified contact of msg.sender AND not flagged. Custom errors. ReentrancyGuard. Emit Sent.
PoisonGuardReactive (Lasna)
- Constructor: registry, originChainId, N (4 hex chars). Subscribes to ContactAdded + ContactRemoved topic0 on the registry.
- Mirrors each owner's contacts. On an owner's first contact: subscribe Transfer topic0, any contract, topic2=owner (incoming) and topic1=owner (outgoing).
- On Transfer (opCode 3 only): suspect = the other party. Skip if suspect is a contact or already flagged. LOOKALIKE if the first N and last N hex chars match any contact (uint160 shift/mask) -> requestCallbackV_1_0 to registry.flagAddress(address(0), owner, suspect, 1).
- Owner-only setters for N and the dust threshold. payable + coverDebt().
Mocks: TestUSD (mintable ERC-20), PoisonToken (poison(from, to, amount) emits Transfer with a forged `from`; it's a demo-only, labelled mock of how real fake-token poisoning works).

## Frontend interface (/frontend: Next.js + wagmi v2 + viem + Tailwind, injected wallet only; reads /shared; no mocks)
type Contact = { address: `0x${string}`; label: string; avatarURI: string; verified: boolean };
type Flag = { address: `0x${string}`; reason: 'LOOKALIKE' | 'DUST'; txHash: `0x${string}`; flaggedAt: number };
// reason enum: 1 = LOOKALIKE, 2 = DUST. txHash and flaggedAt come from AddressFlagged event logs.
Calls: getContacts, addContact, isFlagged, unflag, SafeSend.send / sendNative, event AddressFlagged.

## File structure
contracts/ foundry.toml, remappings.txt, .env.example
  src/ContactRegistry.sol, src/SafeSend.sol, src/PoisonGuardReactive.sol
  src/smoke/PingOrigin.sol, PingReactive.sol, PingReceiver.sol
  src/mocks/TestUSD.sol, src/mocks/PoisonToken.sol
  test/*.t.sol   script/DeploySmoke.s.sol, DeployBase.s.sol, DeployReactive.s.sol
  scripts/poison.ts, scripts/export-abis.ts
shared/abi/*.json, shared/addresses.json
docs/TASKS.md (progress + build log of problems and fixes), docs/TXS.md (every loop tx hash with explorer links)

## Build order
1. Foundry setup + reactive-lib-omni + OpenZeppelin. Confirm the Lasna RPC.
2. Smoke loop (deploy, fund, fire, record hashes). STOP and report if the callback doesn't arrive within ~1 min.
3. ContactRegistry + SafeSend + tests.
4. PoisonGuardReactive + unit tests (mock SYSTEM where possible).
5. Deploy all, fund, setReactive, export ABIs/addresses.
6. poison.ts -> full loop -> record hashes.
7. NICE items only after 6 works.

## Environment variables (names only; values live in a git-ignored .env)
PRIVATE_KEY (burner testnet wallet only), DEPLOYER_ADDRESS, BASE_SEPOLIA_RPC, LASNA_RPC, BASESCAN_API_KEY (optional), CALLBACK_PROXY_BASE_SEPOLIA, SYSTEM_CONTRACT, REGISTRY_ADDR, SAFESEND_ADDR, REACTIVE_ADDR, TEST_USD_ADDR, POISON_TOKEN_ADDR, MATCH_N
Frontend: none required (injected wallet only, no WalletConnect)

## Security rules
- Testnets and a fresh burner wallet only. Never ask for, print, log or commit a private key or seed phrase. .env must be in .gitignore before the first commit.
- Access control on every state-changing function; checks-effects-interactions; ReentrancyGuard on SafeSend; validate inputs; cap loops (max 20 contacts).
- Tell me clearly whenever something is mocked.

## Demo "done" criteria
- Add a friend with a photo -> run poison.ts -> reactive tx on Lasna -> flagAddress callback on Base Sepolia within seconds -> the lookalike shows red in the app.
- SafeSend to the lookalike reverts; SafeSend to the real friend succeeds.
- All addresses + tx hashes in docs/TXS.md and the README, clickable on the explorers.

## How to work with me
I'm mostly on my phone: give complete files, exact commands one at a time, and short explanations. Commit with clear messages and open PRs into main. Never spend lREACT needlessly: no broadcasting txs unless asked.

## Standing rules (from the owner)
1. Claude may squash-merge its own PRs into main as soon as `forge test`, `npm run build` and `npm run lint` all pass, without waiting. Never force-push to main.
2. Stop and ask first only before: spending testnet funds beyond normal tx gas (buying lREACT, funding contracts, running the poison demo), making the repo public, or deleting anything.
3. After each task, give a short summary: what changed, what's merged, what the owner needs to do (if anything).
4. Deploys happen automatically: every change merged to main deploys to production via Vercel Git (project `safesend`, team `veetor4x`, Root Directory `frontend`, include source files outside the root directory ON). Never deploy inline with `create_deployment`. After a merge, just confirm the Git deployment (source = git, commit = main's latest) is READY and tell the owner the URL. Live site: https://getsafesend.vercel.app (old alias https://safesend-veetor4x.vercel.app still works). Vercel Authentication is off so the site is public.
