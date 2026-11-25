// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Script, console} from "forge-std/Script.sol";
import {ContactProfiles} from "../src/ContactProfiles.sol";

/// forge script script/DeployProfiles.s.sol --rpc-url $BASE_SEPOLIA_RPC --broadcast   (env: PRIVATE_KEY)
contract DeployProfiles is Script {
    function run() external {
        vm.startBroadcast(vm.envUint("PRIVATE_KEY"));
        ContactProfiles p = new ContactProfiles();
        vm.stopBroadcast();
        console.log("PROFILES_ADDR =", address(p));
    }
}
