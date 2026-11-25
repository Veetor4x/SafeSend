// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title ContactProfiles (Base Sepolia): the "photo book"
/// @notice Per-owner photo + tag for each contact. Only the owner (msg.sender) writes their own profiles.
///         Pure display data: SafeSend's safety checks never read it, and the Reactive contract does not
///         watch it (no lREACT cost). `avatar` is a URL or a small `data:` URI (the app sends ~4 KB JPEGs).
contract ContactProfiles {
    uint256 public constant MAX_AVATAR_BYTES = 8192;
    uint256 public constant MAX_TAG_BYTES = 24;

    struct Profile {
        string avatar;
        string tag;
        uint64 updatedAt; // block.timestamp, 0 = never set
    }

    error ZeroAddress();
    error AvatarTooLarge(uint256 size);
    error TagTooLong(uint256 size);

    event ProfileSet(address indexed owner, address indexed contact, string avatar, string tag);

    mapping(address owner => mapping(address contact => Profile)) private _profiles;

    /// @notice Sets (or overwrites) the caller's profile for `contact`. Empty strings clear a field.
    function setProfile(address contact, string calldata avatar, string calldata tag) external {
        if (contact == address(0)) revert ZeroAddress();
        if (bytes(avatar).length > MAX_AVATAR_BYTES) revert AvatarTooLarge(bytes(avatar).length);
        if (bytes(tag).length > MAX_TAG_BYTES) revert TagTooLong(bytes(tag).length);
        _profiles[msg.sender][contact] = Profile(avatar, tag, uint64(block.timestamp));
        emit ProfileSet(msg.sender, contact, avatar, tag);
    }

    function getProfile(address owner, address contact) external view returns (Profile memory) {
        return _profiles[owner][contact];
    }

    /// @notice Batch read, so the app needs one RPC call for the whole contact list.
    function getProfiles(address owner, address[] calldata contacts) external view returns (Profile[] memory out) {
        out = new Profile[](contacts.length);
        for (uint256 i; i < contacts.length; ++i) out[i] = _profiles[owner][contacts[i]];
    }
}
