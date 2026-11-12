// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ISystemContract} from "reactive-lib-omni/interfaces/ISystemContract.sol";

/// @notice TEST-ONLY stand-in for the Reactive SYSTEM contract (etched at 0x8888...8888).
contract MockSystem {
    struct Sub {
        uint256 chainId;
        address target;
        uint256 topic0;
        uint256 topic1;
        uint256 topic2;
        uint256 topic3;
    }

    Sub[] public subs;
    Sub[] public unsubs;
    ISystemContract.CallbackConfiguration_V_1_0[] internal _callbacks;
    mapping(address => uint256) public debt;

    function subscribe(uint256 c, address t, uint256 t0, uint256 t1, uint256 t2, uint256 t3) external {
        subs.push(Sub(c, t, t0, t1, t2, t3));
    }

    function unsubscribe(uint256 c, address t, uint256 t0, uint256 t1, uint256 t2, uint256 t3) external {
        unsubs.push(Sub(c, t, t0, t1, t2, t3));
    }

    function unsubsLength() external view returns (uint256) {
        return unsubs.length;
    }

    function requestCallbackV_1_0(ISystemContract.CallbackConfiguration_V_1_0 memory cfg) external {
        _callbacks.push(cfg);
    }

    function subsLength() external view returns (uint256) {
        return subs.length;
    }

    function callbacksLength() external view returns (uint256) {
        return _callbacks.length;
    }

    function callbackAt(uint256 i) external view returns (ISystemContract.CallbackConfiguration_V_1_0 memory) {
        return _callbacks[i];
    }

    function setDebt(address who, uint256 amount) external {
        debt[who] = amount;
    }

    receive() external payable {}
}
