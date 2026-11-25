// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test} from "forge-std/Test.sol";
import {ContactProfiles} from "../src/ContactProfiles.sol";

contract ContactProfilesTest is Test {
    ContactProfiles p;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");

    event ProfileSet(address indexed owner, address indexed contact, string avatar, string tag);

    function setUp() public {
        p = new ContactProfiles();
    }

    function test_setAndGet() public {
        vm.warp(1234);
        vm.expectEmit(true, true, false, true);
        emit ProfileSet(alice, bob, "https://x/y.png", "Friend");
        vm.prank(alice);
        p.setProfile(bob, "https://x/y.png", "Friend");
        ContactProfiles.Profile memory r = p.getProfile(alice, bob);
        assertEq(r.avatar, "https://x/y.png");
        assertEq(r.tag, "Friend");
        assertEq(r.updatedAt, 1234);
    }

    function test_ownersAreIsolated() public {
        vm.prank(alice);
        p.setProfile(bob, "a", "Teammate");
        assertEq(p.getProfile(carol, bob).updatedAt, 0); // someone else never sees/overwrites alice's data
        vm.prank(carol);
        p.setProfile(bob, "c", "Family");
        assertEq(p.getProfile(alice, bob).tag, "Teammate");
        assertEq(p.getProfile(carol, bob).tag, "Family");
    }

    function test_overwriteAndClear() public {
        vm.startPrank(alice);
        p.setProfile(bob, "one", "A");
        p.setProfile(bob, "", "");
        vm.stopPrank();
        ContactProfiles.Profile memory r = p.getProfile(alice, bob);
        assertEq(bytes(r.avatar).length, 0);
        assertEq(bytes(r.tag).length, 0);
    }

    function test_revertsZeroAddress() public {
        vm.prank(alice);
        vm.expectRevert(ContactProfiles.ZeroAddress.selector);
        p.setProfile(address(0), "a", "b");
    }

    function test_revertsAvatarTooLarge() public {
        bytes memory big = new bytes(8193);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ContactProfiles.AvatarTooLarge.selector, 8193));
        p.setProfile(bob, string(big), "t");
    }

    function test_maxAvatarAndTagOk() public {
        bytes memory av = new bytes(8192);
        for (uint256 i; i < av.length; ++i) av[i] = "a";
        vm.prank(alice);
        p.setProfile(bob, string(av), "123456789012345678901234");
        assertEq(bytes(p.getProfile(alice, bob).avatar).length, 8192);
    }

    function test_revertsTagTooLong() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ContactProfiles.TagTooLong.selector, 25));
        p.setProfile(bob, "a", "1234567890123456789012345");
    }

    function test_batchRead() public {
        vm.startPrank(alice);
        p.setProfile(bob, "b", "Friend");
        p.setProfile(carol, "c", "Family");
        vm.stopPrank();
        address[] memory list = new address[](3);
        list[0] = carol;
        list[1] = address(0xdead);
        list[2] = bob;
        ContactProfiles.Profile[] memory out = p.getProfiles(alice, list);
        assertEq(out[0].tag, "Family");
        assertEq(out[1].updatedAt, 0);
        assertEq(out[2].tag, "Friend");
    }

    /// @dev Gas for a realistic ~4 KB data-URI photo (records the on-chain cost used for the design decision).
    function test_gas_4KB_photo() public {
        bytes memory av = new bytes(4096);
        for (uint256 i; i < av.length; ++i) av[i] = bytes1(uint8(0x41 + (i % 26)));
        vm.prank(alice);
        uint256 g = gasleft();
        p.setProfile(bob, string(av), "Friend");
        emit log_named_uint("gas for 4 KB photo", g - gasleft());
    }

    function testFuzz_roundtrip(address c, string calldata av, string calldata tag) public {
        vm.assume(c != address(0));
        vm.assume(bytes(av).length <= 8192 && bytes(tag).length <= 24);
        vm.prank(alice);
        p.setProfile(c, av, tag);
        ContactProfiles.Profile memory r = p.getProfile(alice, c);
        assertEq(r.avatar, av);
        assertEq(r.tag, tag);
    }
}
