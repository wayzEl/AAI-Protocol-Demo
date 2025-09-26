// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "forge-std/StdJson.sol";
import "forge-std/console2.sol";

import {AAIProtocol} from "src/AAIProtocol.sol";
import {SovereignRegistry} from "src/SovereignRegistry.sol";
import {AAILLCFactory} from "src/AAILLCFactory.sol";
import {AAILLC} from "src/AAILLC.sol";
import {ComplianceSecurityToken} from "src/ComplianceSecurityToken.sol";
import {DAZExchangeStub} from "src/DAZExchangeStub.sol";

contract DemoLLC is Script {
    using stdJson for string;

    bytes4 constant REGISTER_HOST_AGREEMENT = bytes4(keccak256("REGISTER_HOST_AGREEMENT"));
    bytes4 constant CREATE_AAI_LLC = bytes4(keccak256("CREATE_AAI_LLC"));

    function run() external {
        // Read deployed addresses written by script/deploy_local.sh
        string memory path = string.concat(vm.projectRoot(), "/frontend/addresses.json");
        string memory json = vm.readFile(path);

        address protocol = json.readAddress(".protocol");
        address registry = json.readAddress(".registry");
        address factory = json.readAddress(".factory");
        address escrow = json.readAddress(".escrow");
        address exchange = json.readAddress(".exchange");
        address deployer = json.readAddress(".deployer");

        vm.startBroadcast(); // use --private-key when running

        console2.log("Using protocol", protocol);
        console2.log("Using registry", registry);
        console2.log("Using factory", factory);
        console2.log("Using escrow", escrow);
        console2.log("Using exchange", exchange);
        console2.log("Broadcaster", msg.sender);

        AAIProtocol p = AAIProtocol(protocol);

        // Script A: Register Host Agreement
        bytes32 docHash = keccak256(abi.encodePacked("Host Agreement v0"));
        uint256 id1 = p.propose(REGISTER_HOST_AGREEMENT, abi.encode(docHash));
        p.voteState(id1, true);
        p.votePublic(id1, true, 1);
        p.enact(id1);
        console2.log("Recorded Host Agreement", docHash);

        // Script A: Create LLC
        bytes32 founderHash = keccak256(abi.encodePacked("Founder v0"));
        bytes memory holdingVC = bytes("vc");
        address controller = deployer;
        bytes memory data = abi.encode(founderHash, docHash, holdingVC, controller, escrow);
        uint256 id2 = p.propose(CREATE_AAI_LLC, data);
        p.voteState(id2, true);
        p.votePublic(id2, true, 1);

        vm.recordLogs();
        p.enact(id2);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        // Parse LLCDeployed
        bytes32 llcTopic = keccak256("LLCDeployed(address,bytes32,bytes32,address,address)");
        address llcAddr;
        for (uint256 i = 0; i < logs.length; i++) {
            Vm.Log memory L = logs[i];
            if (L.topics.length > 0 && L.topics[0] == llcTopic) {
                llcAddr = address(uint160(uint256(L.topics[1])));
                break;
            }
        }
        require(llcAddr != address(0), "LLC not found");
        console2.log("Created LLC", llcAddr);

        // Issue Token
        AAILLC llc = AAILLC(llcAddr);
        (bytes32 tokenId, address token) = llc.issueSecurityToken("");
        console2.logBytes32(tokenId);
        console2.log("Issued token", token);

        // Whitelist and Mint
        ComplianceSecurityToken cst = ComplianceSecurityToken(token);
        address trader = deployer;
        address recipient = address(uint160(uint256(keccak256("recipient")))); // deterministic demo addr

        cst.setWhitelist(trader, true);
        cst.setWhitelist(recipient, true);

        llc.mint(tokenId, trader, 100 ether);
        console2.log("Minted 100 to trader", trader);

        // Exchange listing and KYC
        DAZExchangeStub ex = DAZExchangeStub(exchange);
        ex.list(token);
        ex.setKYC(trader, true);
        ex.setKYC(recipient, true);

        // Approve and trade (from trader; broadcaster should be trader)
        cst.approve(exchange, 10 ether);
        ex.trade(token, recipient, 10 ether);

        console2.log("Trade executed from trader to recipient 10 units");

        vm.stopBroadcast();
    }
}
