// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {ContactRegistry} from "../src/ContactRegistry.sol";
import {SafeSend} from "../src/SafeSend.sol";
import {TestUSD} from "../src/mocks/TestUSD.sol";

/// @dev Native recipient that tries to re-enter SafeSend from `receive()`.
contract ReentrantReceiver {
    SafeSend public immutable ss;
    bytes4 public caught;
    bool public attempted;

    constructor(SafeSend ss_) {
        ss = ss_;
    }

    receive() external payable {
        attempted = true;
        // Re-enter as msg.sender == this contract; the guard must trip before any registry check.
        try ss.sendNative{value: 0}(address(this)) {}
        catch (bytes memory err) {
            caught = bytes4(err);
        }
    }
}

/// @dev Token whose transferFrom re-enters SafeSend.send.
contract ReentrantToken {
    SafeSend public immutable ss;
    bytes4 public caught;

    constructor(SafeSend ss_) {
        ss = ss_;
    }

    function transferFrom(address, address to, uint256) external returns (bool) {
        try ss.send(IERC20(address(this)), to, 1) {}
        catch (bytes memory err) {
            caught = bytes4(err);
        }
        return true;
    }
}

/// @dev Recipient that always rejects ETH.
contract RejectingReceiver {
    receive() external payable {
        revert("no");
    }
}

