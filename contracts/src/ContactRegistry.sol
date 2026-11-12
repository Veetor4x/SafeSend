// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {AbstractPayer} from "reactive-lib-omni/base/AbstractPayer.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";

/// @title ContactRegistry (Base Sepolia)
/// @notice Per-owner address book with on-chain scam flags. Only an owner edits their own contacts;
///         only the Reactive callback (via the callback proxy, from the registered reactive contract)
///         can flag an address. Callbacks are billed to this contract, so it holds ETH and exposes `coverDebt()`.
/// @dev Times are `block.timestamp` only (Base Sepolia has 200 ms blocks, never use block numbers).
contract ContactRegistry is Ownable, AbstractPayer {
    uint8 public constant REASON_LOOKALIKE = 1;
    uint8 public constant REASON_DUST = 2;
    uint256 public constant MAX_CONTACTS = 20;

    struct Contact {
        address addr;
        string label;
        string avatarURI;
        bool verified; // true when the owner adds it
    }

    struct FlagInfo {
        uint8 reason; // 0 = not flagged
        uint64 flaggedAt;
    }

    error ZeroAddress();
    error SelfContact();
    error DuplicateContact(address addr);
    error NotAContact(address addr);
    error TooManyContacts();
    error ContactIsFlagged(address addr);
    error NotFlagged(address addr);
    error NotCallbackProxy(address caller);
    error NotReactive(address rvmSender);
    error ReactiveNotSet();
    error ReactiveAlreadySet();
    error InvalidReason(uint8 reason);

    event ContactAdded(address indexed owner, address indexed addr, string label, string avatarURI);
    event ContactRemoved(address indexed owner, address indexed addr);
    event AddressFlagged(address indexed owner, address indexed addr, uint8 reason, uint256 flaggedAt);
    event AddressUnflagged(address indexed owner, address indexed addr);
    event ReactiveSet(address reactive);

    /// @notice The reactive contract allowed to trigger flags (set once).
    address public reactive;

    mapping(address owner => Contact[]) private _contacts;
    /// @dev 1-based index into `_contacts[owner]`; 0 means "not a contact".
    mapping(address owner => mapping(address addr => uint256)) private _index;
    mapping(address owner => mapping(address addr => FlagInfo)) private _flags;

    constructor(IPayable callbackProxy_, address owner_) Ownable(owner_) AbstractPayer(callbackProxy_) {}

    // ---------------------------------------------------------------- contacts (owner = msg.sender)

    function addContact(address addr, string calldata label, string calldata avatarURI) external {
        if (addr == address(0)) revert ZeroAddress();
        if (addr == msg.sender) revert SelfContact();
        if (_index[msg.sender][addr] != 0) revert DuplicateContact(addr);
        if (_flags[msg.sender][addr].reason != 0) revert ContactIsFlagged(addr); // unflag first
        if (_contacts[msg.sender].length >= MAX_CONTACTS) revert TooManyContacts();

        _contacts[msg.sender].push(Contact(addr, label, avatarURI, true));
        _index[msg.sender][addr] = _contacts[msg.sender].length;
        emit ContactAdded(msg.sender, addr, label, avatarURI);
    }

    function removeContact(address addr) external {
        uint256 idx = _index[msg.sender][addr];
        if (idx == 0) revert NotAContact(addr);

        Contact[] storage list = _contacts[msg.sender];
        uint256 last = list.length;
        if (idx != last) {
            Contact storage moved = list[last - 1];
            list[idx - 1] = moved;
            _index[msg.sender][moved.addr] = idx;
        }
        list.pop();
        delete _index[msg.sender][addr];
        emit ContactRemoved(msg.sender, addr);
    }

    // ---------------------------------------------------------------- flags

    /// @notice Callback target. `rvmSender` is overwritten by Reactive with the reactive contract's address.
    /// @dev Existing contacts are never flagged and repeat flags keep the first timestamp; both return
    ///      silently so a harmless duplicate callback does not show up as a failure.
    function flagAddress(address rvmSender, address owner, address suspect, uint8 reason) external {
        if (msg.sender != address(_SERVICE_PROVIDER)) revert NotCallbackProxy(msg.sender);
        if (reactive == address(0)) revert ReactiveNotSet();
        if (rvmSender != reactive) revert NotReactive(rvmSender);
        if (reason != REASON_LOOKALIKE && reason != REASON_DUST) revert InvalidReason(reason);
        if (owner == address(0) || suspect == address(0)) revert ZeroAddress();

        if (_index[owner][suspect] != 0) return;
        if (_flags[owner][suspect].reason != 0) return;

        _flags[owner][suspect] = FlagInfo(reason, uint64(block.timestamp));
        emit AddressFlagged(owner, suspect, reason, block.timestamp);
    }

    /// @notice An owner clears a flag on their own list (e.g. a false positive).
    function unflag(address addr) external {
        if (_flags[msg.sender][addr].reason == 0) revert NotFlagged(addr);
        delete _flags[msg.sender][addr];
        emit AddressUnflagged(msg.sender, addr);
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

    function getContacts(address owner) external view returns (Contact[] memory) {
        return _contacts[owner];
    }

    function contactCount(address owner) external view returns (uint256) {
        return _contacts[owner].length;
    }

    function isContact(address owner, address addr) public view returns (bool) {
        return _index[owner][addr] != 0;
    }

    /// @notice True if `addr` is a (verified) contact of `owner` and not flagged.
    function isVerifiedContact(address owner, address addr) external view returns (bool) {
        uint256 idx = _index[owner][addr];
        return idx != 0 && _contacts[owner][idx - 1].verified && _flags[owner][addr].reason == 0;
    }

    function isFlagged(address owner, address addr) external view returns (bool) {
        return _flags[owner][addr].reason != 0;
    }

    function flagReason(address owner, address addr) external view returns (uint8) {
        return _flags[owner][addr].reason;
    }

    function flaggedAt(address owner, address addr) external view returns (uint256) {
        return _flags[owner][addr].flaggedAt;
    }

    function callbackProxy() external view returns (address) {
        return address(_SERVICE_PROVIDER);
    }
}
