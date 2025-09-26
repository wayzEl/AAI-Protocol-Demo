# AAI Protocol — Devnet MVP (Foundry)

This repository scaffolds the Minimum Viable Protocol described in `what we want.md` and `technical doc.md`.
It includes a minimal EVM devnet implementation of:

- Sovereign on-chain registry (`SovereignRegistry`)
- Governance protocol (`AAIProtocol`) that can propose, vote, and enact core acts
- AAI LLC factory and entity contract (`AAILLCFactory`, `AAILLC`)
- PCI registry (`PCIRegistry`)
- SFF escrow & vesting stub (`SFFEscrowVesting`)
- Compliance security token with KYC hook (`ComplianceSecurityToken`)
- DAZ exchange stub with whitelist/kyc (`DAZExchangeStub`)

The initial contracts are intentionally lean and compile with no external dependencies. They mirror the interfaces and flows in the MVP documents to enable quick demo and iteration.

---

## Quickstart

1. Install Foundry (macOS/Linux):

```
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

2. Build:

```
forge build
```

3. Test:

```
forge test -vv
```

No external libraries are required.

---

## Topology (MVP)

- `SovereignRegistry` records Host Agreement hashes and registered AAI LLCs. Only the configured `AAIProtocol` or `AAILLCFactory` can write to it.
- `AAIProtocol` accepts proposals, tallies two quorums (simplified), and enacts:
  - `REGISTER_HOST_AGREEMENT(docHash)` → calls `SovereignRegistry.recordHostAgreement`
  - `CREATE_AAI_LLC(founderHash, hostAgreementHash, holdingWalletVC, controller, sffEscrow)` → calls `AAILLCFactory.create`
- `AAILLCFactory` deploys `AAILLC` instances and registers them in the `SovereignRegistry`.
- `AAILLC` is the company contract. It can register PCIs, issue a `ComplianceSecurityToken`, mint to investors, emit vesting/buyback events, and signal vesting to `SFFEscrowVesting`.
- `SFFEscrowVesting` holds vesting state and exposes `release(llc, trancheId, attestation)` (MVP authorization: OAG or allowed LLC caller).
- `PCIRegistry` links a `pciHash` to evidence and oracle sets.
- `ComplianceSecurityToken` provides `transferWithData(...)` with a KYC whitelist and a simple `mint(...)` gate.
- `DAZExchangeStub` lists tokens and performs KYC-gated trades (calls token `transferWithData`).

---

## Demo flow (Script A, minimal manual steps)

- Deploy `SovereignRegistry`, `AAILLCFactory`, `AAIProtocol`, `SFFEscrowVesting`.
- Set `SovereignRegistry.setProtocol(protocol)` and `SovereignRegistry.setFactory(factory)`.
- Propose and pass `REGISTER_HOST_AGREEMENT(docHash)`; then `enact(id)`.
- Propose and pass `CREATE_AAI_LLC(founderHash, hostAgreementHash, holdingWalletVC, controller, sffEscrow)`; then `enact(id)`.
- From the created `AAILLC`, `issueSecurityToken(...)`, whitelist wallets in token and exchange, `mint(...)`, and perform a KYC-gated trade on `DAZExchangeStub`.

See `test/BasicDeploy.t.sol` for a minimal in-contract demo of proposal → vote → enact flows.

---
## Notes & next steps

- Thresholds, roles, attestation verification, and governance safeguards are simplified for the MVP. See `what we want.md` sections 3–7 for the production spec to implement next.
- Add proper signature verification for `SFFEscrowVesting` attestation flow and quorum rules.
- Replace stubbed compliance hooks with audited libraries if/when you add OZ deps.
 - Wire the `PCIRegistry` to token issuance and vesting validations.

---

## Governance Dashboard UI

We added a presentable governance dashboard at `frontend/governance.html` with logic in `frontend/governance.js`. It lets you:

- Create proposals for `REGISTER_HOST_AGREEMENT` and `CREATE_AAI_LLC`.
- View the proposals table with live thresholds and computed status (open/passed/executed).
- Vote in both chambers (`voteState`, `votePublic`) and `enact` passed proposals.
- Adjust thresholds (owner-only) and watch events stream into the Logs panel.

### How to run

1. Deploy locally and write `frontend/addresses.json`:

   ```bash
   export RPC_URL=http://127.0.0.1:8545
   # optionally: export PRIVATE_KEY=0x...
   bash script/deploy_local.sh
   ```

2. Open the file `frontend/governance.html` in a browser (or serve the `frontend/` folder with any static server).

3. Click "Connect Wallet" (MetaMask or compatible) and then "Load addresses.json".

4. Use the forms to create proposals:

   - `REGISTER_HOST_AGREEMENT`: Paste text or a `bytes32` for `docHash` input.
   - `CREATE_AAI_LLC`: Fill founder hash, host agreement hash (text OK; auto-hashed), optional controller (defaults to your wallet), and the `SFFEscrowVesting` address (from `addresses.json`).

5. In the Proposals table, use "Vote State ", "Vote Public ", and "Enact". Status pills reflect current thresholds.

6. The Logs section will show `ProposalCreated`, `VotedState`, `VotedPublic`, `ProposalPassed`, and `ProposalEnacted` events in real time.

Notes:

- The dashboard currently supports the proposal types implemented in `src/AAIProtocol.sol` (Register Host Agreement, Create AAI LLC). Add new proposal forms as you extend the protocol.
- Thresholds can only be set by the protocol `owner`.
