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
