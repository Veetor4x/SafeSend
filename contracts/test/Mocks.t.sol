// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test, Vm} from "forge-std/Test.sol";
import {TestUSD} from "../src/mocks/TestUSD.sol";
import {PoisonToken} from "../src/mocks/PoisonToken.sol";

contract MocksTest is Test {
    event Transfer(address indexed from, address indexed to, uint256 value);

    function test_testUSD_mintAndTransfer() public {
        TestUSD usd = new TestUSD();
        assertEq(usd.decimals(), 6);
        usd.mint(address(this), 100e6);
        assertEq(usd.balanceOf(address(this)), 100e6);
        assertEq(usd.totalSupply(), 100e6);
    }

    function test_poison_emitsForgedTransferWithoutMovingBalances() public {
        PoisonToken p = new PoisonToken();
        address fake = makeAddr("lookalike");
        address victim = makeAddr("victim");

        vm.expectEmit(true, true, false, true, address(p));
        emit Transfer(fake, victim, 0);
        p.poison(fake, victim, 0);
    }

    function test_poison_logShapeMatchesErc20Transfer() public {
        PoisonToken p = new PoisonToken();
        address fake = makeAddr("lookalike");
        address victim = makeAddr("victim");
        vm.recordLogs();
        p.poison(fake, victim, 1);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(logs.length, 1);
        assertEq(logs[0].topics.length, 3); // opCode 3 on Reactive
        assertEq(logs[0].topics[0], keccak256("Transfer(address,address,uint256)"));
        assertEq(address(uint160(uint256(logs[0].topics[1]))), fake);
        assertEq(address(uint160(uint256(logs[0].topics[2]))), victim);
    }
}
