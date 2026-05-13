# GenLayer Consensus Watch Design

## Goal

Build a public, open-source MVP dashboard that shows GenLayer validator consensus behavior in near real time using real GenLayer data. The dashboard answers three questions: how healthy is the network, which Intelligent Contracts are generating the most disagreement, and which executions currently show validator dissent.

The MVP also includes wallet connection so users can connect a wallet for identity/context, while all dashboard data remains public and readable without login.

## Scope

### In scope

- Public dashboard with no required login.
- Connect wallet button in the UI.
- GenLayer RPC polling every 5 seconds as the baseline ingestion path.
- Optional WebSocket support when `GENLAYER_WS_URL` is configured and compatible.
- 24h rolling history.
- Live execution agreement/dissent view.
- Hot contracts leaderboard based on conflict score.
- Validator vote timeline when validator-level data is available.
- Network health indicator: green, amber, red, or unknown.
- Clear data freshness and RPC/indexer status.

### Out of scope for MVP

- Validator rewards/slashing analytics.
- User accounts or persisted user preferences.
- Wallet-gated features.
- Historical analytics beyond 24h.
- Replacing an official explorer.
- Fabricated/mock consensus data in production.

## Architecture

The repo contains a Next.js dashboard and a lightweight Node.js indexer.

```text
GenLayer RPC/WS
  -> GenLayer adapter
  -> Indexer normalizes executions and validator votes
  -> SQLite 24h rolling history
  -> Next.js API routes
  -> Dashboard refreshes every 5s
```

Main units:

- `apps/web` or root Next.js app: public App Router dashboard and API routes.
- `services/indexer`: Node.js process that polls/subscribes to GenLayer and writes normalized records.
- `packages/genlayer-adapter`: the only layer that talks directly to GenLayer RPC/WS.
- `packages/core`: shared metric calculations and types.
- SQLite database: local durable store for the last 24h of indexed activity.

The UI never calls GenLayer RPC directly. It reads normalized data from internal API routes so the dashboard, metrics, and fallback behavior remain consistent.

## Configuration

Environment variables:

- `GENLAYER_RPC_URL`: required RPC endpoint.
- `GENLAYER_WS_URL`: optional WebSocket endpoint.
- `DATABASE_URL` or `SQLITE_PATH`: SQLite location.
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`: optional, if the selected wallet connector needs WalletConnect.

No GenLayer endpoint is hardcoded into the app.

## Data model

### Execution

- `id`
- `contractAddress`
- `contractName`, optional
- `txHash`, optional
- `blockNumber`, optional
- `startedAt`
- `finalizedAt`, optional
- `status`: `pending`, `finalized`, `challenged`, or `unknown`
- `totalValidators`
- `agreedValidators`
- `dissentedValidators`
- `unknownValidators`
- `agreementRatio`
- `dissentRatio`

### ValidatorVote

- `id`
- `executionId`
- `validatorAddress`
- `vote`: `agree`, `dissent`, or `unknown`
- `reason`, optional if exposed by GenLayer
- `timestamp`

### ContractConflictScore

- `contractAddress`
- `windowStart`
- `windowEnd`
- `executionCount`
- `dissentCount`
- `challengeCount`
- `avgDissentRatio`
- `score`

## Metrics

- Agreement ratio: `agreedValidators / totalKnownVotes`.
- Dissent ratio: `dissentedValidators / totalKnownVotes`.
- Conflict score: weighted score from recent average dissent ratio, challenge count, and execution volume.
- Network health:
  - Green: low dissent and few/no challenges.
  - Amber: rising dissent or one/more hot contracts.
  - Red: high dissent or repeated challenges in the recent window.
  - Unknown: no fresh data or insufficient known vote data.

If GenLayer does not expose validator-level votes for a record, the adapter records unknown counts and the UI labels detail as unavailable. It does not invent validator history.

## UI

The MVP is a single public dashboard.

Top section:

- Product title: GenLayer Consensus Watch.
- Last updated timestamp.
- RPC/indexer status.
- Connect wallet button.

Summary cards:

- Network health.
- Average agreement over 24h.
- Executions in the last 24h.
- Active validators.
- Hot contracts count.

Main panels:

- Live executions table:
  - Contract.
  - Execution or transaction.
  - Status.
  - Agreement bar.
  - Agreed/dissent/unknown counts.
  - Last update.
- Hot contracts leaderboard:
  - Contract.
  - Conflict score.
  - Executions in 24h.
  - Average dissent.
  - Challenges.
- Execution detail drawer:
  - Contract address.
  - Execution metadata.
  - Validator vote timeline when available.
  - Agreement/dissent breakdown.

Visual style is a dark technical dashboard with color-coded health states. Unknown or unavailable data uses neutral gray.

## Wallet connection

Wallet connection is included for MVP discoverability and future extensibility, but not required to view dashboard data.

Behavior:

- Header includes a connect wallet control.
- Connected state shows shortened address and disconnect option.
- Dashboard remains fully readable when disconnected.
- No privileged backend action depends on the connected wallet in MVP.

Recommended implementation:

- Use a React wallet library compatible with EVM-style wallets if GenLayer wallet support follows that model.
- Keep wallet code isolated in a small provider/component so it can be swapped if GenLayer-specific wallet tooling is required.

## Error handling

- RPC unavailable: show disconnected status, preserve last indexed data, mark freshness clearly.
- Missing validator-level data: show execution-level metrics and unknown counts.
- Parse failure: skip the record, continue polling, and log raw shape in development.
- Empty database: show a waiting state explaining that the indexer is waiting for GenLayer activity.
- Stale indexer: show warning when `lastIndexedAt` exceeds the freshness threshold.

## Deployment

The MVP is local-first and deployable as a full-stack Node app.

Recommended first deployment target: VPS, Render, Fly, or another environment that can run the Next.js server and persistent indexer together.

Vercel can host the frontend/API, but the persistent indexer should run separately unless a durable worker/runtime strategy is selected. The first implementation should not depend on Vercel-specific infrastructure.

## Testing

- Unit tests for GenLayer adapter normalization.
- Unit tests for conflict score and network health calculation.
- API route tests with fixture data.
- UI browser check:
  - overview loads,
  - execution list renders,
  - hot contracts render,
  - wallet connect button appears,
  - detail drawer opens,
  - empty/stale/RPC disconnected states are visible when applicable.

## Acceptance criteria

- Running the app locally starts the dashboard and indexer.
- The dashboard reads from normalized GenLayer data, not hardcoded production mock data.
- The dashboard refreshes every 5 seconds.
- 24h rolling history is retained.
- Hot contracts are ranked by conflict score.
- Network health is visible and explained.
- Wallet connection exists and does not block public viewing.
- Missing GenLayer details are shown as unknown/unavailable rather than fabricated.
