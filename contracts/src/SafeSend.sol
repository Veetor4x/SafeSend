// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ContactRegistry} from "./ContactRegistry.sol";

/// @title SafeSend (Base Sepolia)
/// @notice Sends tokens/ETH only to verified, unflagged contacts of the sender. ERC-20 sends need a prior
///         `approve(SafeSend, amount)` from the sender.
contract SafeSend is ReentrancyGuard {
    using SafeERC20 for IERC20;

    ContactRegistry public immutable registry;

    error NotVerifiedContact(address to);
    error RecipientFlagged(address to);
    error ZeroAmount();
    error ZeroRegistry();
    error NativeTransferFailed();

    /// @dev `token == address(0)` means native ETH.
    event Sent(address indexed from, address indexed to, address indexed token, uint256 amount);

    constructor(ContactRegistry registry_) {
        if (address(registry_) == address(0)) revert ZeroRegistry();
        registry = registry_;
    }

    function send(IERC20 token, address to, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _requireSafe(msg.sender, to);
        token.safeTransferFrom(msg.sender, to, amount);
        emit Sent(msg.sender, to, address(token), amount);
    }

    function sendNative(address to) external payable nonReentrant {
        if (msg.value == 0) revert ZeroAmount();
        _requireSafe(msg.sender, to);
        (bool ok,) = to.call{value: msg.value}("");
        if (!ok) revert NativeTransferFailed();
        emit Sent(msg.sender, to, address(0), msg.value);
    }

    function _requireSafe(address from, address to) internal view {
        if (registry.isFlagged(from, to)) revert RecipientFlagged(to);
        if (!registry.isVerifiedContact(from, to)) revert NotVerifiedContact(to);
    }
}
