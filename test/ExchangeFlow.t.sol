// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "src/SovereignRegistry.sol";
import "src/AAILLCFactory.sol";
import "src/AAILLC.sol";
import "src/ComplianceSecurityToken.sol";
import "src/DAZExchangeStub.sol";
import "src/SFFEscrowVesting.sol";

contract ExchangeFlowTest {
    function testIssueTokenAndKYCTrade() public {
        // Core infra
        SovereignRegistry reg = new SovereignRegistry();
        AAILLCFactory factory = new AAILLCFactory(reg);
        SFFEscrowVesting escrow = new SFFEscrowVesting(address(this));
        // Authorize factory in registry for LLC registration
        reg.setFactory(address(factory));

        // Create LLC via factory (controller = this)
        bytes32 founder = keccak256("founder");
        bytes32 hostAgreementHash = keccak256("host");
        bytes memory vc = bytes("vc");
        address controller = address(this);
        address llcAddr = factory.create(founder, hostAgreementHash, vc, controller, address(escrow));
        AAILLC llc = AAILLC(llcAddr);

        // Issue security token and whitelist participants
        (bytes32 tokenId, address tokenAddr) = llc.issueSecurityToken(new bytes(0));
        ComplianceSecurityToken token = ComplianceSecurityToken(tokenAddr);

        address trader = address(this);
        address recipient = address(0xBEEF);

        // Whitelist for token-level KYC (admin = controller = this)
        token.setWhitelist(trader, true);
        token.setWhitelist(recipient, true);

        // Mint tokens to trader
        llc.mint(tokenId, trader, 100 ether);

        // Deploy exchange (operator = this), list token, set KYC
        DAZExchangeStub ex = new DAZExchangeStub(address(this));
        ex.list(tokenAddr);
        ex.setKYC(trader, true);
        ex.setKYC(recipient, true);

        // Approve exchange to pull funds
        token.approve(address(ex), 50 ether);

        uint256 beforeTrader = token.balanceOf(trader);
        uint256 beforeRecipient = token.balanceOf(recipient);

        // Execute KYC-gated trade: trader -> recipient
        ex.trade(tokenAddr, recipient, 50 ether);

        require(token.balanceOf(trader) == beforeTrader - 50 ether, "trader balance");
        require(token.balanceOf(recipient) == beforeRecipient + 50 ether, "recipient balance");
    }
}
