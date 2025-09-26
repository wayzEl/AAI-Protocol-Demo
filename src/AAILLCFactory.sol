// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./SovereignRegistry.sol";
import "./AAILLC.sol";

contract AAILLCFactory {
    address public owner;
    SovereignRegistry public registry;

    event FactoryReady(address owner, address registry);
    event LLCDeployed(address indexed llc, bytes32 founderHash, bytes32 hostAgreementHash, address controller, address sffEscrow);

    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

    constructor(SovereignRegistry _registry) {
        owner = msg.sender;
        registry = _registry;
        emit FactoryReady(owner, address(registry));
    }

    function create(bytes32 founderHash, bytes32 hostAgreementHash, bytes memory holdingWalletVC, address controller, address sffEscrow)
        external
        returns (address llc)
    {
        AAILLC n = new AAILLC(founderHash, hostAgreementHash, holdingWalletVC, sffEscrow, controller);
        llc = address(n);
        registry.registerLLC(llc, founderHash, hostAgreementHash);
        emit LLCDeployed(llc, founderHash, hostAgreementHash, controller, sffEscrow);
    }

    function setRegistry(SovereignRegistry _registry) external onlyOwner {
        registry = _registry;
    }
}
