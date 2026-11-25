// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test} from "forge-std/Test.sol";
import {ContactProfilesV2} from "../src/ContactProfilesV2.sol";

contract ContactProfilesV2Test is Test {
    ContactProfilesV2 p;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");

    event ProfileSet(address indexed owner, address indexed contact, string name, string avatar, string tag);

    function setUp() public {
        p = new ContactProfilesV2();
    }

    function test_setAndGet() public {
        vm.warp(777);
        vm.expectEmit(true, true, false, true);
        emit ProfileSet(alice, bob, "Dad", "https://x/y.png", "Family");
        vm.prank(alice);
        p.setProfile(bob, "Dad", "https://x/y.png", "Family");
        ContactProfilesV2.Profile memory r = p.getProfile(alice, bob);
        assertEq(r.name, "Dad");
        assertEq(r.avatar, "https://x/y.png");
        assertEq(r.tag, "Family");
        assertEq(r.updatedAt, 777);
    }

    function test_ownersAreIsolated() public {
        vm.prank(alice);
        p.setProfile(bob, "Dad", "a", "Family");
        assertEq(p.getProfile(carol, bob).updatedAt, 0);
        vm.prank(carol);
        p.setProfile(bob, "Boss", "c", "Employer");
        assertEq(p.getProfile(alice, bob).name, "Dad");
        assertEq(p.getProfile(carol, bob).name, "Boss");
    }

    function test_overwriteAndClear() public {
        vm.startPrank(alice);
        p.setProfile(bob, "Dad", "one", "A");
        p.setProfile(bob, "", "", "");
        vm.stopPrank();
        ContactProfilesV2.Profile memory r = p.getProfile(alice, bob);
        assertEq(bytes(r.name).length + bytes(r.avatar).length + bytes(r.tag).length, 0);
        assertGt(r.updatedAt, 0);
    }

    function test_reverts() public {
        vm.startPrank(alice);
        vm.expectRevert(ContactProfilesV2.ZeroAddress.selector);
        p.setProfile(address(0), "n", "a", "t");
        vm.expectRevert(abi.encodeWithSelector(ContactProfilesV2.NameTooLong.selector, 41));
        p.setProfile(bob, "12345678901234567890123456789012345678901", "a", "t");
        vm.expectRevert(abi.encodeWithSelector(ContactProfilesV2.TagTooLong.selector, 25));
        p.setProfile(bob, "n", "a", "1234567890123456789012345");
        bytes memory big = new bytes(8193);
        vm.expectRevert(abi.encodeWithSelector(ContactProfilesV2.AvatarTooLarge.selector, 8193));
        p.setProfile(bob, "n", string(big), "t");
        vm.stopPrank();
    }

    function test_maxSizesOk() public {
        bytes memory av = new bytes(8192);
        for (uint256 i; i < av.length; ++i) av[i] = "a";
        vm.prank(alice);
        p.setProfile(bob, "1234567890123456789012345678901234567890", string(av), "123456789012345678901234");
        assertEq(bytes(p.getProfile(alice, bob).avatar).length, 8192);
    }

    function test_batchRead() public {
        vm.startPrank(alice);
        p.setProfile(bob, "Bob", "b", "Friend");
        p.setProfile(carol, "Carol", "c", "Family");
        vm.stopPrank();
        address[] memory list = new address[](3);
        list[0] = carol;
        list[1] = address(0xdead);
        list[2] = bob;
        ContactProfilesV2.Profile[] memory out = p.getProfiles(alice, list);
        assertEq(out[0].name, "Carol");
        assertEq(out[1].updatedAt, 0);
        assertEq(out[2].name, "Bob");
    }

    function testFuzz_roundtrip(address c, string calldata n, string calldata av, string calldata tag) public {
        vm.assume(c != address(0));
        vm.assume(bytes(n).length <= 40 && bytes(av).length <= 8192 && bytes(tag).length <= 24);
        vm.prank(alice);
        p.setProfile(c, n, av, tag);
        ContactProfilesV2.Profile memory r = p.getProfile(alice, c);
        assertEq(r.name, n);
        assertEq(r.avatar, av);
        assertEq(r.tag, tag);
    }
}
