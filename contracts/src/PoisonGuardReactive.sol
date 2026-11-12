// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {AbstractReactive} from "reactive-lib-omni/base/AbstractReactive.sol";
import {ISystemContract} from "reactive-lib-omni/interfaces/ISystemContract.sol";

/// @title PoisonGuardReactive (Reactive Lasna)
/// @notice Watches ContactRegistry on the origin chain, mirrors every owner's contacts, and watches ERC-20
///         `Transfer` events into AND out of each owner who has at least one contact. When the other party is
///         not a contact but shares the first N and last N hex chars with one (address poisoning), it requests
///         a callback that makes `ContactRegistry.flagAddress(...)` flag that address on-chain.
///
/// @dev Reactive Omni style: no RVM, no vmOnly. `react` returns (never reverts) on anything that does not
///      match, because reverts are still billed. We never subscribe to the registry's `AddressFlagged`
///      (that would create a loop). The reactive side cannot read the registry, so "already flagged" means
///      "we already requested a flag callback for this (owner, suspect)"; if an owner later unflags a false
///      positive, we will not re-flag it.
contract PoisonGuardReactive is Ownable, AbstractReactive {
    // ------------------------------------------------------------------ constants
    uint256 public constant CONTACT_ADDED_TOPIC0 = uint256(keccak256("ContactAdded(address,address,string,string)"));
    uint256 public constant CONTACT_REMOVED_TOPIC0 = uint256(keccak256("ContactRemoved(address,address)"));
    uint256 public constant TRANSFER_TOPIC0 = uint256(keccak256("Transfer(address,address,uint256)"));

    uint8 public constant REASON_LOOKALIKE = 1;
    uint8 public constant REASON_DUST = 2;
    uint256 public constant MAX_CONTACTS = 20; // mirrors ContactRegistry.MAX_CONTACTS (caps the match loop)
    uint8 public constant MAX_N = 20; // 2 * 20 hex chars = the whole address

    // ------------------------------------------------------------------ config
    address public immutable registry;
    uint256 public immutable originChainId;

    /// @notice Number of leading AND trailing hex characters that must match a contact.
    uint8 public matchN;
    /// @notice DUST rule (off by default): flag incoming transfers from non-contacts with amount <= threshold.
    bool public dustEnabled;
    uint256 public dustThreshold;
    uint64 public callbackGasLimit = 250_000;

    // ------------------------------------------------------------------ mirror state
    mapping(address owner => address[]) private _contacts;
    mapping(address owner => mapping(address addr => bool)) public isMirroredContact;
    /// @notice True while Transfer subscriptions for this owner are active (owner has >= 1 contact).
    mapping(address owner => bool) public watched;
    /// @notice A flag callback was already requested for (owner, suspect).
    mapping(address owner => mapping(address suspect => bool)) public flagRequested;

    // ------------------------------------------------------------------ errors / events
    error ZeroRegistry();
    error InvalidN(uint8 n);

    event ContactMirrored(address indexed owner, address indexed contact);
    event ContactUnmirrored(address indexed owner, address indexed contact);
    event WatchStarted(address indexed owner);
    event WatchStopped(address indexed owner);
    event FlagRequested(address indexed owner, address indexed suspect, uint8 reason);
    event MatchNSet(uint8 n);
    event DustConfigSet(bool enabled, uint256 threshold);
    event CallbackGasLimitSet(uint64 gasLimit);

    constructor(address registry_, uint256 originChainId_, uint8 n_) payable Ownable(msg.sender) {
        if (registry_ == address(0)) revert ZeroRegistry();
        _checkN(n_);
        registry = registry_;
        originChainId = originChainId_;
        matchN = n_;

        _subscribe(originChainId_, registry_, CONTACT_ADDED_TOPIC0, REACTIVE_IGNORE, REACTIVE_IGNORE);
        _subscribe(originChainId_, registry_, CONTACT_REMOVED_TOPIC0, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    // ------------------------------------------------------------------ reactive entry point

    function react(LogRecord calldata log_) external override onlySystem {
        // opCode == number of topics. ContactAdded/Removed and ERC-20 Transfer all have exactly 3.
        // ERC-721 Transfer has 4 topics (opCode 4) and falls through here.
        if (log_.opCode != 3 || log_.chainId != originChainId) return;

        if (log_.contractAddress == registry) {
            if (log_.topic0 == CONTACT_ADDED_TOPIC0) _onContactAdded(log_);
            else if (log_.topic0 == CONTACT_REMOVED_TOPIC0) _onContactRemoved(log_);
        } else if (log_.topic0 == TRANSFER_TOPIC0) {
            _onTransfer(log_);
        }
    }

    // ------------------------------------------------------------------ contact mirror

    function _onContactAdded(LogRecord calldata log_) internal {
        (bool ok, address owner, address contact) = _decodeTwo(log_);
        if (!ok || owner == address(0) || contact == address(0)) return;
        if (isMirroredContact[owner][contact] || _contacts[owner].length >= MAX_CONTACTS) return;

        _contacts[owner].push(contact);
        isMirroredContact[owner][contact] = true;
        emit ContactMirrored(owner, contact);

        if (!watched[owner]) {
            watched[owner] = true;
            _watchTransfers(owner);
            emit WatchStarted(owner);
        }
    }

    function _onContactRemoved(LogRecord calldata log_) internal {
        (bool ok, address owner, address contact) = _decodeTwo(log_);
        if (!ok || !isMirroredContact[owner][contact]) return;

        address[] storage list = _contacts[owner];
        uint256 len = list.length;
        for (uint256 i; i < len; i++) {
            if (list[i] == contact) {
                list[i] = list[len - 1];
                list.pop();
                break;
            }
        }
        delete isMirroredContact[owner][contact];
        emit ContactUnmirrored(owner, contact);

        if (list.length == 0 && watched[owner]) {
            watched[owner] = false;
            _unwatchTransfers(owner);
            emit WatchStopped(owner);
        }
    }

    // ------------------------------------------------------------------ transfers

    function _onTransfer(LogRecord calldata log_) internal {
        if ((log_.topic1 | log_.topic2) >> 160 != 0) return; // not a clean address topic
        address from = address(uint160(log_.topic1));
        address to = address(uint160(log_.topic2));

        bool hasAmount = log_.data.length == 32;
        uint256 amount = hasAmount ? abi.decode(log_.data, (uint256)) : 0;

        _inspect(to, from, true, hasAmount, amount); // incoming to `to`
        _inspect(from, to, false, hasAmount, amount); // outgoing from `from`
    }

    function _inspect(address owner, address suspect, bool incoming, bool hasAmount, uint256 amount) internal {
        if (!watched[owner]) return;
        if (suspect == address(0) || suspect == owner) return; // mints, burns, self transfers
        if (isMirroredContact[owner][suspect] || flagRequested[owner][suspect]) return;

        uint8 reason;
        if (_isLookalike(owner, suspect)) {
            reason = REASON_LOOKALIKE;
        } else if (incoming && dustEnabled && hasAmount && amount <= dustThreshold) {
            reason = REASON_DUST;
        } else {
            return;
        }

        flagRequested[owner][suspect] = true;
        _requestFlag(owner, suspect, reason);
        emit FlagRequested(owner, suspect, reason);
    }

    /// @dev True if `suspect` shares the first N and last N hex chars (4N bits each) with any contact of `owner`.
    function _isLookalike(address owner, address suspect) internal view returns (bool) {
        uint256 bits = uint256(matchN) * 4;
        uint160 s = uint160(suspect);
        uint160 sPrefix = s >> (160 - bits);
        uint160 sSuffix = s & uint160((uint256(1) << bits) - 1);

        address[] storage list = _contacts[owner];
        uint256 len = list.length;
        for (uint256 i; i < len; i++) {
            uint160 c = uint160(list[i]);
            if ((c >> (160 - bits)) == sPrefix && (c & uint160((uint256(1) << bits) - 1)) == sSuffix) {
                return true;
            }
        }
        return false;
    }


    // ------------------------------------------------------------------ callback

    function _requestFlag(address owner, address suspect, uint8 reason) internal {
        // First payload argument MUST be address(0): Reactive overwrites it with this contract's address.
        bytes memory payload =
            abi.encodeWithSignature("flagAddress(address,address,address,uint8)", address(0), owner, suspect, reason);
        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: originChainId, recipient: registry, gasLimit: callbackGasLimit, payload: payload
            })
        );
    }

    // ------------------------------------------------------------------ subscriptions

    function _watchTransfers(address owner) internal {
        uint256 o = uint256(uint160(owner));
        _subscribe(originChainId, address(0), TRANSFER_TOPIC0, REACTIVE_IGNORE, o); // incoming: topic2 = owner
        _subscribe(originChainId, address(0), TRANSFER_TOPIC0, o, REACTIVE_IGNORE); // outgoing: topic1 = owner
    }

    function _unwatchTransfers(address owner) internal {
        uint256 o = uint256(uint160(owner));
        _unsubscribe(originChainId, address(0), TRANSFER_TOPIC0, REACTIVE_IGNORE, o);
        _unsubscribe(originChainId, address(0), TRANSFER_TOPIC0, o, REACTIVE_IGNORE);
    }

    /// @dev topic3 is always the wildcard (none of our events has a 3rd indexed argument).
    function _subscribe(uint256 chainId_, address contract_, uint256 t0, uint256 t1, uint256 t2) internal {
        SYSTEM.subscribe(chainId_, contract_, t0, t1, t2, REACTIVE_IGNORE);
    }

    /// @dev Must match the original subscription exactly or it fails silently.
    function _unsubscribe(uint256 chainId_, address contract_, uint256 t0, uint256 t1, uint256 t2) internal {
        SYSTEM.unsubscribe(chainId_, contract_, t0, t1, t2, REACTIVE_IGNORE);
    }

    function _decodeTwo(LogRecord calldata log_) private pure returns (bool ok, address a, address b) {
        if ((log_.topic1 | log_.topic2) >> 160 != 0) return (false, address(0), address(0));
        return (true, address(uint160(log_.topic1)), address(uint160(log_.topic2)));
    }

    // ------------------------------------------------------------------ owner config

    function setMatchN(uint8 n_) external onlyOwner {
        _checkN(n_);
        matchN = n_;
        emit MatchNSet(n_);
    }

    /// @notice Threshold is in raw token units (it is not decimal-aware across tokens).
    function setDustConfig(bool enabled_, uint256 threshold_) external onlyOwner {
        dustEnabled = enabled_;
        dustThreshold = threshold_;
        emit DustConfigSet(enabled_, threshold_);
    }

    function setCallbackGasLimit(uint64 gasLimit_) external onlyOwner {
        callbackGasLimit = gasLimit_;
        emit CallbackGasLimitSet(gasLimit_);
    }

    function _checkN(uint8 n_) internal pure {
        if (n_ == 0 || n_ > MAX_N) revert InvalidN(n_);
    }

    // ------------------------------------------------------------------ views / billing

    function getMirroredContacts(address owner) external view returns (address[] memory) {
        return _contacts[owner];
    }

    function isLookalike(address owner, address suspect) external view returns (bool) {
        return _isLookalike(owner, suspect);
    }

    /// @notice Pay outstanding system debt (needs an lREACT balance).
    function coverDebt() external {
        _coverDebt();
    }
}
