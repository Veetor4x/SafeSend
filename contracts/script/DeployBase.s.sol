// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Script, console} from "forge-std/Script.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {ContactRegistry} from "../src/ContactRegistry.sol";
import {SafeSend} from "../src/SafeSend.sol";
import {TestUSD} from "../src/mocks/TestUSD.sol";
import {PoisonToken} from "../src/mocks/PoisonToken.sol";

/// @notice Base Sepolia half of the full deploy. Run IN ORDER:
///   1. forge script script/DeployBase.s.sol --sig "deploy()"     --rpc-url $BASE_SEPOLIA_RPC --broadcast
///   2. forge script script/DeployReactive.s.sol --sig "deploy()" --rpc-url $LASNA_RPC         --broadcast
///   3. forge script script/DeployBase.s.sol --sig "link()"       --rpc-url $BASE_SEPOLIA_RPC --broadcast
/// Env: PRIVATE_KEY (never logged), CALLBACK_PROXY_BASE_SEPOLIA, then REGISTRY_ADDR / REACTIVE_ADDR.
contract DeployBase is Script {
    /// @dev Base Sepolia ETH the registry keeps to pay callback debt (a callback costs ~0.000001-0.000005 ETH).
    uint256 constant REGISTRY_FUNDING = 0.0002 ether;

    function deploy() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address proxy = vm.envAddress("CALLBACK_PROXY_BASE_SEPOLIA");
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);
        ContactRegistry registry = new ContactRegistry(IPayable(payable(proxy)), deployer);
        SafeSend safeSend = new SafeSend(registry);
        TestUSD usd = new TestUSD();
        PoisonToken poison = new PoisonToken();
        (bool ok,) = address(registry).call{value: REGISTRY_FUNDING}("");
        require(ok, "fund registry failed");
        vm.stopBroadcast();
        console.log("REGISTRY_ADDR     =", address(registry));
        console.log("SAFESEND_ADDR     =", address(safeSend));
        console.log("TEST_USD_ADDR     =", address(usd));
        console.log("POISON_TOKEN_ADDR =", address(poison));
    }

    function link() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        ContactRegistry registry = ContactRegistry(payable(vm.envAddress("REGISTRY_ADDR")));
        vm.startBroadcast(pk);
        registry.setReactive(vm.envAddress("REACTIVE_ADDR"));
        vm.stopBroadcast();
    }
}
