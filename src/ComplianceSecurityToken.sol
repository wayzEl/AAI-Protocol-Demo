// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ComplianceSecurityToken {
    string public name = "AAI Compliance Token";
    string public symbol = "AAIC";
    uint8 public decimals = 18;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => bool) public whitelist;
    mapping(address => mapping(address => uint256)) public allowance;

    address public llc;
    address public admin;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Mint(address indexed to, uint256 value);
    event WhitelistUpdated(address indexed who, bool allowed);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    modifier onlyAdmin() { require(msg.sender == admin, "not admin"); _; }
    modifier onlyLLCOrAdmin() { require(msg.sender == llc || msg.sender == admin, "not llc/admin"); _; }

    constructor(address llc_, address admin_) {
        llc = llc_;
        admin = admin_;
        whitelist[admin] = true;
        whitelist[llc] = true;
    }

    function setWhitelist(address who, bool allowed) external onlyLLCOrAdmin {
        whitelist[who] = allowed;
        emit WhitelistUpdated(who, allowed);
    }

    function isWhitelisted(address who) public view returns (bool) {
        return whitelist[who];
    }

    function transferWithData(address to, uint256 amount, bytes calldata /*data*/ ) external returns (bool) {
        require(isWhitelisted(msg.sender) && isWhitelisted(to), "KYC required");
        require(balanceOf[msg.sender] >= amount, "insufficient");
        unchecked {
            balanceOf[msg.sender] -= amount;
            balanceOf[to] += amount;
        }
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function mint(address to, uint256 amount) external onlyLLCOrAdmin {
        require(isWhitelisted(to), "receiver not whitelisted");
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Mint(to, amount);
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFromWithData(address from, address to, uint256 amount, bytes calldata /*data*/ ) external returns (bool) {
        require(isWhitelisted(from) && isWhitelisted(to), "KYC required");
        require(balanceOf[from] >= amount, "insufficient");
        if (msg.sender != from) {
            uint256 allowed = allowance[from][msg.sender];
            require(allowed >= amount, "allowance");
            unchecked { allowance[from][msg.sender] = allowed - amount; }
        }
        unchecked {
            balanceOf[from] -= amount;
            balanceOf[to] += amount;
        }
        emit Transfer(from, to, amount);
        return true;
    }
}
