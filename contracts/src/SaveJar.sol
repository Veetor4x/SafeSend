// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {AbstractPayer} from "reactive-lib-omni/base/AbstractPayer.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";

/// @title SaveJar (Base Sepolia): the "Piggy Jar"
/// @notice Every time someone in an owner's crew pays them, the Reactive contract calls `autoSave` and a share of
///         that payment moves from the owner into this jar. The owner can withdraw any time, unless they chose a
///         "SafeLock" date. The jar only ever pulls what the owner has approved, and never from fakes (the reactive
///         side only reacts to the owner's crew).
/// @dev Time is `block.timestamp` only (200 ms blocks). `autoSave` never reverts for an authorised caller: a failing
///      callback is still billed to this contract, so every soft failure just returns. Callbacks are billed here, so
///      the jar holds ETH and exposes `coverDebt()`.
contract SaveJar is Ownable, ReentrancyGuard, AbstractPayer {
    using SafeERC20 for IERC20;

    uint16 public constant MIN_BPS = 100; // 1%
    uint16 public constant MAX_BPS = 5000; // 50%

    struct Rule {
        uint16 percentBps; // 0 = off
        uint64 lockUntil; // 0 = no lock; withdrawals blocked until this timestamp
    }

    error ZeroAddress();
    error InvalidPercent(uint16 bps);
    error LockInThePast(uint64 lockUntil);
    error LockCannotShorten(uint64 current, uint64 requested);
    error StillLocked(uint64 lockUntil);
    error AmountTooLarge(uint256 amount, uint256 available);
    error ZeroAmount();
    error NotCallbackProxy(address caller);
    error NotReactive(address rvmSender);
    error ReactiveNotSet();
    error ReactiveAlreadySet();

    event RuleSet(address indexed owner, uint16 percentBps, uint64 lockUntil);
    event Saved(address indexed owner, address indexed from, uint256 amount);
    event Withdrawn(address indexed owner, uint256 amount);
    event ReactiveSet(address reactive);

    IERC20 public immutable token;
    /// @notice The reactive contract allowed to trigger saves (set once).
    address public reactive;

    mapping(address owner => Rule) private _rules;
    /// @notice Tokens currently held in the jar for an owner.
    mapping(address owner => uint256) public savedOf;
    /// @notice Lifetime total ever saved for an owner (does not go down on withdraw).
    mapping(address owner => uint256) public totalSavedEver;

    constructor(IPayable callbackProxy_, IERC20 token_, address owner_) Ownable(owner_) AbstractPayer(callbackProxy_) {
        if (address(token_) == address(0)) revert ZeroAddress();
        token = token_;
    }

    // ---------------------------------------------------------------- owner-facing (msg.sender = the saver)

    /// @notice Turn auto-save on (1% to 50%) or off (0), with an optional SafeLock.
    /// @dev A lock that is still running can never be shortened, even when switching the rule off.
    function setRule(uint16 percentBps, uint64 lockUntil) external {
        if (percentBps != 0 && (percentBps < MIN_BPS || percentBps > MAX_BPS)) revert InvalidPercent(percentBps);
        Rule memory current = _rules[msg.sender];
        if (current.lockUntil > block.timestamp && lockUntil < current.lockUntil) {
            revert LockCannotShorten(current.lockUntil, lockUntil);
        }
        if (lockUntil != 0 && lockUntil <= block.timestamp && lockUntil != current.lockUntil) revert LockInThePast(lockUntil);
        _rules[msg.sender] = Rule(percentBps, lockUntil);
        emit RuleSet(msg.sender, percentBps, lockUntil);
    }

    /// @notice Take savings back out. Blocked until the SafeLock date, if one is set.
    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        uint64 lock = _rules[msg.sender].lockUntil;
        if (block.timestamp < lock) revert StillLocked(lock);
        uint256 have = savedOf[msg.sender];
        if (amount > have) revert AmountTooLarge(amount, have);
        savedOf[msg.sender] = have - amount; // effects before interaction
        token.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    // ---------------------------------------------------------------- reactive callback

    /// @notice Callback target. `rvmSender` is overwritten by Reactive with the reactive contract's address.
    ///         Saves `received * percent` from `owner` into the jar, capped by allowance and balance.
    function autoSave(address rvmSender, address owner, address from, uint256 received) external nonReentrant {
        if (msg.sender != address(_SERVICE_PROVIDER)) revert NotCallbackProxy(msg.sender);
        if (reactive == address(0)) revert ReactiveNotSet();
        if (rvmSender != reactive) revert NotReactive(rvmSender);

        // From here on nothing reverts: a failed callback is still billed.
        Rule memory r = _rules[owner];
        if (r.percentBps == 0 || received == 0 || owner == address(0)) return;

        uint256 amount = (received * r.percentBps) / 10_000;
        if (amount == 0) return;

        uint256 allowed = _safeAllowance(owner);
        if (amount > allowed) amount = allowed;
        uint256 bal = _safeBalance(owner);
        if (amount > bal) amount = bal;
        if (amount == 0) return;

        try token.transferFrom(owner, address(this), amount) returns (bool ok) {
            if (!ok) return;
        } catch {
            return;
        }
        savedOf[owner] += amount;
        totalSavedEver[owner] += amount;
        emit Saved(owner, from, amount);
    }

    function _safeAllowance(address owner) private view returns (uint256) {
        try token.allowance(owner, address(this)) returns (uint256 a) {
            return a;
        } catch {
            return 0;
        }
    }

    function _safeBalance(address owner) private view returns (uint256) {
        try token.balanceOf(owner) returns (uint256 b) {
            return b;
        } catch {
            return 0;
        }
    }

    // ---------------------------------------------------------------- admin / billing

    /// @notice One-time wiring of the reactive contract (it is deployed after this one).
    function setReactive(address reactive_) external onlyOwner {
        if (reactive != address(0)) revert ReactiveAlreadySet();
        if (reactive_ == address(0)) revert ZeroAddress();
        reactive = reactive_;
        emit ReactiveSet(reactive_);
    }

    /// @notice Pay callback debt to the proxy (a recipient in debt receives nothing).
    function coverDebt() external {
        _coverDebt();
    }

    // ---------------------------------------------------------------- views

    function rule(address owner) external view returns (uint16 percentBps, uint64 lockUntil) {
        Rule memory r = _rules[owner];
        return (r.percentBps, r.lockUntil);
    }

    function callbackProxy() external view returns (address) {
        return address(_SERVICE_PROVIDER);
    }
}
