// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Script, console} from "forge-std/Script.sol";
import {ContactProfilesV2} from "../src/ContactProfilesV2.sol";

/// forge script script/DeployProfilesV2.s.sol --rpc-url $BASE_SEPOLIA_RPC --broadcast   (env: PRIVATE_KEY)
contract DeployProfilesV2 is Script {
    function run() external {
        vm.startBroadcast(vm.envUint("PRIVATE_KEY"));
        ContactProfilesV2 p = new ContactProfilesV2();
        vm.stopBroadcast();
        console.log("PROFILES_V2_ADDR =", address(p));
    }
}
