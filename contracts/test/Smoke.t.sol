// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test, Vm} from "forge-std/Test.sol";
import {IReactive} from "reactive-lib-omni/interfaces/IReactive.sol";
import {ISystemContract} from "reactive-lib-omni/interfaces/ISystemContract.sol";
import {IPayable} from "reactive-lib-omni/interfaces/IPayable.sol";
import {PingOrigin} from "../src/smoke/PingOrigin.sol";
import {PingReactive} from "../src/smoke/PingReactive.sol";
import {PingReceiver} from "../src/smoke/PingReceiver.sol";
import {MockSystem} from "./mocks/MockSystem.sol";

contract SmokeTest is Test {
    address constant SYSTEM = 0x8888888888888888888888888888888888888888;
    address constant PROXY = 0x476F44b11F5C942c58f4c8E3d0300E5710743585;
    uint256 constant BASE = 84532;

    MockSystem sys;
    PingOrigin origin;
    PingReceiver receiver;
    PingReactive reactive;
    address alice = makeAddr("alice");

    function setUp() public {
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        origin = new PingOrigin();
        receiver = new PingReceiver(IPayable(payable(PROXY)));
        reactive = new PingReactive(BASE, address(origin), BASE, address(receiver));
        receiver.setReactive(address(reactive));
    }

    function _log(uint256 opCode, uint256 topic0, address emitter, uint256 id)
        internal
        view
        returns (IReactive.LogRecord memory)
    {
        return IReactive.LogRecord({
            chainId: BASE,
            contractAddress: emitter,
            topic0: topic0,
            topic1: uint256(uint160(alice)),
            topic2: id,
            topic3: 0,
            data: "",
            blockNumber: 1,
            opCode: opCode,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
    }

    function test_constructorSubscribes() public view {
        assertEq(sys.subsLength(), 1);
        (uint256 c, address t, uint256 t0,,,) = sys.subs(0);
        assertEq(c, BASE);
        assertEq(t, address(origin));
        assertEq(t0, uint256(keccak256("Ping(address,uint256,string)")));
    }

    function test_pingEmitsExpectedTopic() public {
        vm.recordLogs();
        vm.prank(alice);
        origin.ping("hi");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(logs[0].topics.length, 3);
        assertEq(uint256(logs[0].topics[0]), reactive.PING_TOPIC0());
    }

    function test_reactRequestsCallbackWithZeroFirstArg() public {
        IReactive.LogRecord memory l = _log(3, reactive.PING_TOPIC0(), address(origin), 7);
        vm.prank(SYSTEM);
        reactive.react(l);

        assertEq(sys.callbacksLength(), 1);
        ISystemContract.CallbackConfiguration_V_1_0 memory cfg = sys.callbackAt(0);
        assertEq(cfg.chainId, BASE);
        assertEq(cfg.recipient, address(receiver));
        assertEq(cfg.gasLimit, reactive.CALLBACK_GAS_LIMIT());
        bytes memory args = new bytes(cfg.payload.length - 4);
        for (uint256 i; i < args.length; i++) {
            args[i] = cfg.payload[i + 4];
        }
        (address first, address sender, uint256 id) = abi.decode(args, (address, address, uint256));
        assertEq(first, address(0));
        assertEq(sender, alice);
        assertEq(id, 7);
        assertEq(bytes4(cfg.payload), PingReceiver.onPing.selector);
    }

    function test_reactIgnoresNonMatching() public {
        vm.startPrank(SYSTEM);
        reactive.react(_log(2, reactive.PING_TOPIC0(), address(origin), 1)); // wrong opCode
        reactive.react(_log(3, reactive.PING_TOPIC0(), address(0xBEEF), 1)); // wrong emitter
        reactive.react(_log(3, 123, address(origin), 1)); // wrong topic0
        vm.stopPrank();
        assertEq(sys.callbacksLength(), 0);
    }

    function test_reactOnlySystem() public {
        IReactive.LogRecord memory l = _log(3, reactive.PING_TOPIC0(), address(origin), 1);
        vm.expectRevert();
        reactive.react(l);
    }

    function test_receiverAcceptsProxyWithReactive() public {
        vm.prank(PROXY);
        receiver.onPing(address(reactive), alice, 5);
        assertEq(receiver.pingCount(), 1);
        assertEq(receiver.lastId(), 5);
    }

    function test_receiverRejectsWrongCallerOrReactive() public {
        vm.expectRevert(abi.encodeWithSelector(PingReceiver.NotCallbackProxy.selector, address(this)));
        receiver.onPing(address(reactive), alice, 5);

        vm.prank(PROXY);
        vm.expectRevert(abi.encodeWithSelector(PingReceiver.NotReactive.selector, alice));
        receiver.onPing(alice, alice, 5);
    }

    function test_setReactiveOnce() public {
        vm.expectRevert(PingReceiver.ReactiveAlreadySet.selector);
        receiver.setReactive(address(1));
        PingReceiver r2 = new PingReceiver(IPayable(payable(PROXY)));
        vm.prank(alice);
        vm.expectRevert(PingReceiver.NotDeployer.selector);
        r2.setReactive(address(1));
    }

    function test_coverDebtPaysProxy() public {
        vm.deal(address(receiver), 1 ether);
        // The proxy address has no code in the test; etch the mock there to track `debt`.
        vm.etch(PROXY, address(new MockSystem()).code);
        MockSystem(payable(PROXY)).setDebt(address(receiver), 0.1 ether);
        receiver.coverDebt();
        assertEq(address(receiver).balance, 0.9 ether);
        assertEq(PROXY.balance, 0.1 ether);
    }
}
