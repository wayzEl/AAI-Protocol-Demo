// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "src/SovereignRegistry.sol";
import "src/AAILLCFactory.sol";
import "src/AAIProtocol.sol";
import "src/SFFEscrowVesting.sol";

contract BasicDeployTest {
    function testDeployAndGovern() public {
        SovereignRegistry reg = new SovereignRegistry();
        AAILLCFactory factory = new AAILLCFactory(reg);
        AAIProtocol protocol = new AAIProtocol(reg, factory);
        SFFEscrowVesting escrow = new SFFEscrowVesting(address(this));

        reg.setProtocol(address(protocol));
        reg.setFactory(address(factory));

        // Propose and enact a Host Agreement record
        bytes32 docHash = keccak256("host agreement");
        uint256 id = protocol.propose(protocol.REGISTER_HOST_AGREEMENT(), abi.encode(docHash));
        protocol.voteState(id, true);
        protocol.votePublic(id, true, 1);
        protocol.enact(id);
        require(reg.hostAgreements(docHash), "host not recorded");

        // Propose and enact an AAI LLC creation
        bytes memory vc = bytes("vc");
        address controller = address(this);
        bytes32 founder = keccak256("founder");
        bytes memory data = abi.encode(founder, docHash, vc, controller, address(escrow));
        uint256 id2 = protocol.propose(protocol.CREATE_AAI_LLC(), data);
        protocol.voteState(id2, true);
        protocol.votePublic(id2, true, 1);
        protocol.enact(id2);
    }
}
