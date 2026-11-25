# Demo notes (public, testnet only)

Everything here is a public testnet address. No keys are stored in the repo.

## Seeded crew (Base Sepolia), owner = deployer `0xd7a193Ae8a09b5BDc7E0888AFa51C20759bd9E68`

| Person | Tag | Address |
|---|---|---|
| Alyx | Teammate | `0x7CCb7eE420Ce9434cc087C5a4CB6EECC4dB0be16` |
| Taiyo | Friend | `0x5aB5f221b49dbE4819Bab22a41BFFb658297745d` |
| Garcia | Employer | `0x2D62066FeEa0D87537111b5796341d9C6B32C6AE` |
| Veetor | Crush | `0xa189d92FD7F2C58aC60700f4A3FF26117c1Df15C` |
| Temmy | Big bro | `0xe50EAE4F99be8420aD71C4f6C630B1e4315dD2b1` |

## The fake Taiyo (SENT: tx 0x71c2267e…b2f5, flagged on the demo wallet)

```
0x5ab5db5941417d8f2657f4ae220d482d5a34745d
```

Same first 4 and last 4 hex characters as Taiyo (`0x5aB5f221b49dbE4819Bab22a41BFFb658297745d`), random middle. It needs no private key: the mock `PoisonToken` forges the Transfer's `from` address, exactly like real fake-token poisoning.

## Fire the fake (costs one react, about 0.012 lREACT on the Reactive guard, plus testnet gas)

```bash
cd contracts
cast send 0xf408331A5f1c4D57565b2f262cfC546bF0EE6877 \
  "poison(address,address,uint256)" 0x5ab5db5941417d8f2657f4ae220d482d5a34745d 0xd7a193Ae8a09b5BDc7E0888AFa51C20759bd9E68 1000000 \
  --private-key $PRIVATE_KEY --rpc-url $BASE_SEPOLIA_RPC
```

Expected: within seconds the app shows "Caught a fake Taiyo!", "Fakes stopped" goes to 1, and pasting the fake in Send shows BLOCKED. Sending to the real Taiyo still works.

## Notes
- Taiyo's own key lived only in a git-ignored file in the build container. If it is gone, the demo still works: Taiyo's address only needs to exist as a contact; only "Taiyo sends you money" needs his key (mint TestUSD from a new wallet instead).
- The guard needs lREACT to react. Check "guard fuel" in the app's Under the hood tab before filming.

## The fake Garcia (saved for the demo video, NOT sent)

```
0x2d628b00863a52c35ee0df2f12c321789d96c6ae
```

Same first 4 (`2d62`) and last 4 (`c6ae`) hex characters as Garcia (`0x2D62066FeEa0D87537111b5796341d9C6B32C6AE`), random middle. Fire it the same way as the fake Taiyo, with this address as the first argument.
