// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test, Vm} from "forge-std/Test.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {ContactRegistry} from "../src/ContactRegistry.sol";
import {MockSystem} from "./mocks/MockSystem.sol";

contract ContactRegistryTest is Test {
    address constant PROXY = 0x476F44b11F5C942c58f4c8E3d0300E5710743585;

    ContactRegistry reg;
    address admin = makeAddr("admin");
    address reactive = makeAddr("reactive");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address friend = makeAddr("friend");
    address scammer = makeAddr("scammer");

    event ContactAdded(address indexed owner, address indexed addr, string label, string avatarURI);
    event ContactRemoved(address indexed owner, address indexed addr);
    event AddressFlagged(address indexed owner, address indexed addr, uint8 reason, uint256 flaggedAt);
    event AddressUnflagged(address indexed owner, address indexed addr);

    function setUp() public {
        reg = new ContactRegistry(IPayable(payable(PROXY)), admin);
        vm.prank(admin);
        reg.setReactive(reactive);
    }

    function _flag(address owner, address suspect, uint8 reason) internal {
        vm.prank(PROXY);
        reg.flagAddress(reactive, owner, suspect, reason);
    }

    // ------------------------------------------------------------ contacts

    function test_addContact_storesAndEmits() public {
        vm.expectEmit(true, true, false, true);
        emit ContactAdded(alice, friend, "Ada", "ipfs://ada.gif");
        vm.prank(alice);
        reg.addContact(friend, "Ada", "ipfs://ada.gif");

        ContactRegistry.Contact[] memory c = reg.getContacts(alice);
        assertEq(c.length, 1);
        assertEq(c[0].addr, friend);
        assertEq(c[0].label, "Ada");
        assertEq(c[0].avatarURI, "ipfs://ada.gif");
        assertTrue(c[0].verified);
        assertTrue(reg.isContact(alice, friend));
        assertTrue(reg.isVerifiedContact(alice, friend));
        assertEq(reg.getContacts(bob).length, 0); // per-owner isolation
    }

    function test_addContact_validation() public {
        vm.startPrank(alice);
        vm.expectRevert(ContactRegistry.ZeroAddress.selector);
        reg.addContact(address(0), "x", "");
        vm.expectRevert(ContactRegistry.SelfContact.selector);
        reg.addContact(alice, "me", "");
        reg.addContact(friend, "Ada", "");
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.DuplicateContact.selector, friend));
        reg.addContact(friend, "Ada2", "");
        vm.stopPrank();
    }

    function test_maxTwentyContacts() public {
        vm.startPrank(alice);
        for (uint256 i; i < 20; i++) {
            reg.addContact(address(uint160(0x1000 + i)), "c", "");
        }
        assertEq(reg.contactCount(alice), 20);
        vm.expectRevert(ContactRegistry.TooManyContacts.selector);
        reg.addContact(address(0x9999), "c21", "");
        // removing one frees a slot
        reg.removeContact(address(0x1000));
        reg.addContact(address(0x9999), "c21", "");
        vm.stopPrank();
        assertEq(reg.contactCount(alice), 20);
    }

    function test_removeContact_swapAndPopKeepsIndexConsistent() public {
        address a = address(0xA1);
        address b = address(0xB2);
        address c = address(0xC3);
        vm.startPrank(alice);
        reg.addContact(a, "a", "");
        reg.addContact(b, "b", "");
        reg.addContact(c, "c", "");

        vm.expectEmit(true, true, false, false);
        emit ContactRemoved(alice, a);
        reg.removeContact(a); // c moves into slot 0
        assertFalse(reg.isContact(alice, a));
        assertTrue(reg.isContact(alice, b));
        assertTrue(reg.isContact(alice, c));

        reg.removeContact(c); // index of moved element must still be right
        reg.removeContact(b);
        vm.stopPrank();
        assertEq(reg.contactCount(alice), 0);
    }

    function test_removeContact_notAContact() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotAContact.selector, friend));
        reg.removeContact(friend);
    }

    function test_onlyOwnerEditsOwnList() public {
        vm.prank(alice);
        reg.addContact(friend, "Ada", "");
        // bob cannot remove alice's contact: his own list has no such contact
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotAContact.selector, friend));
        reg.removeContact(friend);
        assertTrue(reg.isContact(alice, friend));
    }

    // ------------------------------------------------------------ flag callback auth

    function test_flag_happyPath() public {
        vm.warp(1_800_000_000);
        vm.expectEmit(true, true, false, true);
        emit AddressFlagged(alice, scammer, 1, 1_800_000_000);
        _flag(alice, scammer, 1);

        assertTrue(reg.isFlagged(alice, scammer));
        assertEq(reg.flagReason(alice, scammer), 1);
        assertEq(reg.flaggedAt(alice, scammer), 1_800_000_000);
        assertFalse(reg.isFlagged(bob, scammer)); // flags are per owner
    }

    function test_flag_onlyProxy() public {
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotCallbackProxy.selector, address(this)));
        reg.flagAddress(reactive, alice, scammer, 1);
        // even the reactive address itself / the admin cannot call directly
        vm.prank(reactive);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotCallbackProxy.selector, reactive));
        reg.flagAddress(reactive, alice, scammer, 1);
        vm.prank(admin);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotCallbackProxy.selector, admin));
        reg.flagAddress(reactive, alice, scammer, 1);
    }

    function test_flag_wrongRvmSender() public {
        vm.prank(PROXY);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotReactive.selector, bob));
        reg.flagAddress(bob, alice, scammer, 1);
    }

    function test_flag_revertsBeforeReactiveSet() public {
        ContactRegistry fresh = new ContactRegistry(IPayable(payable(PROXY)), admin);
        vm.prank(PROXY);
        // rvmSender == address(0) must not pass while reactive is unset
        vm.expectRevert(ContactRegistry.ReactiveNotSet.selector);
        fresh.flagAddress(address(0), alice, scammer, 1);
    }

    function test_flag_invalidReasonAndZero() public {
        vm.startPrank(PROXY);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.InvalidReason.selector, uint8(0)));
        reg.flagAddress(reactive, alice, scammer, 0);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.InvalidReason.selector, uint8(3)));
        reg.flagAddress(reactive, alice, scammer, 3);
        vm.expectRevert(ContactRegistry.ZeroAddress.selector);
        reg.flagAddress(reactive, alice, address(0), 1);
        vm.stopPrank();
    }

    function test_flag_neverFlagsExistingContact() public {
        vm.prank(alice);
        reg.addContact(friend, "Ada", "");
        vm.recordLogs();
        _flag(alice, friend, 1);
        assertEq(vm.getRecordedLogs().length, 0);
        assertFalse(reg.isFlagged(alice, friend));
        assertTrue(reg.isVerifiedContact(alice, friend));
    }

    function test_flag_duplicateKeepsFirstTimestamp() public {
        vm.warp(1000);
        _flag(alice, scammer, 1);
        vm.warp(2000);
        vm.recordLogs();
        _flag(alice, scammer, 2); // ignored: already flagged
        assertEq(vm.getRecordedLogs().length, 0);
        assertEq(reg.flaggedAt(alice, scammer), 1000);
        assertEq(reg.flagReason(alice, scammer), 1);
    }

    function test_flag_dustReason() public {
        _flag(alice, scammer, 2);
        assertEq(reg.flagReason(alice, scammer), 2);
    }

    // ------------------------------------------------------------ unflag

    function test_unflag_ownerOnly() public {
        _flag(alice, scammer, 1);

        // bob unflagging does nothing to alice's flag (he has none of his own)
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotFlagged.selector, scammer));
        reg.unflag(scammer);
        assertTrue(reg.isFlagged(alice, scammer));

        vm.expectEmit(true, true, false, false);
        emit AddressUnflagged(alice, scammer);
        vm.prank(alice);
        reg.unflag(scammer);
        assertFalse(reg.isFlagged(alice, scammer));
        assertEq(reg.flagReason(alice, scammer), 0);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.NotFlagged.selector, scammer));
        reg.unflag(scammer);
    }

    function test_addFlaggedAddressRequiresUnflagFirst() public {
        _flag(alice, scammer, 1);
        vm.startPrank(alice);
        vm.expectRevert(abi.encodeWithSelector(ContactRegistry.ContactIsFlagged.selector, scammer));
        reg.addContact(scammer, "oops", "");
        reg.unflag(scammer);
        reg.addContact(scammer, "ok now", "");
        vm.stopPrank();
        assertTrue(reg.isVerifiedContact(alice, scammer));
    }

    // ------------------------------------------------------------ setReactive / billing

    function test_setReactive_onlyOwnerOnce() public {
        ContactRegistry fresh = new ContactRegistry(IPayable(payable(PROXY)), admin);
        vm.prank(alice);
        vm.expectRevert();
        fresh.setReactive(reactive);

        vm.startPrank(admin);
        vm.expectRevert(ContactRegistry.ZeroAddress.selector);
        fresh.setReactive(address(0));
        fresh.setReactive(reactive);
        vm.expectRevert(ContactRegistry.ReactiveAlreadySet.selector);
        fresh.setReactive(address(1));
        vm.stopPrank();
        assertEq(fresh.reactive(), reactive);
    }

    function test_receivesEthAndCoversDebt() public {
        vm.deal(address(reg), 1 ether);
        vm.etch(PROXY, address(new MockSystem()).code);
        MockSystem(payable(PROXY)).setDebt(address(reg), 0.2 ether);
        reg.coverDebt();
        assertEq(address(reg).balance, 0.8 ether);
        assertEq(PROXY.balance, 0.2 ether);
    }

    function test_payOnlyByProxy() public {
        vm.deal(address(reg), 1 ether);
        vm.expectRevert();
        reg.pay(1);
        vm.prank(PROXY);
        reg.pay(0.1 ether);
        assertEq(PROXY.balance, 0.1 ether);
    }

    function test_plainEthTransferAccepted() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        (bool ok,) = address(reg).call{value: 0.1 ether}("");
        assertTrue(ok);
        assertEq(address(reg).balance, 0.1 ether);
    }

    function test_callbackProxyView() public view {
        assertEq(reg.callbackProxy(), PROXY);
    }

    // ------------------------------------------------------------ fuzz

    function testFuzz_flagThenUnflagRoundTrip(address owner, address suspect, uint8 reason) public {
        vm.assume(owner != address(0) && suspect != address(0));
        reason = uint8(bound(reason, 1, 2));
        _flag(owner, suspect, reason);
        assertEq(reg.flagReason(owner, suspect), reason);
        vm.prank(owner);
        reg.unflag(suspect);
        assertFalse(reg.isFlagged(owner, suspect));
    }
}
