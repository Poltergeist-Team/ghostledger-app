# Contributing to ghostledger-app

## Setup

```bash
git clone https://github.com/POlTERGEIST-App/ghostledger-app
cd ghostledger-app
pnpm install
pnpm build
```

## Workflow

- Branch from `main`
- One commit per logical unit
- Conventional commit format: `type(scope): description`
- Open a PR - CI (type-check) must pass before merge

## Code standards

- `strict: true` in all tsconfigs - no `any`
- Freighter availability must be checked before every wallet call
- Hash computed server-side, never client-side alone
- All Soroban RPC calls have a 30s timeout
