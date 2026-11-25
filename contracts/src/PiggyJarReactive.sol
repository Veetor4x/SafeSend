// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {AbstractReactive} from "reactive-lib-omni/base/AbstractReactive.sol";
import {ISystemContract} from "reactive-lib-omni/interfaces/ISystemContract.sol";

/// @title PiggyJarReactive (Reactive Lasna): automation #2, "Every payment from your crew saves a little"
/// @notice Watches `SaveJar.RuleSet` and the registry's crew events. When an owner turns saving on it subscribes
///         to TestUSD `Transfer` events into that owner (only the TestUSD contract, to keep costs low). When a
///         payment arrives from someone in the owner's crew it requests `SaveJar.autoSave(...)` on the origin chain.
///         Money from anyone who is not in the crew is never touched.
///
/// @dev Reactive Omni style: no RVM; `react` returns (never reverts) on anything that does not match. The reactive
///      side cannot read the registry, so the crew is mirrored from ContactAdded / ContactRemoved events seen AFTER
///      this contract was deployed. People who were already contacts before can be back-filled once by the owner of
///      this contract with `seedCrew` (a trusted bootstrap; documented limit).
contract PiggyJarReactive is Ownable, AbstractReactive {
    uint256 public constant RULE_SET_TOPIC0 = uint256(keccak256("RuleSet(address,uint16,uint64)"));
    uint256 public constant CONTACT_ADDED_TOPIC0 = uint256(keccak256("ContactAdded(address,address,string,string)"));
    uint256 public constant CONTACT_REMOVED_TOPIC0 = uint256(keccak256("ContactRemoved(address,address)"));
    uint256 public constant TRANSFER_TOPIC0 = uint256(keccak256("Transfer(address,address,uint256)"));
    uint256 public constant MAX_SEED = 20;

    address public immutable jar;
    address public immutable registry;
    address public immutable token;
    uint256 public immutable originChainId;
    uint64 public callbackGasLimit = 300_000;

    /// @notice Crew mirror: owner => person => in crew.
    mapping(address owner => mapping(address person => bool)) public inCrew;
    /// @notice True while the Transfer subscription for this owner is active (their rule is on).
    mapping(address owner => bool) public active;

    error ZeroAddress();
    error TooMany();

    event CrewAdded(address indexed owner, address indexed person);
    event CrewRemoved(address indexed owner, address indexed person);
    event SavingStarted(address indexed owner);
    event SavingStopped(address indexed owner);
    event SaveRequested(address indexed owner, address indexed from, uint256 amount);
    event CallbackGasLimitSet(uint64 gasLimit);

    constructor(address jar_, address registry_, address token_, uint256 originChainId_) payable Ownable(msg.sender) {
        if (jar_ == address(0) || registry_ == address(0) || token_ == address(0)) revert ZeroAddress();
        jar = jar_;
        registry = registry_;
        token = token_;
        originChainId = originChainId_;
        _subscribe(originChainId_, jar_, RULE_SET_TOPIC0, REACTIVE_IGNORE, REACTIVE_IGNORE);
        _subscribe(originChainId_, registry_, CONTACT_ADDED_TOPIC0, REACTIVE_IGNORE, REACTIVE_IGNORE);
        _subscribe(originChainId_, registry_, CONTACT_REMOVED_TOPIC0, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    // ------------------------------------------------------------------ reactive entry point

    function react(LogRecord calldata log_) external override onlySystem {
        if (log_.chainId != originChainId) return;
        address emitter = log_.contractAddress;

        if (emitter == jar) {
            if (log_.opCode == 2 && log_.topic0 == RULE_SET_TOPIC0) _onRuleSet(log_);
        } else if (emitter == registry) {
            if (log_.opCode != 3) return;
            if (log_.topic0 == CONTACT_ADDED_TOPIC0) _onCrew(log_, true);
            else if (log_.topic0 == CONTACT_REMOVED_TOPIC0) _onCrew(log_, false);
        } else if (emitter == token) {
            if (log_.opCode == 3 && log_.topic0 == TRANSFER_TOPIC0) _onTransfer(log_);
        }
    }

    // ------------------------------------------------------------------ handlers

    function _onRuleSet(LogRecord calldata log_) internal {
        if (log_.topic1 >> 160 != 0 || log_.data.length != 64) return;
        address owner = address(uint160(log_.topic1));
        (uint256 bps,) = abi.decode(log_.data, (uint256, uint256));
        if (bps > 0 && !active[owner]) {
            active[owner] = true;
            _subscribe(originChainId, token, TRANSFER_TOPIC0, REACTIVE_IGNORE, uint256(uint160(owner)));
            emit SavingStarted(owner);
        } else if (bps == 0 && active[owner]) {
            active[owner] = false;
            _unsubscribe(originChainId, token, TRANSFER_TOPIC0, REACTIVE_IGNORE, uint256(uint160(owner)));
            emit SavingStopped(owner);
        }
    }

    function _onCrew(LogRecord calldata log_, bool added) internal {
        if ((log_.topic1 | log_.topic2) >> 160 != 0) return;
        address owner = address(uint160(log_.topic1));
        address person = address(uint160(log_.topic2));
        if (owner == address(0) || person == address(0) || inCrew[owner][person] == added) return;
        inCrew[owner][person] = added;
        if (added) emit CrewAdded(owner, person);
        else emit CrewRemoved(owner, person);
    }

    function _onTransfer(LogRecord calldata log_) internal {
        if ((log_.topic1 | log_.topic2) >> 160 != 0 || log_.data.length != 32) return;
        address from = address(uint160(log_.topic1));
        address owner = address(uint160(log_.topic2));
        if (!active[owner]) return;
        if (from == address(0) || from == jar || from == owner) return; // mints, the jar's own withdrawals, self
        if (!inCrew[owner][from]) return; // money from non-crew (fakes, strangers) is never touched
        uint256 value = abi.decode(log_.data, (uint256));
        if (value == 0) return;

        // First payload argument MUST be address(0): Reactive overwrites it with this contract's address.
        bytes memory payload = abi.encodeWithSignature("autoSave(address,address,address,uint256)", address(0), owner, from, value);
        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: originChainId, recipient: jar, gasLimit: callbackGasLimit, payload: payload
            })
        );
        emit SaveRequested(owner, from, value);
    }

    // ------------------------------------------------------------------ subscriptions

    function _subscribe(uint256 chainId_, address contract_, uint256 t0, uint256 t1, uint256 t2) internal {
        SYSTEM.subscribe(chainId_, contract_, t0, t1, t2, REACTIVE_IGNORE);
    }

    /// @dev Must match the original subscription exactly or it fails silently.
    function _unsubscribe(uint256 chainId_, address contract_, uint256 t0, uint256 t1, uint256 t2) internal {
        SYSTEM.unsubscribe(chainId_, contract_, t0, t1, t2, REACTIVE_IGNORE);
    }

    // ------------------------------------------------------------------ admin

    /// @notice One-time back-fill of people who were already in `owner_`'s crew before this contract existed.
    function seedCrew(address owner_, address[] calldata people) external onlyOwner {
        if (people.length > MAX_SEED) revert TooMany();
        for (uint256 i; i < people.length; ++i) {
            if (people[i] == address(0) || inCrew[owner_][people[i]]) continue;
            inCrew[owner_][people[i]] = true;
            emit CrewAdded(owner_, people[i]);
        }
    }

    function setCallbackGasLimit(uint64 gasLimit_) external onlyOwner {
        callbackGasLimit = gasLimit_;
        emit CallbackGasLimitSet(gasLimit_);
    }

    /// @notice Pay outstanding system debt (needs an lREACT balance).
    function coverDebt() external {
        _coverDebt();
    }
}
