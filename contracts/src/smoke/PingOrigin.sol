// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title PingOrigin (smoke test, Base Sepolia)
/// @notice Emits `Ping` so we can prove the loop: origin event -> reactive tx -> callback.
contract PingOrigin {
    /// @dev topic0 + 2 indexed = 3 topics (opCode 3 on Reactive).
    event Ping(address indexed sender, uint256 indexed id, string note);

    uint256 public nextId;

    function ping(string calldata note) external returns (uint256 id) {
        id = ++nextId;
        emit Ping(msg.sender, id, note);
    }
}
