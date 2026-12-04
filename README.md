# ghostledger-app

TypeScript SDK and React components for GhostLedger - on-chain incident anchoring for Poltergeist on Stellar.

## What this does

After a Poltergeist investigation, the analyst clicks "Anchor Report". This repo:

1. Calls the Poltergeist backend to compute a canonical SHA-256 hash of the AnalysisResult
2. Presents a Freighter wallet transaction for the analyst to sign
3. Calls the `anchor` function on the GhostLedger Soroban contract
4. Returns the Stellar transaction hash and anchored record
5. Records the anchor in the Poltergeist backend

The hash is permanent and publicly verifiable on Stellar. Any auditor can confirm the report was not altered after anchoring.

## Packages

| Package | Description |
|---|---|
| `packages/sdk` | `@ghostledger/sdk` - Soroban contract client + hashing |
| `apps/web` | React components: `AnchorButton`, `AnchorStatus` |

## Contract

| Network | Contract ID |
|---|---|
| Testnet | `CCCKAUHDEKEN52JPV6T7GGEPAH2DZRJTTEOMJJH5WFUNEZLXYDKBTUQG` |

## Quick start

```bash
pnpm install
pnpm build
```

## Environment variables

```
VITE_GHOSTLEDGER_CONTRACT_ID=CCCKAUHDEKEN52JPV6T7GGEPAH2DZRJTTEOMJJH5WFUNEZLXYDKBTUQG
VITE_STELLAR_NETWORK=testnet
VITE_STELLAR_RPC_URL=https://soroban-testnet.stellar.org
VITE_API_BASE_URL=http://localhost:8000
```

## Related repos

- [ghostledger-contract](https://github.com/POlTERGEIST-App/ghostledger-contract) - Soroban smart contract
- [Poltergeist](https://github.com/POlTERGEIST-App/Poltergeist) - network log analysis frontend + backend
