# Security Policy

## Scope

The `@ghostledger/sdk` TypeScript package and React components.

## Reporting a vulnerability

Email: security@poltergeist.app (or open a private GitHub security advisory)

We aim to respond within 72 hours.

## Notes

- No private keys are ever stored or transmitted by this SDK
- The SDK calls the Freighter browser extension for all signing operations
- Hash computation is server-side (Python) for independent verifiability
