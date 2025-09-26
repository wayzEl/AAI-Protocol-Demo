// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract PCIRegistry {
    struct PCI {
        bytes32 pciHash;
        bytes32[] evidence;
        address[] oracleSet;
    }

    mapping(bytes32 => PCI) public pcis;

    event PCIRegistered(bytes32 indexed pciHash, bytes32[] evidence);
    event EvidenceAppended(bytes32 indexed pciHash, bytes32 evidenceHash);
    event OracleSet(bytes32 indexed pciHash, address[] oracles);

    function register(bytes32 pciHash, bytes32[] calldata evidence) external {
        require(pciHash != bytes32(0), "bad hash");
        PCI storage p = pcis[pciHash];
        require(p.pciHash == bytes32(0), "exists");
        p.pciHash = pciHash;
        for (uint i = 0; i < evidence.length; i++) {
            p.evidence.push(evidence[i]);
        }
        emit PCIRegistered(pciHash, evidence);
    }

    function appendEvidence(bytes32 pciHash, bytes32 evidenceHash) external {
        PCI storage p = pcis[pciHash];
        require(p.pciHash != bytes32(0), "not found");
        p.evidence.push(evidenceHash);
        emit EvidenceAppended(pciHash, evidenceHash);
    }

    function setOracle(bytes32 pciHash, address[] calldata oracleSet) external {
        PCI storage p = pcis[pciHash];
        require(p.pciHash != bytes32(0), "not found");
        p.oracleSet = oracleSet;
        emit OracleSet(pciHash, oracleSet);
    }
}
