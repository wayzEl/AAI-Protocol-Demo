// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SovereignRegistry {
    address public owner;
    address public protocol;
    address public factory;

    mapping(bytes32 => bool) public hostAgreements;
    mapping(address => bool) public isLLC;

    event RegistryReady(address indexed owner);
    event ProtocolUpdated(address indexed protocol);
    event FactoryUpdated(address indexed factory);
    event HostAgreementRecorded(bytes32 indexed docHash, address indexed issuer, uint256 timestamp);
    event LLCRegistered(address indexed llc, bytes32 founderHash, bytes32 hostAgreementHash);

    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }
    modifier onlyProtocol() { require(msg.sender == protocol, "not protocol"); _; }
    modifier onlyProtocolOrFactory() { require(msg.sender == protocol || msg.sender == factory, "not authorized"); _; }

    constructor() {
        owner = msg.sender;
        emit RegistryReady(owner);
    }

    function setProtocol(address _protocol) external onlyOwner {
        protocol = _protocol;
        emit ProtocolUpdated(_protocol);
    }

    function setFactory(address _factory) external onlyOwner {
        factory = _factory;
        emit FactoryUpdated(_factory);
    }

    function recordHostAgreement(bytes32 docHash) external onlyProtocol returns (bool) {
        require(docHash != bytes32(0), "bad hash");
        require(!hostAgreements[docHash], "exists");
        hostAgreements[docHash] = true;
        emit HostAgreementRecorded(docHash, msg.sender, block.timestamp);
        return true;
    }

    function registerLLC(address llc, bytes32 founderHash, bytes32 hostAgreementHash) external onlyProtocolOrFactory {
        require(llc != address(0), "zero llc");
        isLLC[llc] = true;
        emit LLCRegistered(llc, founderHash, hostAgreementHash);
    }
}
