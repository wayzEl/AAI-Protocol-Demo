// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SFFEscrowVesting {
    address public owner;
    address public OAG;

    mapping(address => bool) public allowedLLC;
    mapping(address => mapping(uint8 => bool)) public trancheReleased;

    event OAGUpdated(address indexed OAG);
    event AllowedLLCUpdated(address indexed llc, bool allowed);
    event TrancheReleased(uint8 indexed trancheId, uint256 amount, bytes attestation, address indexed llc);

    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

    constructor(address OAG_) {
        owner = msg.sender;
        OAG = OAG_;
        emit OAGUpdated(OAG_);
    }

    function setOAG(address OAG_) external onlyOwner {
        OAG = OAG_;
        emit OAGUpdated(OAG_);
    }

    function setAllowedLLC(address llc, bool allowed) external onlyOwner {
        allowedLLC[llc] = allowed;
        emit AllowedLLCUpdated(llc, allowed);
    }

    function release(address llc, uint8 trancheId, bytes calldata attestation) external {
        require(msg.sender == OAG || (msg.sender == llc && allowedLLC[llc]), "unauthorized");
        trancheReleased[llc][trancheId] = true;
        emit TrancheReleased(trancheId, 0, attestation, llc);
    }

    function clawback(bytes calldata /*reason*/ ) external onlyOwner {
        // TODO: implement clawback mechanics for production
    }
}
