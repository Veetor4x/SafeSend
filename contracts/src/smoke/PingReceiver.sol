// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {AbstractPayer} from "reactive-lib-omni/base/AbstractPayer.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";

/// @title PingReceiver (smoke test, Base Sepolia)
/// @notice Destination of the callback. Callbacks are billed to THIS contract, so it must hold ETH
///         and expose `coverDebt()`. The reactive address is set once after deployment (chicken-and-egg:
///         the reactive contract needs this address in its constructor).
contract PingReceiver is AbstractPayer {
    error NotCallbackProxy(address caller);
    error NotReactive(address rvmSender);
    error NotDeployer();
    error ReactiveAlreadySet();

    event ReactiveSet(address reactive);
    /// @dev `receivedAt` is block.timestamp (never block numbers: Base Sepolia has 200 ms blocks).
    event Pinged(address indexed pingSender, uint256 indexed id, address rvmSender, uint256 receivedAt);

    address public immutable deployer;
    address public reactive;
    uint256 public pingCount;
    uint256 public lastId;

    constructor(IPayable callbackProxy_) AbstractPayer(callbackProxy_) {
        deployer = msg.sender;
    }

    function setReactive(address reactive_) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (reactive != address(0)) revert ReactiveAlreadySet();
        reactive = reactive_;
        emit ReactiveSet(reactive_);
    }

    /// @param rvmSender First callback argument: Reactive overwrites it with the reactive contract's address.
    function onPing(address rvmSender, address pingSender, uint256 id) external {
        if (msg.sender != address(_SERVICE_PROVIDER)) revert NotCallbackProxy(msg.sender);
        if (rvmSender != reactive) revert NotReactive(rvmSender);
        pingCount++;
        lastId = id;
        emit Pinged(pingSender, id, rvmSender, block.timestamp);
    }

    /// @notice Pay any callback debt owed to the proxy (a recipient in debt receives nothing).
    function coverDebt() external {
        _coverDebt();
    }
}
