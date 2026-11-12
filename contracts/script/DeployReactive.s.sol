// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Script, console} from "forge-std/Script.sol";
import {PoisonGuardReactive} from "../src/PoisonGuardReactive.sol";

/// @notice Lasna half of the full deploy (run after DeployBase.deploy; see that file for the order).
/// Env: PRIVATE_KEY (never logged), REGISTRY_ADDR, optional MATCH_N (default 4).
contract DeployReactive is Script {
    uint256 constant BASE_SEPOLIA = 84532;
    /// @dev lREACT sent to the reactive contract to pay for reactive transactions. Each reactive tx that
    ///      requests a callback cost ~0.0124 lREACT in the smoke test (0.2 lREACT is roughly 16 of them).
    uint256 constant REACTIVE_FUNDING = 0.2 ether;

    function deploy() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address registry = vm.envAddress("REGISTRY_ADDR");
        uint8 n = uint8(vm.envOr("MATCH_N", uint256(4)));
        vm.startBroadcast(pk);
        PoisonGuardReactive guard = new PoisonGuardReactive{value: REACTIVE_FUNDING}(registry, BASE_SEPOLIA, n);
        vm.stopBroadcast();
        console.log("REACTIVE_ADDR =", address(guard));
    }
}