contract SafeSendTest is Test {
    address constant PROXY = 0x476F44b11F5C942c58f4c8E3d0300E5710743585;

    ContactRegistry reg;
    SafeSend ss;
    TestUSD usd;

    address admin = makeAddr("admin");
    address reactive = makeAddr("reactive");
    address alice = makeAddr("alice");
    address friend = makeAddr("friend");
    address stranger = makeAddr("stranger");
    address scammer = makeAddr("scammer");

    event Sent(address indexed from, address indexed to, address indexed token, uint256 amount);

    function setUp() public {
        reg = new ContactRegistry(IPayable(payable(PROXY)), admin);
        vm.prank(admin);
        reg.setReactive(reactive);
        ss = new SafeSend(reg);
        usd = new TestUSD();

        usd.mint(alice, 1_000e6);
        vm.deal(alice, 10 ether);

        vm.startPrank(alice);
        reg.addContact(friend, "Ada", "ipfs://ada");
        usd.approve(address(ss), type(uint256).max);
        vm.stopPrank();
    }

    function _flag(address owner, address suspect) internal {
        vm.prank(PROXY);
        reg.flagAddress(reactive, owner, suspect, 1);
    }

    // ------------------------------------------------------------ ERC-20

    function test_send_toVerifiedContact() public {
        vm.expectEmit(true, true, true, true);
        emit Sent(alice, friend, address(usd), 25e6);
        vm.prank(alice);
        ss.send(usd, friend, 25e6);
        assertEq(usd.balanceOf(friend), 25e6);
        assertEq(usd.balanceOf(alice), 975e6);
        assertEq(usd.balanceOf(address(ss)), 0); // SafeSend never custodies funds
    }

    function test_send_revertsToNonContact() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SafeSend.NotVerifiedContact.selector, stranger));
        ss.send(usd, stranger, 1e6);
        assertEq(usd.balanceOf(stranger), 0);
    }

    function test_send_revertsToFlagged() public {
        _flag(alice, scammer);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SafeSend.RecipientFlagged.selector, scammer));
        ss.send(usd, scammer, 1e6);
    }

    function test_send_contactsAreNotSharedBetweenUsers() public {
        usd.mint(stranger, 10e6);
        vm.startPrank(stranger);
        usd.approve(address(ss), type(uint256).max);
        vm.expectRevert(abi.encodeWithSelector(SafeSend.NotVerifiedContact.selector, friend));
        ss.send(usd, friend, 1e6); // friend is alice's contact, not stranger's
        vm.stopPrank();
    }

    function test_send_blockedAfterFlagLookalikeOfFriend() public {
        // Real friend keeps working while a lookalike gets flagged and blocked.
        address lookalike = address(uint160(friend) ^ uint160(0xFF)); // same prefix, different tail
        _flag(alice, lookalike);

        vm.startPrank(alice);
        vm.expectRevert(abi.encodeWithSelector(SafeSend.RecipientFlagged.selector, lookalike));
        ss.send(usd, lookalike, 1e6);
        ss.send(usd, friend, 1e6);
        vm.stopPrank();
        assertEq(usd.balanceOf(friend), 1e6);
    }

    function test_send_afterRemovingContactReverts() public {
        vm.startPrank(alice);
        reg.removeContact(friend);
        vm.expectRevert(abi.encodeWithSelector(SafeSend.NotVerifiedContact.selector, friend));
        ss.send(usd, friend, 1e6);
        vm.stopPrank();
    }

    function test_send_afterUnflagAndReAddSucceeds() public {
        _flag(alice, scammer);
        vm.startPrank(alice);
        reg.unflag(scammer);
        reg.addContact(scammer, "turns out fine", "");
        ss.send(usd, scammer, 2e6);
        vm.stopPrank();
        assertEq(usd.balanceOf(scammer), 2e6);
    }

    function test_send_zeroAmount() public {
        vm.prank(alice);
        vm.expectRevert(SafeSend.ZeroAmount.selector);
        ss.send(usd, friend, 0);
    }

    function test_send_insufficientAllowanceOrBalanceReverts() public {
        vm.startPrank(alice);
        vm.expectRevert(); // balance
        ss.send(usd, friend, 2_000e6);
        usd.approve(address(ss), 0);
        vm.expectRevert(); // allowance
        ss.send(usd, friend, 1e6);
        vm.stopPrank();
    }

    function testFuzz_send_onlyContacts(address to, uint96 amount) public {
        amount = uint96(bound(amount, 1, 1_000e6));
        vm.assume(to != address(0) && to != alice && to != address(ss) && to != address(usd));
        vm.prank(alice);
        if (to == friend) {
            ss.send(usd, to, amount);
            assertEq(usd.balanceOf(friend), amount);
        } else {
            vm.expectRevert(abi.encodeWithSelector(SafeSend.NotVerifiedContact.selector, to));
            ss.send(usd, to, amount);
        }
    }

    // ------------------------------------------------------------ native

    function test_sendNative_toVerifiedContact() public {
        vm.expectEmit(true, true, true, true);
        emit Sent(alice, friend, address(0), 1 ether);
        vm.prank(alice);
        ss.sendNative{value: 1 ether}(friend);
        assertEq(friend.balance, 1 ether);
        assertEq(address(ss).balance, 0);
    }

    function test_sendNative_blockedToNonContactAndFlagged() public {
        vm.startPrank(alice);
        vm.expectRevert(abi.encodeWithSelector(SafeSend.NotVerifiedContact.selector, stranger));
        ss.sendNative{value: 1 ether}(stranger);
        vm.stopPrank();

        _flag(alice, scammer);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SafeSend.RecipientFlagged.selector, scammer));
        ss.sendNative{value: 1 ether}(scammer);
        assertEq(alice.balance, 10 ether);
    }

    function test_sendNative_zeroValue() public {
        vm.prank(alice);
        vm.expectRevert(SafeSend.ZeroAmount.selector);
        ss.sendNative(friend);
    }

    function test_sendNative_recipientRejectsEth() public {
        RejectingReceiver r = new RejectingReceiver();
        vm.startPrank(alice);
        reg.addContact(address(r), "grumpy", "");
        vm.expectRevert(SafeSend.NativeTransferFailed.selector);
        ss.sendNative{value: 1 ether}(address(r));
        vm.stopPrank();
        assertEq(alice.balance, 10 ether);
    }

    // ------------------------------------------------------------ reentrancy

    function test_reentrancy_nativeReceiverIsBlocked() public {
        ReentrantReceiver r = new ReentrantReceiver(ss);
        vm.startPrank(alice);
        reg.addContact(address(r), "attacker", "");
        ss.sendNative{value: 1 ether}(address(r));
        vm.stopPrank();

        assertTrue(r.attempted());
        assertEq(r.caught(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        assertEq(address(r).balance, 1 ether);
        assertEq(address(ss).balance, 0);
    }

    function test_reentrancy_tokenTransferFromIsBlocked() public {
        ReentrantToken t = new ReentrantToken(ss);
        vm.prank(alice);
        ss.send(IERC20(address(t)), friend, 5);
        assertEq(t.caught(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
    }

    // ------------------------------------------------------------ constructor

    function test_constructor_rejectsZeroRegistry() public {
        vm.expectRevert(SafeSend.ZeroRegistry.selector);
        new SafeSend(ContactRegistry(payable(address(0))));
    }
}
