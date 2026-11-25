// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test} from "forge-std/Test.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SaveJar} from "../src/SaveJar.sol";
import {TestUSD} from "../src/mocks/TestUSD.sol";

/// @dev Token whose transferFrom reverts / returns false on demand (to prove autoSave never reverts).
contract FlakyToken {
    bool public mode; // false = revert, true = return false
    bool public broken;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function set(address who, uint256 bal) external {
        balanceOf[who] = bal;
    }

    function approve(address s, uint256 v) external returns (bool) {
        allowance[msg.sender][s] = v;
        return true;
    }

    function setBroken(bool b, bool returnFalse) external {
        broken = b;
        mode = returnFalse;
    }

    function transferFrom(address, address, uint256) external view returns (bool) {
        if (broken) {
            if (mode) return false;
            revert("nope");
        }
        return true;
    }
}

contract SaveJarTest is Test {
    address constant PROXY = 0x476F44b11F5C942c58f4c8E3d0300E5710743585;
    address reactive = makeAddr("reactive");
    address admin = makeAddr("admin");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob"); // a friend in alice's crew
    TestUSD usd;
    SaveJar jar;

    event RuleSet(address indexed owner, uint16 percentBps, uint64 lockUntil);
    event Saved(address indexed owner, address indexed from, uint256 amount);
    event Withdrawn(address indexed owner, uint256 amount);

    function setUp() public {
        usd = new TestUSD();
        jar = new SaveJar(IPayable(payable(PROXY)), IERC20(address(usd)), admin);
        vm.prank(admin);
        jar.setReactive(reactive);
        usd.mint(alice, 100e6);
        vm.prank(alice);
        usd.approve(address(jar), type(uint256).max);
    }

    function _save(uint256 received) internal {
        vm.prank(PROXY);
        jar.autoSave(reactive, alice, bob, received);
    }

    // ------------------------------------------------------------------ rules

    function test_setRule_emitsAndStores() public {
        vm.expectEmit(true, false, false, true);
        emit RuleSet(alice, 1000, 0);
        vm.prank(alice);
        jar.setRule(1000, 0);
        (uint16 bps, uint64 lock) = jar.rule(alice);
        assertEq(bps, 1000);
        assertEq(lock, 0);
    }

    function test_setRule_rejectsBadPercent() public {
        vm.startPrank(alice);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.InvalidPercent.selector, uint16(99)));
        jar.setRule(99, 0);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.InvalidPercent.selector, uint16(5001)));
        jar.setRule(5001, 0);
        jar.setRule(100, 0); // min ok
        jar.setRule(5000, 0); // max ok
        jar.setRule(0, 0); // off ok
        vm.stopPrank();
    }

    function test_setRule_lockMustBeFuture() public {
        vm.warp(1000);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.LockInThePast.selector, uint64(1000)));
        jar.setRule(1000, 1000);
    }

    function test_lockCannotBeShortenedOrRemovedWhileRunning() public {
        vm.warp(1000);
        vm.startPrank(alice);
        jar.setRule(1000, 5000);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.LockCannotShorten.selector, uint64(5000), uint64(4000)));
        jar.setRule(1000, 4000);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.LockCannotShorten.selector, uint64(5000), uint64(0)));
        jar.setRule(0, 0); // switching off does not remove the lock
        jar.setRule(0, 5000); // off, lock kept: fine
        jar.setRule(2000, 9000); // extending is fine
        vm.stopPrank();
    }

    function test_lockCanBeChangedAfterExpiry() public {
        vm.warp(1000);
        vm.startPrank(alice);
        jar.setRule(1000, 2000);
        vm.warp(3000);
        jar.setRule(1000, 0);
        vm.stopPrank();
        (, uint64 lock) = jar.rule(alice);
        assertEq(lock, 0);
    }

    // ------------------------------------------------------------------ autoSave

    function test_autoSave_savesPercentage() public {
        vm.prank(alice);
        jar.setRule(1000, 0); // 10%
        vm.expectEmit(true, true, false, true);
        emit Saved(alice, bob, 0.5e6);
        _save(5e6);
        assertEq(jar.savedOf(alice), 0.5e6);
        assertEq(jar.totalSavedEver(alice), 0.5e6);
        assertEq(usd.balanceOf(address(jar)), 0.5e6);
        assertEq(usd.balanceOf(alice), 99.5e6);
    }

    function test_autoSave_authChecks() public {
        vm.prank(alice);
        jar.setRule(1000, 0);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.NotCallbackProxy.selector, bob));
        vm.prank(bob);
        jar.autoSave(reactive, alice, bob, 1e6);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.NotReactive.selector, bob));
        vm.prank(PROXY);
        jar.autoSave(bob, alice, bob, 1e6);
    }

    function test_autoSave_requiresReactiveSet() public {
        SaveJar fresh = new SaveJar(IPayable(payable(PROXY)), IERC20(address(usd)), admin);
        vm.prank(PROXY);
        vm.expectRevert(SaveJar.ReactiveNotSet.selector);
        fresh.autoSave(reactive, alice, bob, 1e6);
    }

    function test_autoSave_ruleOffDoesNothing() public {
        _save(5e6);
        assertEq(jar.savedOf(alice), 0);
        vm.prank(alice);
        jar.setRule(1000, 0);
        vm.prank(alice);
        jar.setRule(0, 0);
        _save(5e6);
        assertEq(jar.savedOf(alice), 0);
    }

    function test_autoSave_cappedByAllowance() public {
        vm.startPrank(alice);
        usd.approve(address(jar), 0.2e6);
        jar.setRule(5000, 0); // 50% of 10 = 5, but only 0.2 approved
        vm.stopPrank();
        _save(10e6);
        assertEq(jar.savedOf(alice), 0.2e6);
    }

    function test_autoSave_cappedByBalance() public {
        address poor = makeAddr("poor");
        usd.mint(poor, 0.1e6);
        vm.startPrank(poor);
        usd.approve(address(jar), type(uint256).max);
        jar.setRule(5000, 0);
        vm.stopPrank();
        vm.prank(PROXY);
        jar.autoSave(reactive, poor, bob, 10e6);
        assertEq(jar.savedOf(poor), 0.1e6);
    }

    function test_autoSave_noAllowanceNoRevert() public {
        vm.startPrank(alice);
        usd.approve(address(jar), 0);
        jar.setRule(1000, 0);
        vm.stopPrank();
        _save(5e6); // must not revert
        assertEq(jar.savedOf(alice), 0);
    }

    function test_autoSave_zeroAndTinyAmountsNoRevert() public {
        vm.prank(alice);
        jar.setRule(100, 0); // 1%
        _save(0);
        _save(99); // 99 * 1% rounds to 0
        assertEq(jar.savedOf(alice), 0);
        vm.prank(PROXY);
        jar.autoSave(reactive, address(0), bob, 1e6);
    }

    function test_autoSave_revertingTokenNeverReverts() public {
        FlakyToken t = new FlakyToken();
        SaveJar j = new SaveJar(IPayable(payable(PROXY)), IERC20(address(t)), admin);
        vm.prank(admin);
        j.setReactive(reactive);
        t.set(alice, 100e6);
        vm.startPrank(alice);
        t.approve(address(j), type(uint256).max);
        j.setRule(1000, 0);
        vm.stopPrank();

        t.setBroken(true, false); // transferFrom reverts
        vm.prank(PROXY);
        j.autoSave(reactive, alice, bob, 10e6);
        assertEq(j.savedOf(alice), 0);

        t.setBroken(true, true); // transferFrom returns false
        vm.prank(PROXY);
        j.autoSave(reactive, alice, bob, 10e6);
        assertEq(j.savedOf(alice), 0);

        t.setBroken(false, false); // works again
        vm.prank(PROXY);
        j.autoSave(reactive, alice, bob, 10e6);
        assertEq(j.savedOf(alice), 1e6);
    }

    function testFuzz_autoSave_neverRevertsAndNeverExceedsPercent(uint256 received, uint16 bps) public {
        bps = uint16(bound(bps, 100, 5000));
        received = bound(received, 0, 1e30);
        vm.prank(alice);
        jar.setRule(bps, 0);
        _save(received);
        assertLe(jar.savedOf(alice), (received * bps) / 10_000);
        assertLe(jar.savedOf(alice), 100e6);
    }

    // ------------------------------------------------------------------ withdraw + lock

    function test_withdraw_noLock() public {
        vm.prank(alice);
        jar.setRule(1000, 0);
        _save(10e6); // 1.0 saved
        vm.expectEmit(true, false, false, true);
        emit Withdrawn(alice, 0.4e6);
        vm.prank(alice);
        jar.withdraw(0.4e6);
        assertEq(jar.savedOf(alice), 0.6e6);
        assertEq(usd.balanceOf(alice), 99e6 + 0.4e6);
        assertEq(jar.totalSavedEver(alice), 1e6); // lifetime total does not go down
    }

    function test_withdraw_blockedUntilLockThenAllowed() public {
        vm.warp(1000);
        vm.prank(alice);
        jar.setRule(1000, 5000);
        _save(10e6);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.StillLocked.selector, uint64(5000)));
        jar.withdraw(0.1e6);
        vm.warp(4999);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.StillLocked.selector, uint64(5000)));
        jar.withdraw(0.1e6);
        vm.warp(5000);
        vm.prank(alice);
        jar.withdraw(1e6);
        assertEq(jar.savedOf(alice), 0);
    }

    function test_withdraw_limitsAndAccess() public {
        vm.prank(alice);
        jar.setRule(1000, 0);
        _save(10e6);
        vm.startPrank(alice);
        vm.expectRevert(SaveJar.ZeroAmount.selector);
        jar.withdraw(0);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.AmountTooLarge.selector, 2e6, 1e6));
        jar.withdraw(2e6);
        vm.stopPrank();
        // someone else cannot touch alice's savings (they only see their own balance)
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(SaveJar.AmountTooLarge.selector, 1e6, 0));
        jar.withdraw(1e6);
    }

    function test_withdraw_stillWorksAfterRuleTurnedOff() public {
        vm.prank(alice);
        jar.setRule(1000, 0);
        _save(10e6);
        vm.startPrank(alice);
        jar.setRule(0, 0);
        jar.withdraw(1e6);
        vm.stopPrank();
        assertEq(jar.savedOf(alice), 0);
    }

    // ------------------------------------------------------------------ admin

    function test_setReactive_onceAndOwnerOnly() public {
        SaveJar fresh = new SaveJar(IPayable(payable(PROXY)), IERC20(address(usd)), admin);
        vm.prank(alice);
        vm.expectRevert();
        fresh.setReactive(reactive);
        vm.startPrank(admin);
        vm.expectRevert(SaveJar.ZeroAddress.selector);
        fresh.setReactive(address(0));
        fresh.setReactive(reactive);
        vm.expectRevert(SaveJar.ReactiveAlreadySet.selector);
        fresh.setReactive(reactive);
        vm.stopPrank();
    }

    function test_constructor_zeroToken() public {
        vm.expectRevert(SaveJar.ZeroAddress.selector);
        new SaveJar(IPayable(payable(PROXY)), IERC20(address(0)), admin);
    }

    function test_receiveEth() public {
        vm.deal(address(this), 1 ether);
        (bool ok,) = address(jar).call{value: 0.001 ether}("");
        assertTrue(ok);
        assertEq(address(jar).balance, 0.001 ether);
    }
}
