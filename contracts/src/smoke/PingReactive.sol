// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {AbstractReactive} from "reactive-lib-omni/base/AbstractReactive.sol";
import {ISystemContract} from "reactive-lib-omni/interfaces/ISystemContract.sol";

/// @title PingReactive (smoke test, Reactive Lasna)
/// @notice Reactive Omni style: no RVM, no vmOnly. Subscribes to `Ping` on the origin and
///         requests a callback to PingReceiver on the destination chain.
contract PingReactive is AbstractReactive {
    uint256 public constant PING_TOPIC0 = uint256(keccak256("Ping(address,uint256,string)"));
    uint64 public constant CALLBACK_GAS_LIMIT = 300_000;

    uint256 public immutable originChainId;
    address public immutable origin;
    uint256 public immutable destChainId;
    address public immutable receiver;

    event Forwarded(address indexed pingSender, uint256 indexed id);

    constructor(uint256 originChainId_, address origin_, uint256 destChainId_, address receiver_) payable {
        originChainId = originChainId_;
        origin = origin_;
        destChainId = destChainId_;
        receiver = receiver_;
        _subscribe(originChainId_, origin_, PING_TOPIC0);
    }

    /// @dev Non-matching logs return (not revert): reverts are still billed.
    function react(LogRecord calldata log_) external override onlySystem {
        if (log_.opCode != 3) return;
        if (log_.chainId != originChainId || log_.contractAddress != origin) return;
        if (log_.topic0 != PING_TOPIC0) return;

        address pingSender = address(uint160(log_.topic1));
        uint256 id = log_.topic2;

        // First payload argument MUST be address(0): Reactive overwrites it with this contract's address.
        bytes memory payload = abi.encodeWithSignature("onPing(address,address,uint256)", address(0), pingSender, id);
        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: destChainId, recipient: receiver, gasLimit: CALLBACK_GAS_LIMIT, payload: payload
            })
        );
        emit Forwarded(pingSender, id);
    }

    /// @notice Pay outstanding system debt (needs lREACT balance).
    function coverDebt() external {
        _coverDebt();
    }

    function _subscribe(uint256 chainId_, address contract_, uint256 topic0_) internal {
        SYSTEM.subscribe(chainId_, contract_, topic0_, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }
}
