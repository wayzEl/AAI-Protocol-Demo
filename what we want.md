# AAI Governance & Entity Creation — Devnet MVP

**Technical Documentation (zero assumed context)**

## 0) Who this is for

Engineering, government CIO/PS-ICT teams, central bank/treasury tech units, regulators, and policy counsel who need to *see* how AAI governance and on-chain entity formation would work in practice.

---

## 1) MVP goals (what we will prove)

1. A sovereign-style on-chain registry (“Sovereign Chain”) that records core governance acts and entity records under an **On-Chain Mandate**. 
2. A minimal **AAI Protocol** (smart contracts) to table proposals, vote, and enact outcomes (e.g., register a Host Agreement, form an AAI LLC). 
3. **AAI LLC** formation flow where the smart contract *is* the company; ownership = verified “Holding wallet”. 
4. **PCI (Project/Asset ID) registry** and token issuance hooks that link assets to evidence. 
5. **SFF escrow** logic that locks a **25% economic stake** in each AAI LLC at formation and releases by milestone attestations.  
6. Basic **DAZ exchange** stub with KYC allowlist (permissioned AMM/orderbook adapter). 

---

## 2) Core concepts (quick primer)

* **Sovereign Chain**: official public ledger (“immutable national ledger”) for governance acts, settlements, and identities; legally recognized record. **On-Chain Mandate** requires core acts to be recorded here. 
* **AAI Protocol**: codified rules & contracts—think “digital administrative law.” 
* **Tokens**:

  * **AAI Token** (governance), **SC Token** (settlement/fees).  
* **Digital ID**: non-transferable verifiable credential used for eligibility, voting, and wallet attestations (no raw PII on-chain).  
* **AAI LLC**: canonical smart-contract company; stores founding doc hash, Host Agreement hash, Holding wallet; exposes issuance/vesting/buyback APIs. 
* **SFF (Sovereign Future Fund)**: gets a public stake (policy e.g., 25%) that vests on public-benefit milestones; provides liquidity/credit enhancement.  

---

## 3) System architecture (MVP on a devnet)

### 3.1 On-chain contracts (minimal set)

* **SovereignRegistry** (root): stores canonical hashes for Host Agreements, registered AAI LLCs, and governance acts (event log = public record). (Mandate: record core acts on-chain.)  
* **AAIProtocol**: proposal lifecycle + bicameral vote tallies + enactment hooks (e.g., call AAILLCFactory.create, SovereignRegistry.recordHostAgreement). 
* **AAILLCFactory**: deploys **AAILLC** (see interface below).
* **AAILLC** (entity):
  **State**: `founderHash`, `hostAgreementHash`, `holdingWalletVC`, `PCIList`, `tokenRegistry`, `sffEscrowId`.
  **Functions**: `registerPCI(bytes32)`, `issueSecurityToken(bytes)`, `mint(bytes,address,uint256)`, `proposeDistribution(uint256)`, `triggerVesting(uint8,bytes)`, `initiateBuyback(bytes)`.
  **Events**: `HostAgreementRegistered`, `PCIRegistered`, `TokenIssued`, `TrancheReleased`, `BuybackRequested`. 
* **PCIRegistry**: `PCI_ID → evidenceHashes[]` and oracle pointers; used by tokens & vesting. 
* **SFFEscrowVesting**: holds SFF’s 25% economic tokens; releases via OAG/oracle attestations (multi-sig), supports clawback. 
* **ComplianceToken (ERC-1400/3643-style)**: security token with transfer-validation hook (KYC/allowlist, vesting, lockups, withholding). 
* **DAZExchangeStub**: permissioned AMM pool + orderbook adapter with whitelist hook & SFF liquidity hooks. 

### 3.2 Off-chain services (MVP stubs)

* **Digital-ID attestation service** (simulated verifier) → issues non-transferable VC mapped to wallet (no PII on-chain).  
* **OAG Attestor Emulator** + **Oracle Aggregator** (bank feed/IP registry/AML) → co-sign vesting tranches. 
* **Indexer & Public Dashboard** → stream on-chain events (proposals, vesting, trades) for transparency.

---

## 4) Governance model (what we actually demo)

### 4.1 Roles

* **State Forum** multisig (representatives); **Public Forum** (Digital-ID holders); **Council** aggregation + narrow **Sovereign Veto** backstop (for threats to sovereignty/solvency).  

### 4.2 Proposal types (MVP)

* `REGISTER_HOST_AGREEMENT(docHash)` → records into SovereignRegistry; emits event. 
* `CREATE_AAI_LLC(founderHash, hostAgreementHash, holdingWalletVC)` → via factory. 
* `APPROVE_PCI(LLC, pciHash)` → binds evidence to PCI. 
* `RELEASE_SFF_TRANCHE(LLC, trancheId, attestation)` → OAG/oracles co-sign. 
* `LIST_ON_DAZ_EXCHANGE(LLC, tokenId)` → whitelisted listing (KYC middleware). 

