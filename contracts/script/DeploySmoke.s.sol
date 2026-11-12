// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Script, console} from "forge-std/Script.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {PingOrigin} from "../src/smoke/PingOrigin.sol";
import {PingReceiver} from "../src/smoke/PingReceiver.sol";
import {PingReactive} from "../src/smoke/PingReactive.sol";

/// @notice Smoke loop deployment. Run the steps IN ORDER (each on its own chain):
///   1. forge script script/DeploySmoke.s.sol --sig "deployBase()"     --rpc-url $BASE_SEPOLIA_RPC --broadcast
///   2. forge script script/DeploySmoke.s.sol --sig "deployReactive()" --rpc-url $LASNA_RPC         --broadcast
///   3. forge script script/DeploySmoke.s.sol --sig "link()"           --rpc-url $BASE_SEPOLIA_RPC --broadcast
///   4. forge script script/DeploySmoke.s.sol --sig "fire()"           --rpc-url $BASE_SEPOLIA_RPC --broadcast
/// Needs env: PRIVATE_KEY (never logged), CALLBACK_PROXY_BASE_SEPOLIA, and after each step the printed addresses
/// as PING_ORIGIN_ADDR / PING_RECEIVER_ADDR / PING_REACTIVE_ADDR.
contract DeploySmoke is Script {
    uint256 constant BASE_SEPOLIA = 84532;

    /// @dev Amount of Base Sepolia ETH sent to the receiver to pay callback debt.
    uint256 constant RECEIVER_FUNDING = 0.0005 ether;
    /// @dev lREACT sent to the reactive contract on Lasna.
    uint256 constant REACTIVE_FUNDING = 0.1 ether;

    function deployBase() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address proxy = vm.envAddress("CALLBACK_PROXY_BASE_SEPOLIA");
        vm.startBroadcast(pk);
        PingOrigin origin = new PingOrigin();
        PingReceiver receiver = new PingReceiver(IPayable(payable(proxy)));
        (bool ok,) = address(receiver).call{value: RECEIVER_FUNDING}("");
        require(ok, "fund receiver failed");
        vm.stopBroadcast();
        console.log("PING_ORIGIN_ADDR   =", address(origin));
        console.log("PING_RECEIVER_ADDR =", address(receiver));
    }

    function deployReactive() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address origin = vm.envAddress("PING_ORIGIN_ADDR");
        address receiver = vm.envAddress("PING_RECEIVER_ADDR");
        vm.startBroadcast(pk);
        PingReactive reactive = new PingReactive{value: REACTIVE_FUNDING}(BASE_SEPOLIA, origin, BASE_SEPOLIA, receiver);
        vm.stopBroadcast();
        console.log("PING_REACTIVE_ADDR =", address(reactive));
    }

    function link() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        PingReceiver receiver = PingReceiver(payable(vm.envAddress("PING_RECEIVER_ADDR")));
        vm.startBroadcast(pk);
        receiver.setReactive(vm.envAddress("PING_REACTIVE_ADDR"));
        vm.stopBroadcast();
    }

    function fire() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        PingOrigin origin = PingOrigin(vm.envAddress("PING_ORIGIN_ADDR"));
        vm.startBroadcast(pk);
        uint256 id = origin.ping("safesend smoke test");
        vm.stopBroadcast();
        console.log("Ping id", id);
    }
}
