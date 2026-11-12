// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Script, console} from "forge-std/Script.sol";
import {PoisonGuardReactive} from "../src/PoisonGuardReactive.sol";

/// @notice Lasna half of the full deploy (run after DeployBase.deploy; see that file for the order).
/// Env: PRIVATE_KEY (never logged), REGISTRY_ADDR, optional MATCH_N (default 4).
contract DeployReactive is Script {
    uint256 constant BASE_SEPOLIA = 84532;
    /// @dev Optional env REACTIVE_FUNDING_WEI: lREACT sent with the constructor (default 0). Funding can also be
    ///      topped up any time with a plain transfer to the reactive contract (it has `receive()`). Each reactive tx
    ///      that requests a callback cost ~0.0124 lREACT in the smoke test.
    function deploy() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address registry = vm.envAddress("REGISTRY_ADDR");
        uint8 n = uint8(vm.envOr("MATCH_N", uint256(4)));
        uint256 funding = vm.envOr("REACTIVE_FUNDING_WEI", uint256(0));
        vm.startBroadcast(pk);
        PoisonGuardReactive guard = new PoisonGuardReactive{value: funding}(registry, BASE_SEPOLIA, n);
        vm.stopBroadcast();
        console.log("REACTIVE_ADDR =", address(guard));
    }
}
