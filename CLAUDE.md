# SafeSend — project brief for Claude and the team

Read this first. It is the shared plan for everyone working in this repo (humans and Claude).

## What we are building

**SafeSend: an anti-scam wallet address book.**

- Users see their friends as **photos/GIFs instead of 0x codes**, and their wallet laid out as a simple animated map.
- To send, they **tap a friend's photo and sign**. No copy-pasting addresses.
- A **Reactive contract watches the user's wallet automatically**. When a scammer sends "dust" from a lookalike address (an *address poisoning* attack: same first/last characters as a real contact), it **flags that address on-chain within ~1 second**.
- The SafeSend contract **refuses to send to flagged addresses** and only sends to verified contacts.

Why it matters: address poisoning is one of crypto's costliest scams (e.g. ~$62M lost by two victims between Dec 2025 and Jan 2026, per Scam Sniffer). Wallet-level protections exist (Trust Wallet, Ledger), but SafeSend is wallet-agnostic and enforced on-chain.

## The hackathon

**Reactive Omni Buildathon** (DoraHacks), track **"Set It and Forget It"**.

- Deadline: **December 5, 2026, 20:00 UTC (21:00 Lagos)**.
- Prize: $2,000 first place, $250 runner-up (paid in REACT).
- Networks allowed for this track: any chain Reactive supports, on mainnet or Lasna testnet. **We use testnets only (free).**
- The judges' key question for this track: *"Is this something you'd actually leave running?"*

### Judging (each scored 1–5, equal weight)
1. **Execution** — reactive transactions and the callbacks they trigger must be visible on-chain. **Without this, the entry is not scored at all.** Top priority.
2. **Integration** — the reactive contract must do real work (detecting and flagging), not be bolted on.
3. **Usefulness** — solves a real user problem.
4. **Craft** — readable code, a working demo, docs someone else can follow.

### Submission needs
- Public repo (this repo must be made **public** and open-source before submitting).
- Deployed contract addresses.
- A few transaction hashes showing the full loop: origin event → reactive contract → callback.
- Demo video **under 3 minutes**.

### Ground rules
- Everything must be built during the event (Nov 5 – Dec 5). Prior work only as a dependency.
- **Base Sepolia produces blocks every 200 ms: use timestamps, never block counts, for any timers, cooldowns or deadlines.**
- Use the current **Reactive Omni** library and docs. Another builder reported the older `reactive-lib` `vmOnly` pattern breaks on Omni — check the docs for the Omni-native base contract and callback format before writing the reactive contract.

## Team and ownership

| Area | Owner | Folder |
|---|---|---|
| Frontend (map, photo contacts, send flow) | Friend (frontend lead) | `/frontend` |
| Contracts + Reactive contract + scripts | Veetor4x | `/contracts` |
| Shared interface (ABIs, addresses) | Both | `/shared` |
| Docs, demo script | Both | `/docs` |

## Architecture (v1)

Chains: **origin + destination = Base Sepolia** (or Unichain Sepolia), **reactive layer = Reactive Lasna testnet**.

1. **`ContactRegistry`** (Base Sepolia)
   - Per-owner contacts: `address`, `label`, `avatarURI`, `verified`.
   - `flagged[owner][address]` with a reason code.
   - Only the owner can add/remove contacts. Only the authorized Reactive callback can flag.
   - Emits `ContactAdded`, `ContactRemoved`, `AddressFlagged`.
2. **`SafeSend`** (Base Sepolia)
   - `send(token, to, amount)` and `sendNative(to)`.
   - Reverts unless `to` is a verified contact of `msg.sender` and not flagged.
3. **`PoisonGuardReactive`** (Lasna)
   - Subscribes to `ContactAdded`/`ContactRemoved` on `ContactRegistry`, keeping a mirror of each user's contacts (prefix/suffix).
   - Subscribes to ERC-20 `Transfer` events (and native dust where possible) **into** watched users.
   - If a sender is **not** a contact but matches a contact's first N and last N hex characters (configurable, e.g. N=4; N=3 for demo vanity generation), or sends zero/near-zero "dust", it emits a callback → `ContactRegistry.flagAddress(owner, sender, reason)`.
4. **Frontend** (`/frontend`)
   - Connect wallet → animated map of the wallet (balances/positions as nodes, contacts as photo avatars).
   - Add contact with photo/GIF (store image URL or IPFS URI as `avatarURI`).
   - Tap a contact → sign → `SafeSend.send(...)`.
   - Show flagged lookalikes with a red warning and the flag transaction link.

## The interface between frontend and contracts

So both sides can work at their own pace:

- ABIs live in `shared/abi/*.json`. Addresses live in `shared/addresses.json`.
- **Until real contracts are deployed, the frontend uses mock data** that follows the shapes below. Swapping to real contracts should only mean filling in `shared/addresses.json`.

```ts
type Contact = { address: `0x${string}`; label: string; avatarURI: string; verified: boolean };
type Flag    = { address: `0x${string}`; reason: 'LOOKALIKE' | 'DUST'; txHash: `0x${string}`; flaggedAt: number };
```

Key calls the frontend needs:
- `ContactRegistry.getContacts(owner) -> Contact[]`
- `ContactRegistry.addContact(address, label, avatarURI)`
- `ContactRegistry.isFlagged(owner, address) -> bool`
- `SafeSend.send(token, to, amount)` / `SafeSend.sendNative(to)` (payable)
- Event `AddressFlagged(owner, address, reason)` for live warnings

## How we work (so different speeds never block each other)

- **Never push directly to `main`.** Work on your branch, merge with a Pull Request.
  - Frontend: `frontend-dev`. Contracts: `contracts-dev`.
- Run `git pull` at the start of every session.
- Keep work inside your own folder; change `/shared` only by agreement (note it in the PR).
- Track tasks as GitHub Issues; one owner per issue.
- `main` must always hold a working version.

## Milestones

| Date (2026) | Goal |
|---|---|
| Nov 16 | Contracts drafted with tests (Foundry). Frontend mock UI with fake contacts and map. |
| Nov 22 | Contracts deployed to testnet; first full loop on-chain: dust transfer → reactive → flag callback. |
| Nov 28 | Frontend wired to real contracts; send flow works end to end. |
| Dec 2 | Polish, docs, run instructions, lookalike demo script. |
| Dec 3 | Record demo video (< 3 min): add friend → scammer sends lookalike dust → auto-flag in ~1s → send blocked → send to real friend succeeds. |
| Dec 4 | Make repo public, collect tx hashes, submit on DoraHacks. Buffer day. |

## Demo script (target)

1. Add a friend as a contact with their photo.
2. Run `scripts/poison.ts`: a lookalike address sends dust to the user.
3. Show the reactive transaction and callback; the lookalike appears flagged in the app within ~1–2 s.
4. Try sending to the lookalike: blocked. Tap the real friend's photo: send succeeds.
5. Show contract addresses and tx hashes.
