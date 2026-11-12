// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test, Vm} from "forge-std/Test.sol";
import {IReactive} from "reactive-lib-omni/interfaces/IReactive.sol";
import {ISystemContract} from "reactive-lib-omni/interfaces/ISystemContract.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {PoisonGuardReactive} from "../src/PoisonGuardReactive.sol";
import {ContactRegistry} from "../src/ContactRegistry.sol";
import {PoisonToken} from "../src/mocks/PoisonToken.sol";
import {MockSystem} from "./mocks/MockSystem.sol";

contract PoisonGuardReactiveTest is Test {
    address constant SYSTEM = 0x8888888888888888888888888888888888888888;
    address constant PROXY = 0x476F44b11F5C942c58f4c8E3d0300E5710743585;
    uint256 constant ORIGIN = 84532;
    uint256 constant IGNORE = 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;
    uint8 constant N = 4;

    MockSystem sys;
    PoisonGuardReactive guard;
    address registry = makeAddr("registry");
    address token = makeAddr("token");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address friend = makeAddr("friend");
    address friend2 = makeAddr("friend2");

    uint256 ADDED;
    uint256 REMOVED;
    uint256 TRANSFER;

    function setUp() public {
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        guard = new PoisonGuardReactive(registry, ORIGIN, N);
        ADDED = guard.CONTACT_ADDED_TOPIC0();
        REMOVED = guard.CONTACT_REMOVED_TOPIC0();
        TRANSFER = guard.TRANSFER_TOPIC0();
    }

    // ------------------------------------------------------------------ helpers

    function _log(uint256 opCode, address emitter, uint256 t0, uint256 t1, uint256 t2, bytes memory data)
        internal
        pure
        returns (IReactive.LogRecord memory)
    {
        return IReactive.LogRecord({
            chainId: ORIGIN,
            contractAddress: emitter,
            topic0: t0,
            topic1: t1,
            topic2: t2,
            topic3: 0,
            data: data,
            blockNumber: 1,
            opCode: opCode,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
    }

    function _react(IReactive.LogRecord memory l) internal {
        vm.prank(SYSTEM);
        guard.react(l);
    }

    function _add(address owner, address contact_) internal {
        _react(_log(3, registry, ADDED, uint256(uint160(owner)), uint256(uint160(contact_)), ""));
    }

    function _remove(address owner, address contact_) internal {
        _react(_log(3, registry, REMOVED, uint256(uint160(owner)), uint256(uint160(contact_)), ""));
    }

    function _transfer(address from, address to, uint256 amount) internal {
        _react(
            _log(3, token, TRANSFER, uint256(uint160(from)), uint256(uint160(to)), abi.encode(amount))
        );
    }

    /// @dev Address sharing the first n and last n hex chars with `c` but with a different middle.
    function _lookalikeOf(address c, uint8 n, string memory seed) internal pure returns (address) {
        uint256 bits = uint256(n) * 4;
        uint160 lo = uint160((uint256(1) << bits) - 1);
        uint160 hi = lo << uint160(160 - bits);
        uint160 mid = uint160(uint256(keccak256(bytes(seed)))) & ~(hi | lo);
        address out = address(((uint160(c) & (hi | lo)) | mid));
        require(out != c, "test helper: identical");
        return out;
    }

    function _decodeFlagCallback(uint256 i)
        internal
        view
        returns (ISystemContract.CallbackConfiguration_V_1_0 memory cfg, address first, address owner, address s, uint8 r)
    {
        cfg = sys.callbackAt(i);
        require(bytes4(cfg.payload) == ContactRegistry.flagAddress.selector, "selector");
        bytes memory args = new bytes(cfg.payload.length - 4);
        for (uint256 k; k < args.length; k++) {
            args[k] = cfg.payload[k + 4];
        }
        (first, owner, s, r) = abi.decode(args, (address, address, address, uint8));
    }

    // ------------------------------------------------------------------ constructor / subscriptions

    function test_constructor_subscribesToRegistryEvents() public view {
        assertEq(sys.subsLength(), 2);
        (uint256 c0, address t0, uint256 a0, uint256 a1, uint256 a2, uint256 a3) = sys.subs(0);
        assertEq(c0, ORIGIN);
        assertEq(t0, registry);
        assertEq(a0, ADDED);
        assertEq(a1, IGNORE);
        assertEq(a2, IGNORE);
        assertEq(a3, IGNORE);
        (,, uint256 b0,,,) = sys.subs(1);
        assertEq(b0, REMOVED);
    }

    function test_constructor_validation() public {
        vm.expectRevert(PoisonGuardReactive.ZeroRegistry.selector);
        new PoisonGuardReactive(address(0), ORIGIN, N);
        vm.expectRevert(abi.encodeWithSelector(PoisonGuardReactive.InvalidN.selector, uint8(0)));
        new PoisonGuardReactive(registry, ORIGIN, 0);
        vm.expectRevert(abi.encodeWithSelector(PoisonGuardReactive.InvalidN.selector, uint8(21)));
        new PoisonGuardReactive(registry, ORIGIN, 21);
    }

    function test_constructor_isPayableAndOwnedByDeployer() public {
        PoisonGuardReactive g = new PoisonGuardReactive{value: 1 ether}(registry, ORIGIN, N);
        assertEq(address(g).balance, 1 ether);
        assertEq(g.owner(), address(this));
    }

    function test_firstContact_subscribesIncomingAndOutgoing() public {
        _add(alice, friend);
        assertTrue(guard.watched(alice));
        assertEq(sys.subsLength(), 4);

        uint256 o = uint256(uint160(alice));
        (uint256 c2, address t2, uint256 x0, uint256 x1, uint256 x2, uint256 x3) = sys.subs(2);
        assertEq(c2, ORIGIN);
        assertEq(t2, address(0)); // any token contract
        assertEq(x0, TRANSFER);
        assertEq(x1, IGNORE);
        assertEq(x2, o); // incoming: topic2 = owner
        assertEq(x3, IGNORE);
        (,, uint256 y0, uint256 y1, uint256 y2, uint256 y3) = sys.subs(3);
        assertEq(y0, TRANSFER);
        assertEq(y1, o); // outgoing: topic1 = owner
        assertEq(y2, IGNORE);
        assertEq(y3, IGNORE);
    }

    function test_secondContact_doesNotResubscribe() public {
        _add(alice, friend);
        _add(alice, friend2);
        assertEq(sys.subsLength(), 4);
        assertEq(guard.getMirroredContacts(alice).length, 2);
        _add(bob, friend); // a different owner gets their own subscriptions
        assertEq(sys.subsLength(), 6);
    }

    // ------------------------------------------------------------------ detection

    function test_lookalike_incoming_isFlaggedViaCallback() public {
        _add(alice, friend);
        address fake = _lookalikeOf(friend, N, "a");

        vm.expectEmit(true, true, false, true, address(guard));
        emit PoisonGuardReactive.FlagRequested(alice, fake, 1);
        _transfer(fake, alice, 0);

        assertEq(sys.callbacksLength(), 1);
        (ISystemContract.CallbackConfiguration_V_1_0 memory cfg, address first, address owner, address s, uint8 r) =
            _decodeFlagCallback(0);
        assertEq(cfg.chainId, ORIGIN);
        assertEq(cfg.recipient, registry);
        assertEq(cfg.gasLimit, guard.callbackGasLimit());
        assertEq(first, address(0)); // Reactive overwrites this with our address
        assertEq(owner, alice);
        assertEq(s, fake);
        assertEq(r, 1);
        assertTrue(guard.flagRequested(alice, fake));
    }

    function test_lookalike_outgoing_isFlaggedViaCallback() public {
        _add(alice, friend);
        address fake = _lookalikeOf(friend, N, "out");
        _transfer(alice, fake, 5e6); // alice was tricked into paying the fake

        assertEq(sys.callbacksLength(), 1);
        (,, address owner, address s, uint8 r) = _decodeFlagCallback(0);
        assertEq(owner, alice);
        assertEq(s, fake);
        assertEq(r, 1);
    }

    function test_exactContact_isIgnored() public {
        _add(alice, friend);
        _transfer(friend, alice, 1e6);
        _transfer(alice, friend, 1e6);
        assertEq(sys.callbacksLength(), 0);
    }

    function test_nonLookalike_isIgnored() public {
        _add(alice, friend);
        _transfer(makeAddr("random"), alice, 1e6);
        // only the prefix matches
        address onlyPrefix = address(uint160(friend) ^ uint160(0xFFFF));
        // only the suffix matches
        address onlySuffix = address(uint160(friend) ^ (uint160(0xFFFF) << 144));
        assertTrue(guard.isLookalike(alice, _lookalikeOf(friend, N, "x")));
        assertFalse(guard.isLookalike(alice, onlyPrefix));
        assertFalse(guard.isLookalike(alice, onlySuffix));
        _transfer(onlyPrefix, alice, 1e6);
        _transfer(onlySuffix, alice, 1e6);
        assertEq(sys.callbacksLength(), 0);
    }

    function test_erc721Transfer_fourTopics_isIgnored() public {
        _add(alice, friend);
        address fake = _lookalikeOf(friend, N, "nft");
        IReactive.LogRecord memory l =
            _log(4, token, TRANSFER, uint256(uint160(fake)), uint256(uint160(alice)), "");
        l.topic3 = 77; // tokenId
        _react(l);
        assertEq(sys.callbacksLength(), 0);
        assertFalse(guard.flagRequested(alice, fake));
    }

    function test_removedContact_noLongerProtects() public {
        _add(alice, friend);
        _add(alice, friend2);
        address fakeOfFriend = _lookalikeOf(friend, N, "f1");
        address fakeOfFriend2 = _lookalikeOf(friend2, N, "f2");

        _remove(alice, friend);
        assertFalse(guard.isMirroredContact(alice, friend));
        assertTrue(guard.watched(alice)); // still has friend2
        assertEq(sys.unsubsLength(), 0);

        _transfer(fakeOfFriend, alice, 0); // friend is gone: no longer a reference
        assertEq(sys.callbacksLength(), 0);
        _transfer(fakeOfFriend2, alice, 0); // friend2 still protects
        assertEq(sys.callbacksLength(), 1);
    }

    function test_lastContactRemoved_unsubscribesExactly_andStopsWatching() public {
        _add(alice, friend);
        _remove(alice, friend);
        assertFalse(guard.watched(alice));
        assertEq(sys.unsubsLength(), 2);

        uint256 o = uint256(uint160(alice));
        (uint256 c, address t, uint256 a0, uint256 a1, uint256 a2, uint256 a3) = sys.unsubs(0);
        assertEq(c, ORIGIN);
        assertEq(t, address(0));
        assertEq(a0, TRANSFER);
        assertEq(a1, IGNORE);
        assertEq(a2, o);
        assertEq(a3, IGNORE);
        (,, uint256 b0, uint256 b1, uint256 b2, uint256 b3) = sys.unsubs(1);
        assertEq(b0, TRANSFER);
        assertEq(b1, o);
        assertEq(b2, IGNORE);
        assertEq(b3, IGNORE);

        // a stray transfer that still arrives is ignored
        address fake = _lookalikeOf(friend, N, "stale");
        _transfer(fake, alice, 0);
        assertEq(sys.callbacksLength(), 0);

        // re-adding starts watching again
        _add(alice, friend);
        assertTrue(guard.watched(alice));
        assertEq(sys.subsLength(), 6);
    }

    function test_duplicateSuspect_flaggedOnlyOnce() public {
        _add(alice, friend);
        address fake = _lookalikeOf(friend, N, "dup");
        _transfer(fake, alice, 0);
        _transfer(fake, alice, 1);
        _transfer(alice, fake, 1);
        assertEq(sys.callbacksLength(), 1);

        // the same suspect against another owner is a separate flag
        _add(bob, friend);
        _transfer(fake, bob, 0);
        assertEq(sys.callbacksLength(), 2);
        (,, address owner,,) = _decodeFlagCallback(1);
        assertEq(owner, bob);
    }

    function test_transferBetweenTwoWatchedOwners_evaluatesEachSideIndependently() public {
        _add(alice, friend);
        // bob's contact looks like alice's address, so from BOB's view alice is a lookalike.
        _add(bob, _lookalikeOf(alice, N, "bobs-contact"));

        _transfer(alice, bob, 1e6);

        assertEq(sys.callbacksLength(), 1);
        (,, address owner, address suspect, uint8 r) = _decodeFlagCallback(0);
        assertEq(owner, bob);
        assertEq(suspect, alice);
        assertEq(r, 1);
        assertFalse(guard.flagRequested(alice, bob)); // alice's side found nothing
    }

    // ------------------------------------------------------------------ N config

    function test_matchN_changesSensitivity() public {
        _add(alice, friend);
        address lookalike3 = _lookalikeOf(friend, 3, "n3");
        if (guard.isLookalike(alice, lookalike3)) {
            // vanishingly unlikely: chars 4 also happen to match; force a difference
            lookalike3 = address(uint160(lookalike3) ^ (uint160(0xF) << 148));
        }
        assertFalse(guard.isLookalike(alice, lookalike3)); // N = 4
        guard.setMatchN(3);
        assertTrue(guard.isLookalike(alice, lookalike3));
        _transfer(lookalike3, alice, 0);
        assertEq(sys.callbacksLength(), 1);
    }

    function testFuzz_anyAddressSharingPrefixAndSuffix_isLookalike(bytes32 seed, uint8 nRaw) public {
        uint8 n = uint8(bound(nRaw, 1, 19));
        guard.setMatchN(n);
        _add(alice, friend);
        uint256 bits = uint256(n) * 4;
        uint160 lo = uint160((uint256(1) << bits) - 1);
        uint160 hi = lo << uint160(160 - bits);
        address s = address((uint160(friend) & (hi | lo)) | (uint160(uint256(seed)) & ~(hi | lo)));
        vm.assume(s != friend);
        assertTrue(guard.isLookalike(alice, s));
    }

    // ------------------------------------------------------------------ DUST (off by default)

    function test_dust_offByDefault() public {
        _add(alice, friend);
        _transfer(makeAddr("spammer"), alice, 0);
        assertEq(sys.callbacksLength(), 0);
    }

    function test_dust_enabled_flagsSmallIncomingFromNonContact() public {
        _add(alice, friend);
        guard.setDustConfig(true, 100);
        address spammer = makeAddr("spammer");

        _transfer(spammer, alice, 101); // above threshold
        assertEq(sys.callbacksLength(), 0);
        _transfer(spammer, alice, 100);
        assertEq(sys.callbacksLength(), 1);
        (,,, address s, uint8 r) = _decodeFlagCallback(0);
        assertEq(s, spammer);
        assertEq(r, 2);
    }

    function test_dust_enabled_ignoresOutgoingAndContacts_andLookalikeWinsReason() public {
        _add(alice, friend);
        guard.setDustConfig(true, 100);
        _transfer(alice, makeAddr("shop"), 1); // outgoing small payment is not dust
        _transfer(friend, alice, 1); // contact
        assertEq(sys.callbacksLength(), 0);

        _transfer(_lookalikeOf(friend, N, "dl"), alice, 0); // both rules match: LOOKALIKE
        (,,,, uint8 r) = _decodeFlagCallback(0);
        assertEq(r, 1);
    }

    // ------------------------------------------------------------------ robustness (never revert, never bill a revert)

    function test_react_onlySystem() public {
        IReactive.LogRecord memory l = _log(3, registry, ADDED, uint256(uint160(alice)), uint256(uint160(friend)), "");
        vm.expectRevert();
        guard.react(l);
    }

    function test_react_ignoresWrongChainWrongEmitterWrongTopic() public {
        IReactive.LogRecord memory l =
            _log(3, registry, ADDED, uint256(uint160(alice)), uint256(uint160(friend)), "");
        l.chainId = 1;
        _react(l);
        assertFalse(guard.watched(alice));

        // a fake ContactAdded from some other contract must not create a mirror
        _react(_log(3, makeAddr("evil"), ADDED, uint256(uint160(alice)), uint256(uint160(friend)), ""));
        assertFalse(guard.watched(alice));

        // unknown topic0 from the registry
        _react(_log(3, registry, 123, uint256(uint160(alice)), uint256(uint160(friend)), ""));
        assertFalse(guard.watched(alice));
        assertEq(sys.subsLength(), 2);
    }

    function test_react_wrongOpCodeIgnored() public {
        _react(_log(2, registry, ADDED, uint256(uint160(alice)), uint256(uint160(friend)), ""));
        _react(_log(4, registry, ADDED, uint256(uint160(alice)), uint256(uint160(friend)), ""));
        assertFalse(guard.watched(alice));
    }

    function test_react_dirtyTopicBitsAreIgnored() public {
        _add(alice, friend);
        address fake = _lookalikeOf(friend, N, "dirty");
        // upper bits set in the `from` topic: not a real address-typed indexed arg
        _react(_log(3, token, TRANSFER, uint256(uint160(fake)) | (1 << 200), uint256(uint160(alice)), abi.encode(0)));
        assertEq(sys.callbacksLength(), 0);
        // and a dirty ContactAdded does not mirror
        _react(_log(3, registry, ADDED, uint256(uint160(bob)) | (1 << 255), uint256(uint160(friend)), ""));
        assertFalse(guard.watched(bob));
    }

    function test_react_mintsBurnsSelfAndUnwatchedOwnersIgnored() public {
        _add(alice, friend);
        _transfer(address(0), alice, 1e6); // mint
        _transfer(alice, address(0), 1e6); // burn
        _transfer(alice, alice, 1e6); // self
        address fake = _lookalikeOf(friend, N, "unw");
        _transfer(fake, makeAddr("someoneElse"), 0); // recipient is not watched
        assertEq(sys.callbacksLength(), 0);
    }

    function test_react_malformedAmountDataStillChecksLookalike() public {
        _add(alice, friend);
        address fake = _lookalikeOf(friend, N, "bad");
        _react(_log(3, token, TRANSFER, uint256(uint160(fake)), uint256(uint160(alice)), hex"01"));
        assertEq(sys.callbacksLength(), 1);
    }

    function test_mirror_ignoresDuplicateAddsAndUnknownRemoves_andCapsAt20() public {
        _add(alice, friend);
        _add(alice, friend); // duplicate
        assertEq(guard.getMirroredContacts(alice).length, 1);
        assertEq(sys.subsLength(), 4);
        _remove(alice, friend2); // unknown
        assertEq(guard.getMirroredContacts(alice).length, 1);

        for (uint256 i; i < 25; i++) {
            _add(bob, address(uint160(0x5000 + i)));
        }
        assertEq(guard.getMirroredContacts(bob).length, 20);
    }

    function test_mirror_swapAndPopKeepsListCorrect() public {
        address a = address(0xA1);
        address b = address(0xB2);
        address c = address(0xC3);
        _add(alice, a);
        _add(alice, b);
        _add(alice, c);
        _remove(alice, a);
        address[] memory list = guard.getMirroredContacts(alice);
        assertEq(list.length, 2);
        assertTrue(guard.isMirroredContact(alice, b) && guard.isMirroredContact(alice, c));
        assertFalse(guard.isMirroredContact(alice, a));
    }

    // ------------------------------------------------------------------ owner-only setters

    function test_setters_onlyOwner() public {
        vm.startPrank(alice);
        vm.expectRevert();
        guard.setMatchN(3);
        vm.expectRevert();
        guard.setDustConfig(true, 1);
        vm.expectRevert();
        guard.setCallbackGasLimit(1);
        vm.stopPrank();

        guard.setMatchN(3);
        guard.setDustConfig(true, 5);
        guard.setCallbackGasLimit(123_456);
        assertEq(guard.matchN(), 3);
        assertTrue(guard.dustEnabled());
        assertEq(guard.dustThreshold(), 5);
        assertEq(guard.callbackGasLimit(), 123_456);
    }

    function test_setMatchN_validation() public {
        vm.expectRevert(abi.encodeWithSelector(PoisonGuardReactive.InvalidN.selector, uint8(0)));
        guard.setMatchN(0);
        vm.expectRevert(abi.encodeWithSelector(PoisonGuardReactive.InvalidN.selector, uint8(21)));
        guard.setMatchN(21);
    }

    function test_coverDebt_paysSystem() public {
        vm.deal(address(guard), 1 ether);
        MockSystem(payable(SYSTEM)).setDebt(address(guard), 0.3 ether);
        guard.coverDebt();
        assertEq(address(guard).balance, 0.7 ether);
        assertEq(SYSTEM.balance, 0.3 ether);
    }

    // ------------------------------------------------------------------ end to end against the REAL registry + PoisonToken

    function _toRecord(Vm.Log memory l) internal pure returns (IReactive.LogRecord memory) {
        return IReactive.LogRecord({
            chainId: ORIGIN,
            contractAddress: l.emitter,
            topic0: uint256(l.topics[0]),
            topic1: l.topics.length > 1 ? uint256(l.topics[1]) : 0,
            topic2: l.topics.length > 2 ? uint256(l.topics[2]) : 0,
            topic3: l.topics.length > 3 ? uint256(l.topics[3]) : 0,
            data: l.data,
            blockNumber: 1,
            opCode: l.topics.length,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
    }

    function test_e2e_realRegistryLogs_flagLookalike_andSendIsBlocked() public {
        address admin = makeAddr("admin");
        ContactRegistry reg = new ContactRegistry(IPayable(payable(PROXY)), admin);
        PoisonGuardReactive g = new PoisonGuardReactive(address(reg), ORIGIN, N);
        vm.prank(admin);
        reg.setReactive(address(g));
        PoisonToken poison = new PoisonToken();

        // 1) alice adds a friend on the registry; feed the REAL ContactAdded log to the reactive contract
        vm.recordLogs();
        vm.prank(alice);
        reg.addContact(friend, "Ada", "ipfs://ada");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(logs.length, 1);
        vm.prank(SYSTEM);
        g.react(_toRecord(logs[0]));
        assertTrue(g.watched(alice));

        // 2) the scammer's forged Transfer from a lookalike arrives; feed the REAL PoisonToken log
        address fake = _lookalikeOf(friend, N, "e2e");
        vm.recordLogs();
        poison.poison(fake, alice, 0);
        logs = vm.getRecordedLogs();
        uint256 before = sys.callbacksLength();
        vm.prank(SYSTEM);
        g.react(_toRecord(logs[0]));
        assertEq(sys.callbacksLength(), before + 1);

        // 3) execute the requested callback against the real registry exactly as the proxy would
        //    (Reactive overwrites the first argument with the reactive contract's address)
        ISystemContract.CallbackConfiguration_V_1_0 memory cfg = sys.callbackAt(sys.callbacksLength() - 1);
        assertEq(cfg.recipient, address(reg));
        bytes memory payload = cfg.payload;
        // write the guard address into the first argument slot
        address guardAddr = address(g);
        assembly {
            mstore(add(payload, 36), guardAddr)
        }
        vm.prank(PROXY);
        (bool ok,) = address(reg).call(payload);
        assertTrue(ok);

        assertTrue(reg.isFlagged(alice, fake));
        assertEq(reg.flagReason(alice, fake), 1);
        assertFalse(reg.isFlagged(alice, friend));
        assertTrue(reg.isVerifiedContact(alice, friend));
    }
}