### 4.3 Voting mechanics (MVP simplification)

* Two tallies: **State quorum** + **Public quorum**; both must pass for enactment (bicameral). Delegation allowed; sovereign veto callable by State Forum under defined conditions (emits public record). 

---

## 5) AAI LLC & asset pipeline (end-to-end)

1. **Host Agreement** hash recorded on Sovereign Chain. 
2. **Create AAI LLC** (company smart contract). Owner = **Holding wallet** (a Digital-ID-verified wallet). 
3. **Register PCI**: unique ID linking title/contracts/IP/bank feeds/IoT hashes. 
4. **Issue security token** (ERC-1400-style) tied to PCI; transfer hook enforces whitelist, vesting, tax/withholding. 
5. **SFF stake**: escrow 25% economic interest on formation; vest tranches against outcomes (AML+Digital-ID integration; local inclusion; financial/ESG/IP milestones; governance audits; market-anchor delivered).  
6. **Primary/secondary listing** on DAZ exchange (permissioned AMM+orderbook) with KYC middleware; on-chain distributions & audits. 

---

## 6) Smart-contract interfaces (pseudocode)

### 6.1 `AAILLC` (entity)

```solidity
contract AAILLC {
  bytes32 public founderHash;
  bytes32 public hostAgreementHash;
  bytes   public holdingWalletVC; // VC bytes (non-transferable)
  bytes32[] public PCIList;
  mapping(bytes32 => address) public tokenRegistry;
  address public sffEscrow;

  event HostAgreementRegistered(bytes32 hash);
  event PCIRegistered(bytes32 pci);
  event TokenIssued(bytes32 tokenId, address token);
  event TrancheReleased(uint8 tranche, uint256 amount, bytes attestation);
  event BuybackRequested(bytes data);

  function registerPCI(bytes32 metadataHash) external;
  function issueSecurityToken(bytes calldata tokenSpec) external returns (bytes32 tokenId, address token);
  function mint(bytes32 tokenId, address to, uint256 amount) external;
  function proposeDistribution(uint256 amount) external;
  function triggerVesting(uint8 trancheId, bytes calldata evidence) external;
  function initiateBuyback(bytes calldata valuationData) external;
}
```

(State/functions/events reflect the spec.) 

### 6.2 `SFFEscrowVesting`

* Holds 25% economic stake at formation; `release(trancheId, attestation)` requires **OAG** signature or **oracle quorum**; supports `clawback()`; emits `TrancheReleased`. 

### 6.3 `ComplianceSecurityToken` (ERC-1400/3643-like)

* `transferWithData(...)` checks: whitelist/KYC, vesting schedule, lockups, accreditation level; applies withholding when configured. 

### 6.4 `PCIRegistry`

* `register(pciHash, evidence[])`, `appendEvidence(pciHash, evidenceHash)`, `setOracle(pciHash, oracleSet)`. 

### 6.5 `AAIProtocol`

* `propose(type,data)`, `votePublic(...)`, `voteState(...)`, `enact(...)`, `sovereignVeto(reason)`; emits `ProposalCreated`, `ProposalPassed`, `Vetoed`. 

---

## 7) Devnet topology & deployment

### 7.1 Chain and accounts

* EVM-compatible **devnet** (local or public test chain).
* Actor wallets: **Secretariat deployer**, **State Forum multisig**, **Public Forum governor(s)**, **OAG attestor key**, **SFF treasury key**, **Exchange operator**.

### 7.2 Deploy order

1. Deploy **SovereignRegistry** → set as system registry (emit `RegistryReady`). (Mandate to record acts on chain.) 
2. Deploy **AAIProtocol** (wire SovereignRegistry). 
3. Deploy **PCIRegistry**, **SFFEscrowVesting**, **AAILLCFactory**; grant Protocol rights. 
4. Deploy **ComplianceSecurityToken** template and **DAZExchangeStub**; wire whitelist middleware & SFF hooks. 
5. Initialize **Digital-ID Attestation Service** (simulated) and register the **Holding wallet VC** schema. 

### 7.3 Configuration

* Load **State Forum** members (multisig), seed **Public Forum** (Digital-ID sample set), register **OAG** and **oracle** keys. 

---

## 8) Demo scripts (what to show the government)

### Script A — “Create an AAI LLC and vest the public stake”

1. **Table proposal**: `REGISTER_HOST_AGREEMENT` with `docHash`. Pass both chambers; *SovereignRegistry* stores the hash. 
2. **Create LLC**: `CREATE_AAI_LLC(founderHash, hostAgreementHash, holdingWalletVC)`. Emitted owner = Holding wallet (Digital-ID-verified). 
3. **Escrow 25%**: `SFFEscrowVesting` mints/holds the SFF’s 25% economic tokens at formation. 
4. **Register PCI**: upload evidence hashes; link to oracles. 
5. **Issue token**: `issueSecurityToken`, then `mint` to investors (devnet allowlisted). Transfer hook enforces KYC/lockups. 
6. **Release Tranche**: OAG emulator signs “AML + Digital-ID integration” milestone → `release(trancheId, attestation)`. 
7. **List on exchange**: add to **DAZExchangeStub** pool; demonstrate permissioned trade & event logging. 

