#!/usr/bin/env bash
set -euo pipefail

# One-click local deployment to Anvil (or any RPC) and write frontend/addresses.json
# Requirements: foundry (forge, cast)
# Usage:
#   export RPC_URL=http://127.0.0.1:8545
#   export PRIVATE_KEY=0x...
#   bash script/deploy_local.sh

: "${RPC_URL:?Set RPC_URL, e.g., http://127.0.0.1:8545}"

# Key handling: use PRIVATE_KEY if provided; otherwise use unlocked account (Anvil)
SENDER="${ETH_FROM:-0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266}"
USE_PK=0
if [[ -n "${PRIVATE_KEY:-}" ]]; then
  USE_PK=1
fi

OAG_ADDRESS=${OAG_ADDRESS:-}
EXCHANGE_OPERATOR=${EXCHANGE_OPERATOR:-}

if [[ "$USE_PK" -eq 1 ]]; then
  DEPLOYER=$(cast wallet address --private-key "$PRIVATE_KEY")
else
  DEPLOYER="$SENDER"
fi
OAG_ADDRESS=${OAG_ADDRESS:-$DEPLOYER}
EXCHANGE_OPERATOR=${EXCHANGE_OPERATOR:-$DEPLOYER}

# Build key args for forge and cast
FORGE_KEY_ARGS=()
CAST_KEY_ARGS=()
if [[ "$USE_PK" -eq 1 ]]; then
  FORGE_KEY_ARGS=(--private-key "$PRIVATE_KEY" --broadcast)
  CAST_KEY_ARGS=(--private-key "$PRIVATE_KEY")
else
  FORGE_KEY_ARGS=(--unlocked --from "$SENDER" --broadcast)
  CAST_KEY_ARGS=(--unlocked --from "$SENDER")
fi

function deploy() {
  local path_and_name="$1"
  shift || true
  local out
  out=$(forge create --rpc-url "$RPC_URL" ${FORGE_KEY_ARGS[@]} "$path_and_name" "$@" 2>&1 | tee /dev/stderr)
  # Extract address from standard output line: "Deployed to: 0x..."
  local addr
  addr=$(echo "$out" | awk '/Deployed to:/ {print $3}' | tail -n1)
  if [[ -z "$addr" ]]; then
    echo "Failed to parse deployed address for $path_and_name" >&2
    exit 1
  fi
  echo "$addr"
}

echo "Deployer: $DEPLOYER"

# 1) SovereignRegistry
REGISTRY=$(deploy src/SovereignRegistry.sol:SovereignRegistry)
echo "SovereignRegistry: $REGISTRY"

# 2) AAILLCFactory (needs registry)
FACTORY=$(deploy src/AAILLCFactory.sol:AAILLCFactory --constructor-args "$REGISTRY")
echo "AAILLCFactory: $FACTORY"

# 3) AAIProtocol (needs registry + factory)
PROTOCOL=$(deploy src/AAIProtocol.sol:AAIProtocol --constructor-args "$REGISTRY" "$FACTORY")
echo "AAIProtocol: $PROTOCOL"

# 4) SFFEscrowVesting (OAG signer)
ESCROW=$(deploy src/SFFEscrowVesting.sol:SFFEscrowVesting --constructor-args "$OAG_ADDRESS")
echo "SFFEscrowVesting: $ESCROW"

# 5) DAZExchangeStub (operator)
EXCHANGE=$(deploy src/DAZExchangeStub.sol:DAZExchangeStub --constructor-args "$EXCHANGE_OPERATOR")
echo "DAZExchangeStub: $EXCHANGE"

# 6) (Optional) PCIRegistry
if [[ "${DEPLOY_PCI:-1}" == "1" ]]; then
  PCI=$(deploy src/PCIRegistry.sol:PCIRegistry)
  echo "PCIRegistry: $PCI"
else
  PCI="0x0000000000000000000000000000000000000000"
fi

# Wire registry to protocol & factory
cast send "$REGISTRY" "setProtocol(address)" "$PROTOCOL" --rpc-url "$RPC_URL" ${CAST_KEY_ARGS[@]} >/dev/null
cast send "$REGISTRY" "setFactory(address)" "$FACTORY" --rpc-url "$RPC_URL" ${CAST_KEY_ARGS[@]} >/dev/null

# Write frontend/addresses.json
ADDRESSES_JSON="${BASH_SOURCE[0]%/*}/../frontend/addresses.json"
cat > "$ADDRESSES_JSON" <<JSON
{
  "rpcUrl": "${RPC_URL}",
  "deployer": "${DEPLOYER}",
  "protocol": "${PROTOCOL}",
  "registry": "${REGISTRY}",
  "factory": "${FACTORY}",
  "escrow": "${ESCROW}",
  "exchange": "${EXCHANGE}",
  "pci": "${PCI}"
}
JSON

echo "\nWrote addresses to: $ADDRESSES_JSON"
echo "Done. Open frontend/demo.html and click 'Load addresses.json' to populate fields."
