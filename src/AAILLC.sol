// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./ComplianceSecurityToken.sol";
import "./SFFEscrowVesting.sol";

contract AAILLC {
    bytes32 public founderHash;
    bytes32 public hostAgreementHash;
    bytes public holdingWalletVC;
    bytes32[] public PCIList;
    mapping(bytes32 => address) public tokenRegistry;
    address public sffEscrow;
    address public controller;

    event HostAgreementRegistered(bytes32 hash);
    event PCIRegistered(bytes32 pci);
    event TokenIssued(bytes32 tokenId, address token);
    event TrancheReleased(uint8 tranche, uint256 amount, bytes attestation);
    event BuybackRequested(bytes data);

    modifier onlyController() { require(msg.sender == controller, "not controller"); _; }

    constructor(bytes32 founderHash_, bytes32 hostAgreementHash_, bytes memory holdingWalletVC_, address sffEscrow_, address controller_) {
        founderHash = founderHash_;
        hostAgreementHash = hostAgreementHash_;
        holdingWalletVC = holdingWalletVC_;
        sffEscrow = sffEscrow_;
        controller = controller_;
        emit HostAgreementRegistered(hostAgreementHash_);
    }

    function registerPCI(bytes32 metadataHash) external onlyController {
        require(metadataHash != bytes32(0), "bad pci");
        PCIList.push(metadataHash);
        emit PCIRegistered(metadataHash);
    }

    function issueSecurityToken(bytes calldata /*tokenSpec*/ ) external onlyController returns (bytes32 tokenId, address token) {
        ComplianceSecurityToken t = new ComplianceSecurityToken(address(this), controller);
        token = address(t);
        // default whitelist controller and LLC itself
        t.setWhitelist(controller, true);
        t.setWhitelist(address(this), true);

        tokenId = keccak256(abi.encode(token, block.timestamp, PCIList.length));
        tokenRegistry[tokenId] = token;
        emit TokenIssued(tokenId, token);
    }

    function mint(bytes32 tokenId, address to, uint256 amount) external onlyController {
        address token = tokenRegistry[tokenId];
        require(token != address(0), "token not found");
        ComplianceSecurityToken(token).mint(to, amount);
    }

    function proposeDistribution(uint256 /*amount*/ ) external onlyController {
        // In a full implementation, this would table a distribution proposal
    }

    function triggerVesting(uint8 trancheId, bytes calldata evidence) external onlyController {
        SFFEscrowVesting(sffEscrow).release(address(this), trancheId, evidence);
        emit TrancheReleased(trancheId, 0, evidence);
    }

    function initiateBuyback(bytes calldata valuationData) external onlyController {
        emit BuybackRequested(valuationData);
    }
}
