// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Script, console} from "forge-std/Script.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SaveJar} from "../src/SaveJar.sol";
import {PiggyJarReactive} from "../src/PiggyJarReactive.sol";

/// Piggy Jar deploy. Order:
///   1. forge script script/DeployJar.s.sol --sig "base()"      --rpc-url $BASE_SEPOLIA_RPC --broadcast   (SaveJar + ETH for callbacks)
///   2. forge script script/DeployJar.s.sol --sig "lasna()"     --rpc-url $LASNA_RPC --broadcast --with-gas-price 100000000000 --priority-gas-price 1000000000 --gas-estimate-multiplier 110
///   3. forge script script/DeployJar.s.sol --sig "link()"      --rpc-url $BASE_SEPOLIA_RPC --broadcast   (SaveJar.setReactive)
/// Env: PRIVATE_KEY (never logged), CALLBACK_PROXY_BASE_SEPOLIA, TEST_USD_ADDR, REGISTRY_ADDR, JAR_ADDR, PIGGY_REACTIVE_ADDR.
contract DeployJar is Script {
    uint256 constant BASE_SEPOLIA = 84532;
    uint256 constant JAR_FUNDING = 0.0002 ether; // pays for callbacks (billed to the jar)

    function base() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);
        SaveJar jar = new SaveJar(IPayable(payable(vm.envAddress("CALLBACK_PROXY_BASE_SEPOLIA"))), IERC20(vm.envAddress("TEST_USD_ADDR")), vm.addr(pk));
        (bool ok,) = address(jar).call{value: vm.envOr("JAR_FUNDING_WEI", JAR_FUNDING)}("");
        require(ok, "fund jar failed");
        vm.stopBroadcast();
        console.log("JAR_ADDR =", address(jar));
    }

    function lasna() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        uint256 funding = vm.envOr("PIGGY_FUNDING_WEI", uint256(0));
        vm.startBroadcast(pk);
        PiggyJarReactive r = new PiggyJarReactive{value: funding}(
            vm.envAddress("JAR_ADDR"), vm.envAddress("REGISTRY_ADDR"), vm.envAddress("TEST_USD_ADDR"), BASE_SEPOLIA
        );
        vm.stopBroadcast();
        console.log("PIGGY_REACTIVE_ADDR =", address(r));
    }

    function link() external {
        vm.startBroadcast(vm.envUint("PRIVATE_KEY"));
        SaveJar(payable(vm.envAddress("JAR_ADDR"))).setReactive(vm.envAddress("PIGGY_REACTIVE_ADDR"));
        vm.stopBroadcast();
    }
}
