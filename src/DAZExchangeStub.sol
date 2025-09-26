// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./ComplianceSecurityToken.sol";

contract DAZExchangeStub {
    address public operator;
    mapping(address => bool) public listed;
    mapping(address => bool) public kyc;

    event OperatorUpdated(address indexed operator);
    event Listed(address indexed token);
    event Trade(address indexed token, address indexed from, address indexed to, uint256 amount);

    modifier onlyOperator() { require(msg.sender == operator, "not operator"); _; }

    constructor(address operator_) {
        operator = operator_;
        emit OperatorUpdated(operator_);
    }

    function setOperator(address operator_) external onlyOperator {
        operator = operator_;
        emit OperatorUpdated(operator_);
    }

    function setKYC(address who, bool allowed) external onlyOperator {
        kyc[who] = allowed;
    }

    function list(address token) external onlyOperator {
        listed[token] = true;
        emit Listed(token);
    }

    function trade(address token, address to, uint256 amount) external {
        require(listed[token], "not listed");
        require(kyc[msg.sender] && kyc[to], "KYC");
        // Pull tokens from the trader (msg.sender) using allowance set for the exchange contract
        ComplianceSecurityToken(token).transferFromWithData(msg.sender, to, amount, new bytes(0));
        emit Trade(token, msg.sender, to, amount);
    }
}