### Script B — “Loan guarantee safety net” (optional module)

Use the **Loan Guarantee Mechanism** for an AAI LLC loan: register guarantee → default attested → investors exercise tiny-discount buy option of escrowed tokens → visible on-chain.   

---

## 9) Data model & events (essentials)

### 9.1 Key records

* **HostAgreement**: `docHash`, `issuer`, `timestamp` (registry). 
* **AAILLC**: `founderHash`, `hostAgreementHash`, `holdingWalletVC`, `sffEscrowId`, `tokenRegistry`. 
* **PCI**: `pciHash`, `evidence[]`, `oracleSet`. 
* **TrancheRelease**: `trancheId`, `amount`, `attestors` (OAG + oracles). 

### 9.2 Security token validation (hook)

`bool validateTransfer(from,to,amount,data)` checks: allowlist/KYC, vesting cliff, lockup, accreditation, withholding. (Per ERC-1400/3643-style requirement.) 

---

## 10) Compliance, privacy, and auditability

* **Compliance by design**: AML/CFT & sanctions in token standards and exchanges; real-time alerts to regulators/OAG. 
* **Privacy**: No raw PII on-chain; use verifiable credentials + selective disclosure; ZK proofs for eligibility (future-ready).  
* **Auditability**: All flows, tranche releases and distributions logged; OAG empowered to audit and certify. 

---

## 11) Security model (MVP)

* **Access control**: Protocol-only creation of AAI LLCs; multisig for State Forum; role-gated OAG/oracle signers.
* **Fail-safes**: Sovereign veto callable only in narrow conditions; public event trail. 
* **Oracle risk**: quorum + M-of-N + human OAG review for critical releases. 
* **Market risk**: SFF anchor liquidity, junior-tranche purchases, limited buybacks—reduces illiquidity. 

---

## 12) Operator runbook (how to run the demo)

### Pre-demo

* Generate keys for roles; pre-mint **SC tokens** for fees on devnet. (SC = settlement/gas token.) 
* Whitelist 10 demo wallets via Digital-ID attestation emulator.

### Live flow (15–25 min)

1. Record Host Agreement hash → watch **SovereignRegistry** event. 
2. Create AAI LLC; inspect state (founderHash, hostAgreementHash, holdingWalletVC). 
3. Show SFF escrowed 25% stake in the LLC. 
4. Register PCI + evidence; link oracle set. 
5. Issue security token; demonstrate KYC-gated transfer failing for a non-whitelisted wallet. 
6. OAG signs milestone → vesting release (event shows attestors). 
7. List token on **DAZExchangeStub**; perform a whitelisted trade; view dashboard. 

---

## 13) What’s *not* in scope (yet) & next steps

* Full ZK proofs, production AML rails, and regulated custodians—reserved for Phase 1/2. (Roadmap calls these out explicitly.)  
* Annex finalization: **Annex C** (Digital ID), **Annex E** (Host Agreement), **Annex F** (AML/CFT), **Annex R** (Vesting/Escrow). 
* Deliverables to productionize: **AAI-LLC Smart-Contract Spec (ABI & events)**, **TokenizeKit SDK**, **DAZ Exchange MVP**, **OAG evidence rails**. 

---

## 14) Appendix A — Minimal ABIs (sketch)

* **AAIProtocol**: `propose(bytes4 type, bytes data)`, `votePublic(id, support, weight)`, `voteState(id, support)`, `enact(id)`, `sovereignVeto(id, reason)`. 
* **SFFEscrowVesting**: `release(trancheId, bytes attestation)` (requires OAG or quorum); `clawback(bytes reason)`. 
* **ComplianceSecurityToken**: `transferWithData(to, amount, data)`; `isWhitelisted(addr)`; `setLockup(addr, until)`. 

---

## 15) Appendix B — Policy hooks the demo highlights

* **On-Chain Mandate** (all core acts on Sovereign Chain). 
* **AAI LLC = legal entity** with Holding wallet mapping. 
* **SFF 25% public stake, escrowed and milestone-vested** (policy → contract). 
* **DAZ exchange** = permissioned rails with compliance middleware. 

---

## 16) Why this MVP persuades decision-makers

* It shows **legal enforceability → technical enforceability**: Host Agreement hashes, audit trails, arbitration pointers in entity contracts. 
* It proves **public value capture** concretely via SFF escrow & vesting releases that are *conditioned* on outcomes. 
* It demonstrates **compliance-ready markets** (KYC hooks, OAG attestations) with visible **liquidity anchors** (SFF hooks) — exactly what institutions need to transact.  

---

### Want me to package this into a developer repo structure (contracts folder + deploy scripts + demo runbook) next, or generate a one-pager storyboard for the Minister’s briefing using the same flow?
