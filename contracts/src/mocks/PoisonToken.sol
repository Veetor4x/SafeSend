// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title PoisonToken (MOCK, demo only)
/// @notice Demo-only mock of how real fake-token address poisoning works: a malicious token contract can
///         emit a `Transfer` event with ANY `from`, so wallets/explorers show a transfer from a lookalike
///         address that never signed anything. No balances move. Anyone can call `poison` (testnet demo).
contract PoisonToken {
    event Transfer(address indexed from, address indexed to, uint256 value);

    string public constant name = "Poison Token (mock)";
    string public constant symbol = "POISON";
    uint8 public constant decimals = 6;

    /// @notice Emit a forged `Transfer(from, to, amount)`. `from` never actually sent anything.
    function poison(address from, address to, uint256 amount) external {
        emit Transfer(from, to, amount);
    }
}
