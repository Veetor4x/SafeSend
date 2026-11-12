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

---

## Main deployment (ContactRegistry + SafeSend + PoisonGuardReactive)

Deployed with `DeployBase.s.sol` / `DeployReactive.s.sol`. The poison demo has NOT been run yet.

### Addresses

| Contract | Chain | Address |
|---|---|---|
| ContactRegistry | Base Sepolia | [0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc](https://sepolia.basescan.org/address/0x42D0f96E8FC5e3252D5BEb1Dc475A8955816b6Fc) |
| SafeSend | Base Sepolia | [0x4515f485E84657fB10A9F5ddeBE63DcFa9AdDf1E](https://sepolia.basescan.org/address/0x4515f485E84657fB10A9F5ddeBE63DcFa9AdDf1E) |
| TestUSD (mock, open mint) | Base Sepolia | [0x65E8044a1cf1735930A55f99dAB10ccF75df9f28](https://sepolia.basescan.org/address/0x65E8044a1cf1735930A55f99dAB10ccF75df9f28) |
| PoisonToken (mock, forged Transfer) | Base Sepolia | [0xf408331A5f1c4D57565b2f262cfC546bF0EE6877](https://sepolia.basescan.org/address/0xf408331A5f1c4D57565b2f262cfC546bF0EE6877) |
| PoisonGuardReactive (N = 4) | Lasna | [0xB627ed34419055DF5Eba71930a4250CcF40ba818](https://lasna.reactscan.net/address/0xB627ed34419055DF5Eba71930a4250CcF40ba818) |

Callback proxy (Base Sepolia): `0x476F44b11F5C942c58f4c8E3d0300E5710743585`. Lasna SYSTEM: `0x8888888888888888888888888888888888888888`.
Wiring checked on chain: `registry.reactive() == PoisonGuardReactive`, `PoisonGuardReactive.registry() == ContactRegistry`, `originChainId == 84532`, `matchN == 4`, DUST rule off.

### Deployment txs

| Step | Chain | Tx |
|---|---|---|
| lREACT faucet `request()` (0.0011 ETH -> 0.11 lREACT) | Base Sepolia | [0xacb7e903…8c14](https://sepolia.basescan.org/tx/0xacb7e903e2aa237825884e34115ab59383936c793d39bef8bd42164e468d8c14) |
| Deploy ContactRegistry | Base Sepolia | [0xb52f1517…2fd5](https://sepolia.basescan.org/tx/0xb52f151712c33ed371c5a8713c4521576599f5664cfdb9539f1154dd34c22fd5) |
| Deploy SafeSend | Base Sepolia | [0xfbad51e1…4c1d](https://sepolia.basescan.org/tx/0xfbad51e173053f7f4e2725e8ef7efd3555136d1205a0ee4d1dce83d65ceb4c1d) |
| Deploy TestUSD | Base Sepolia | [0xd23c1bfb…bf0b](https://sepolia.basescan.org/tx/0xd23c1bfb65b9bb61b8fee6be2b8173b16fecd4a4f28c9df35d15925d53c7bf0b) |
| Deploy PoisonToken | Base Sepolia | [0x7d7c582a…ebb3](https://sepolia.basescan.org/tx/0x7d7c582a6e78c44a6fa14b2c22a14a5174f3d41e6698020e1191c48f6fb4ebb3) |
| Fund ContactRegistry (0.0002 ETH for callback billing) | Base Sepolia | [0x49783a52…7269](https://sepolia.basescan.org/tx/0x49783a52639b9955b5bcf0241853559860bc07c6649b5d025a846bc7cf5e7269) |
| Deploy PoisonGuardReactive (subscribes to ContactAdded/Removed) | Lasna | [0x2f41da98…a043](https://lasna.reactscan.net/tx/0x2f41da983ab1497e631ca0ba88be6f9189d955756211d5e36c8f6b47a461a043) |
| Fund PoisonGuardReactive (0.1 lREACT) | Lasna | [0x7f483026…7cd0](https://lasna.reactscan.net/tx/0x7f4830263d70f49053c71e088eb03193a41ff976c565bc363a786b1ee7ec7cd0) |
| `ContactRegistry.setReactive(PoisonGuardReactive)` | Base Sepolia | [0x6726525c…e2e4](https://sepolia.basescan.org/tx/0x6726525c5e43402d7362f6bac44c7a771c972e7ddd97732c5181420344dbe2e4) |

### Costs actually paid
- Lasna: PoisonGuardReactive deploy 0.1549 lREACT (about 1.55M gas at 100 gwei), funded with 0.1 lREACT. Deployer has about 0.0019 lREACT left.
- Base Sepolia: gas for the 4 deploys + setReactive about 0.00003 ETH, registry funded with 0.0002 ETH. Deployer has about 0.00018 ETH left.
