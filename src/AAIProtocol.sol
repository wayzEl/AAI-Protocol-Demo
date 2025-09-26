// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./SovereignRegistry.sol";
import "./AAILLCFactory.sol";

contract AAIProtocol {
    address public owner;
    SovereignRegistry public registry;
    AAILLCFactory public factory;

    uint256 public stateThreshold = 1;
    uint256 public publicThreshold = 1;

    bytes4 public constant REGISTER_HOST_AGREEMENT = bytes4(keccak256("REGISTER_HOST_AGREEMENT"));
    bytes4 public constant CREATE_AAI_LLC = bytes4(keccak256("CREATE_AAI_LLC"));

    struct Proposal {
        bytes4 pType;
        bytes data;
        uint256 stateYes;
        uint256 publicYes;
        bool executed;
    }

    uint256 public lastProposalId;
    mapping(uint256 => Proposal) public proposals;

    event ProtocolReady(address owner, address registry, address factory);
    event ProposalCreated(uint256 indexed id, bytes4 pType, address indexed proposer);
    event VotedState(uint256 indexed id, address voter, bool support, uint256 newYes);
    event VotedPublic(uint256 indexed id, address voter, bool support, uint256 newYes);
    event ProposalPassed(uint256 indexed id);
    event ProposalEnacted(uint256 indexed id);

    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

    constructor(SovereignRegistry _registry, AAILLCFactory _factory) {
        owner = msg.sender;
        registry = _registry;
        factory = _factory;
        emit ProtocolReady(owner, address(registry), address(factory));
    }

    function propose(bytes4 pType, bytes calldata data) external returns (uint256 id) {
        id = ++lastProposalId;
        proposals[id] = Proposal({pType: pType, data: data, stateYes: 0, publicYes: 0, executed: false});
        emit ProposalCreated(id, pType, msg.sender);
    }

    function voteState(uint256 id, bool support) external {
        require(id > 0 && id <= lastProposalId, "bad id");
        if (support) {
            proposals[id].stateYes += 1;
        }
        emit VotedState(id, msg.sender, support, proposals[id].stateYes);
        if (_passes(id)) {
            emit ProposalPassed(id);
        }
    }

    function votePublic(uint256 id, bool support, uint256 weight) external {
        require(id > 0 && id <= lastProposalId, "bad id");
        if (support) {
            proposals[id].publicYes += (weight == 0 ? 1 : weight);
        }
        emit VotedPublic(id, msg.sender, support, proposals[id].publicYes);
        if (_passes(id)) {
            emit ProposalPassed(id);
        }
    }

    function setThresholds(uint256 stateQ, uint256 publicQ) external onlyOwner {
        stateThreshold = stateQ;
        publicThreshold = publicQ;
    }

    function enact(uint256 id) external {
        Proposal storage p = proposals[id];
        require(!p.executed, "executed");
        require(_passes(id), "not passed");

        if (p.pType == REGISTER_HOST_AGREEMENT) {
            bytes32 docHash = abi.decode(p.data, (bytes32));
            registry.recordHostAgreement(docHash);
        } else if (p.pType == CREATE_AAI_LLC) {
            (bytes32 founderHash, bytes32 hostAgreementHash, bytes memory holdingWalletVC, address controller, address sffEscrow) =
                abi.decode(p.data, (bytes32, bytes32, bytes, address, address));
            address llc = factory.create(founderHash, hostAgreementHash, holdingWalletVC, controller, sffEscrow);
            llc; // silence unused var
        } else {
            revert("unsupported type");
        }

        p.executed = true;
        emit ProposalEnacted(id);
    }

    function _passes(uint256 id) internal view returns (bool) {
        Proposal storage p = proposals[id];
        return p.stateYes >= stateThreshold && p.publicYes >= publicThreshold;
    }
}
