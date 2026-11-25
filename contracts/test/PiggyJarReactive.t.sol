// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test} from "forge-std/Test.sol";
import {IReactive} from "reactive-lib-omni/interfaces/IReactive.sol";
import {ISystemContract} from "reactive-lib-omni/interfaces/ISystemContract.sol";
import {PiggyJarReactive} from "../src/PiggyJarReactive.sol";
import {MockSystem} from "./mocks/MockSystem.sol";

contract PiggyJarReactiveTest is Test {
    address constant SYSTEM = 0x8888888888888888888888888888888888888888;
    uint256 constant ORIGIN = 84532;
    uint256 constant IGNORE = 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;

    MockSystem sys;
    PiggyJarReactive pj;
    address jar = makeAddr("jar");
    address registry = makeAddr("registry");
    address token = makeAddr("token");
    address alice = makeAddr("alice");
    address taiyo = makeAddr("taiyo"); // in alice's crew
    address fake = makeAddr("fake");

    uint256 RULE;
    uint256 ADDED;
    uint256 REMOVED;
    uint256 TRANSFER;

    function setUp() public {
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        pj = new PiggyJarReactive(jar, registry, token, ORIGIN);
        RULE = pj.RULE_SET_TOPIC0();
        ADDED = pj.CONTACT_ADDED_TOPIC0();
        REMOVED = pj.CONTACT_REMOVED_TOPIC0();
        TRANSFER = pj.TRANSFER_TOPIC0();
    }

    // ------------------------------------------------------------------ helpers

    function _log(uint256 chain, uint256 opCode, address emitter, uint256 t0, uint256 t1, uint256 t2, bytes memory data)
        internal
        pure
        returns (IReactive.LogRecord memory)
    {
        return IReactive.LogRecord({
            chainId: chain, contractAddress: emitter, topic0: t0, topic1: t1, topic2: t2, topic3: 0, data: data,
            blockNumber: 1, opCode: opCode, blockHash: 0, txHash: 0, logIndex: 0
        });
    }

    function _react(IReactive.LogRecord memory l) internal {
        vm.prank(SYSTEM);
        pj.react(l);
    }

    function _rule(address owner, uint256 bps) internal {
        _react(_log(ORIGIN, 2, jar, RULE, uint256(uint160(owner)), 0, abi.encode(bps, uint256(0))));
    }

    function _crew(address owner, address person, bool add) internal {
        _react(_log(ORIGIN, 3, registry, add ? ADDED : REMOVED, uint256(uint160(owner)), uint256(uint160(person)), ""));
    }

    function _pay(address from, address to, uint256 amount) internal {
        _react(_log(ORIGIN, 3, token, TRANSFER, uint256(uint160(from)), uint256(uint160(to)), abi.encode(amount)));
    }

    // ------------------------------------------------------------------ construction

    function test_constructorSubscribes() public view {
        assertEq(sys.subsLength(), 3);
        (uint256 c, address t, uint256 t0,,,) = sys.subs(0);
        assertEq(c, ORIGIN);
        assertEq(t, jar);
        assertEq(t0, RULE);
        (, t, t0,,,) = sys.subs(1);
        assertEq(t, registry);
        assertEq(t0, ADDED);
        (, t, t0,,,) = sys.subs(2);
        assertEq(t, registry);
        assertEq(t0, REMOVED);
    }

    function test_constructorRejectsZero() public {
        vm.expectRevert(PiggyJarReactive.ZeroAddress.selector);
        new PiggyJarReactive(address(0), registry, token, ORIGIN);
    }

    function test_reactIsSystemOnly() public {
        vm.expectRevert();
        pj.react(_log(ORIGIN, 2, jar, RULE, uint256(uint160(alice)), 0, abi.encode(uint256(1000), uint256(0))));
    }

    // ------------------------------------------------------------------ rule on / off => subscribe / unsubscribe

    function test_ruleOnSubscribesOnlyTokenTransfersToOwner() public {
        _rule(alice, 1000);
        assertTrue(pj.active(alice));
        assertEq(sys.subsLength(), 4);
        (uint256 c, address t, uint256 t0, uint256 t1, uint256 t2, uint256 t3) = sys.subs(3);
        assertEq(c, ORIGIN);
        assertEq(t, token); // only the TestUSD contract, not every token
        assertEq(t0, TRANSFER);
        assertEq(t1, IGNORE);
        assertEq(t2, uint256(uint160(alice)));
        assertEq(t3, IGNORE);
    }

    function test_ruleOnTwiceSubscribesOnce() public {
        _rule(alice, 1000);
        _rule(alice, 2000);
        assertEq(sys.subsLength(), 4);
    }

    function test_ruleOffUnsubscribesWithExactArgs() public {
        _rule(alice, 1000);
        _rule(alice, 0);
        assertFalse(pj.active(alice));
        assertEq(sys.unsubsLength(), 1);
        (uint256 c, address t, uint256 t0, uint256 t1, uint256 t2, uint256 t3) = sys.unsubs(0);
        assertEq(c, ORIGIN);
        assertEq(t, token);
        assertEq(t0, TRANSFER);
        assertEq(t1, IGNORE);
        assertEq(t2, uint256(uint160(alice)));
        assertEq(t3, IGNORE);
    }

    function test_ruleOffWhenNotActiveDoesNothing() public {
        _rule(alice, 0);
        assertEq(sys.unsubsLength(), 0);
    }

    function test_badRuleSetLogsAreIgnored() public {
        _react(_log(ORIGIN, 2, jar, RULE, uint256(uint160(alice)), 0, abi.encode(uint256(1000)))); // short data
        _react(_log(ORIGIN, 2, jar, RULE, uint256(1) << 200, 0, abi.encode(uint256(1000), uint256(0)))); // dirty topic
        _react(_log(ORIGIN, 3, jar, RULE, uint256(uint160(alice)), 0, abi.encode(uint256(1000), uint256(0)))); // wrong opCode
        _react(_log(1, 2, jar, RULE, uint256(uint160(alice)), 0, abi.encode(uint256(1000), uint256(0)))); // wrong chain
        assertFalse(pj.active(alice));
        assertEq(sys.subsLength(), 3);
    }

    // ------------------------------------------------------------------ crew mirror

    function test_crewMirror() public {
        _crew(alice, taiyo, true);
        assertTrue(pj.inCrew(alice, taiyo));
        _crew(alice, taiyo, false);
        assertFalse(pj.inCrew(alice, taiyo));
    }

    function test_crewIgnoresBadLogs() public {
        _react(_log(ORIGIN, 4, registry, ADDED, uint256(uint160(alice)), uint256(uint160(taiyo)), "")); // opCode 4
        _react(_log(ORIGIN, 3, registry, ADDED, uint256(1) << 170, uint256(uint160(taiyo)), "")); // dirty topic
        _react(_log(ORIGIN, 3, registry, ADDED, 0, uint256(uint160(taiyo)), "")); // zero owner
        assertFalse(pj.inCrew(alice, taiyo));
    }

    // ------------------------------------------------------------------ the payment => callback

    function test_paymentFromCrewRequestsAutoSave() public {
        _crew(alice, taiyo, true);
        _rule(alice, 1000);
        _pay(taiyo, alice, 5e6);
        assertEq(sys.callbacksLength(), 1);
        ISystemContract.CallbackConfiguration_V_1_0 memory cb = sys.callbackAt(0);
        assertEq(cb.chainId, ORIGIN);
        assertEq(cb.recipient, jar);
        assertEq(cb.gasLimit, 300_000);
        assertEq(bytes4(cb.payload), bytes4(keccak256("autoSave(address,address,address,uint256)")));
        (address first, address owner, address from, uint256 amt) = abi.decode(_args(cb.payload), (address, address, address, uint256));
        assertEq(first, address(0)); // Reactive overwrites this with the reactive contract's address
        assertEq(owner, alice);
        assertEq(from, taiyo);
        assertEq(amt, 5e6);
    }

    function test_paymentFromFakeOrStrangerIsNeverTouched() public {
        _crew(alice, taiyo, true);
        _rule(alice, 1000);
        _pay(fake, alice, 5e6);
        assertEq(sys.callbacksLength(), 0);
    }

    function test_skipJarMintSelfAndZero() public {
        _crew(alice, taiyo, true);
        _crew(alice, jar, true); // even if the jar were in the crew
        _crew(alice, alice, true);
        _rule(alice, 1000);
        _pay(jar, alice, 1e6); // withdrawal from the jar
        _pay(address(0), alice, 1e6); // mint
        _pay(alice, alice, 1e6); // self transfer
        _pay(taiyo, alice, 0); // zero value
        assertEq(sys.callbacksLength(), 0);
    }

    function test_ruleOffMeansNoCallbacks() public {
        _crew(alice, taiyo, true);
        _pay(taiyo, alice, 5e6); // never turned on
        _rule(alice, 1000);
        _rule(alice, 0);
        _pay(taiyo, alice, 5e6);
        assertEq(sys.callbacksLength(), 0);
    }

    function test_transferIgnoresBadLogs() public {
        _crew(alice, taiyo, true);
        _rule(alice, 1000);
        _react(_log(ORIGIN, 4, token, TRANSFER, uint256(uint160(taiyo)), uint256(uint160(alice)), abi.encode(uint256(5e6)))); // NFT-like
        _react(_log(ORIGIN, 3, token, TRANSFER, uint256(uint160(taiyo)), uint256(uint160(alice)), "")); // no data
        _react(_log(ORIGIN, 3, token, TRANSFER, uint256(1) << 180, uint256(uint160(alice)), abi.encode(uint256(5e6)))); // dirty topic
        _react(_log(ORIGIN, 3, makeAddr("otherToken"), TRANSFER, uint256(uint160(taiyo)), uint256(uint160(alice)), abi.encode(uint256(5e6)))); // other token
        _react(_log(1, 3, token, TRANSFER, uint256(uint160(taiyo)), uint256(uint160(alice)), abi.encode(uint256(5e6)))); // other chain
        assertEq(sys.callbacksLength(), 0);
    }

    // ------------------------------------------------------------------ admin

    function test_seedCrew() public {
        address[] memory list = new address[](2);
        list[0] = taiyo;
        list[1] = address(0);
        pj.seedCrew(alice, list);
        assertTrue(pj.inCrew(alice, taiyo));
        assertFalse(pj.inCrew(alice, address(0)));
    }

    function test_seedCrewOwnerOnlyAndCapped() public {
        address[] memory list = new address[](1);
        list[0] = taiyo;
        vm.prank(alice);
        vm.expectRevert();
        pj.seedCrew(alice, list);
        address[] memory big = new address[](21);
        vm.expectRevert(PiggyJarReactive.TooMany.selector);
        pj.seedCrew(alice, big);
    }

    function test_setCallbackGasLimit() public {
        pj.setCallbackGasLimit(500_000);
        assertEq(pj.callbackGasLimit(), 500_000);
        vm.prank(alice);
        vm.expectRevert();
        pj.setCallbackGasLimit(1);
    }

    function _args(bytes memory payload) internal pure returns (bytes memory out) {
        out = new bytes(payload.length - 4);
        for (uint256 i; i < out.length; ++i) out[i] = payload[i + 4];
    }
}
