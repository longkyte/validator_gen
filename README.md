# GenLayer Consensus Watch

Public MVP dashboard for observing GenLayer validator consensus behavior. It indexes recent GenLayer executions, stores a rolling 24h SQLite history, and renders an AI Consensus Map with agreement, dissent, hot contracts, network health, and wallet connection.

## Features

- Real-time dashboard refresh every 5 seconds
- GenLayer RPC indexer with SQLite storage
- 24h execution history and hot-contract conflict scoring
- Validator vote timeline when vote-level data is available
- Honest empty/unknown states when GenLayer data is unavailable
- Public dashboard with optional wallet connection
- Next.js App Router frontend
- Vitest unit tests and Playwright E2E coverage

## Requirements

- Node.js 24 LTS recommended
- npm
- A GenLayer RPC endpoint for real data
- Browser wallet extension such as MetaMask or Rabby for wallet testing

## Environment

Copy the example file:

```powershell
Copy-Item .env.example .env.local
```

Then set:

```env
GENLAYER_RPC_URL=https://studio.genlayer.com/api
GENLAYER_WS_URL=
GENLAYER_STUDIONET_RPC_URL=https://studio.genlayer.com/api
GENLAYER_INDEX_SECRET=replace-with-a-private-operator-secret
GENLAYER_TRACKED_TX_HASHES=0x4108a523b54c63f5cb7e352152bc45d485ee402738b49e3ff1181a8cc1ee58e1,0x943e280ac9905bdc18a021b2b34a7095943f69d0ae3d8241c474998fa455a245
SQLITE_PATH=./data/consensus-watch.sqlite
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
NEXT_PUBLIC_DASHBOARD_URL=http://localhost:3000
NEXT_PUBLIC_DEMO_MODE=
```

`GENLAYER_RPC_URL` is required by the indexer. `GENLAYER_INDEX_SECRET` protects manual transaction indexing through `POST /api/watch-targets/executions`; operators paste the same value into the UI Operator secret field when tracking a transaction. `GENLAYER_TRACKED_TX_HASHES` enables real Studionet receipt ingestion through `eth_getTransactionByHash` for known transaction hashes. `GENLAYER_WS_URL` is reserved for future WebSocket support. `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is optional because the MVP uses the injected browser wallet connector.

Do not commit `.env.local` or any private endpoint credentials.

## Install

```powershell
npm install
```

## Run locally

Run the web app and indexer together:

```powershell
npm run dev
```

Or run them separately:

```powershell
npm run dev:web
npm run dev:indexer
```

Open the dashboard at `http://127.0.0.1:3000` or `http://localhost:3000`.

If no GenLayer executions have been indexed yet, the UI intentionally shows the empty AI Consensus Map state instead of fabricated validators.

## Contract interaction MVP

The Contract Control Center operates against a real GenLayer registry contract. It reads registry metadata with GenLayer RPC calls and tracks real execution transaction hashes through the UI and `/api/watch-targets/executions` API. It must not fabricate registry state, execution receipts, validator votes, or transaction results. When setup is incomplete, the dashboard and API return setup/error states instead of mock data.

Configure Studionet RPC access before using contract controls:

```env
GENLAYER_STUDIONET_RPC_URL=https://studio.genlayer.com/api
GENLAYER_RPC_URL=https://studio.genlayer.com/api
```

`GENLAYER_STUDIONET_RPC_URL` is preferred for registry reads and deployment. `GENLAYER_RPC_URL` remains supported for existing indexer and transaction-tracking flows. `GENLAYER_INDEX_SECRET` must be configured before manual transaction tracking is allowed; the browser never receives a hardcoded value, so an operator must enter the matching secret in the Index execution form.

Deploy `contracts/consensus_watch_registry.py` through the GenLayer CLI:

```powershell
$env:GENLAYER_STUDIONET_RPC_URL="https://studio.genlayer.com/api"
$env:NEXT_PUBLIC_DASHBOARD_URL="https://your-dashboard-url"
.\scripts\deploy-studionet.ps1
```

The active GenLayer CLI account must be configured, unlocked if required, and funded on Studionet. Alternatively, a guarded server route can run the same deployment path from the server: `POST /api/registry/deploy` requires `GENLAYER_DEPLOY_SECRET` on the server and the matching `x-genlayer-deploy-secret` request header. This route is intentionally not exposed through the browser UI.

After deployment, set both server and browser-visible registry address variables:

```env
GENLAYER_REGISTRY_CONTRACT_ADDRESS=0x...
NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS=0x...
```

Use the Contract Control Center to paste the operator secret and a real 32-byte GenLayer execution transaction hash. The UI posts the hash with the `x-genlayer-index-secret` header to the API, the API fetches the transaction from the configured RPC endpoint, and the dashboard refreshes only after a real indexed response. Missing GenLayer CLI support, RPC URL, index secret, registry address, or wallet support is shown as setup-needed/error UI and API responses rather than fabricated registry data or fake transaction success.
## Wallet connection

The dashboard remains public and does not require login. The Connect wallet button uses the injected EVM wallet connector exposed by browser wallets.

To test it:

1. Install or unlock MetaMask/Rabby.
2. Start the web app with `npm run dev:web`.
3. Open the dashboard in the same browser profile.
4. Click Connect wallet.
5. Approve the wallet prompt.

After connection, the button shows the shortened address and a disconnect action.

## Tests

Run the full MVP verification suite:

```powershell
npm run verify
```

This runs unit/API/indexer tests, Playwright E2E tests, and the production build.

Run checks individually when debugging:

```powershell
npm test
npm run test:e2e
npm run build
```

## Data model

SQLite tables are created automatically on startup. The default database path is:

```text
./data/consensus-watch.sqlite
```

The indexer prunes records older than 24 hours. Delete the local database file if you want to reset development data.

## GenLayer RPC adapter

The indexer supports three ingestion modes:

1. `GENLAYER_TRACKED_TX_HASHES` set: fetches real Studionet transaction receipts with `eth_getTransactionByHash` and normalizes validator consensus data when the receipt includes vote details.
2. `GENLAYER_TRACKED_TX_HASHES` unset: attempts the generic `gen_getRecentExecutions` RPC method for endpoints that expose recent execution history.

Studionet currently supports the tracked transaction path. It does not expose `gen_getRecentExecutions` on `https://studio.genlayer.com/api`, so full global execution discovery still needs a documented history endpoint, explorer API, event source, or contract-specific transaction list.

RPC-specific normalization lives in:

```text
packages/genlayer-adapter/src/normalize.ts
```

If the real RPC endpoint returns different field names, update the adapter rather than changing dashboard components or database queries.

## Deployment

The frontend can be deployed as a Next.js app. The indexer is a long-running Node.js process and should run in an environment that supports background workers or scheduled execution.

For a Vercel deployment:

1. Install the Vercel CLI if needed:

   ```powershell
   npm i -g vercel
   ```

2. Configure environment variables in Vercel:

   ```text
   GENLAYER_RPC_URL
   GENLAYER_WS_URL
   GENLAYER_INDEX_SECRET
   SQLITE_PATH
   NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
   ```

3. Deploy the Next.js app.

For production data persistence, replace local SQLite with a durable database or run the indexer and SQLite file on persistent infrastructure. Local SQLite is appropriate for the MVP and local demos, but serverless deployments may not preserve the file between instances.

## Studionet contract deployment

This repository includes a minimal GenLayer registry contract at:

```text
contracts/consensus_watch_registry.py
```

It stores the project name and public dashboard URL on GenLayer. Deploy it with GenLayer CLI:

```powershell
$env:GENLAYER_STUDIONET_RPC_URL="https://your-studionet-rpc"
$env:NEXT_PUBLIC_DASHBOARD_URL="https://your-dashboard-url"
.\scripts\deploy-studionet.ps1
```

Or pass values directly:

```powershell
.\scripts\deploy-studionet.ps1 -RpcUrl "https://your-studionet-rpc" -DashboardUrl "https://your-dashboard-url"
```

The active GenLayer CLI account must already be created/imported, unlocked if required, and funded on Studionet.

## Project structure

```text
src/app                         Next.js routes and API endpoints
src/components/dashboard        Dashboard UI components
src/components/providers        Wallet provider setup
src/lib                         Client/server helpers
packages/core                   Shared types and metrics
packages/db                     SQLite schema and queries
packages/genlayer-adapter       GenLayer RPC client and normalizer
services/indexer                Polling indexer service
tests/e2e                       Playwright tests
```

## Real Studionet receipt ingestion

Run the indexer against the deployed registry transactions:

```powershell
$env:GENLAYER_RPC_URL="https://studio.genlayer.com/api"
$env:GENLAYER_TRACKED_TX_HASHES="0x4108a523b54c63f5cb7e352152bc45d485ee402738b49e3ff1181a8cc1ee58e1,0x943e280ac9905bdc18a021b2b34a7095943f69d0ae3d8241c474998fa455a245"
$env:SQLITE_PATH="./data/real-studionet.sqlite"
npm run indexer
```

The current tracked Studionet receipts index two finalized executions for `0xdC079d09AF5083186c026056AFD920DFF2Ac3883`, with five agreeing validators per execution and no dissent. Network health can still show `unknown` for historical receipts because health intentionally only evaluates executions from the last 15 minutes.


## Real Bradbury explorer ingestion

Run the indexer against Bradbury testnet explorer data for recent network-wide transactions:

```powershell
$env:GENLAYER_RPC_URL="https://rpc-bradbury.genlayer.com"
$env:GENLAYER_EXPLORER_API_URL="https://explorer-bradbury.genlayer.com/api/v1"
$env:GENLAYER_EXPLORER_PAGE_SIZE="25"
$env:SQLITE_PATH="./data/real-bradbury.sqlite"
npm run indexer
```

This uses the explorer transaction list endpoint with repeated status filters for accepted and finalized transactions, then normalizes `enrichment_data.rounds[].validators[]` into dashboard validator votes.
## Current verification status

The MVP currently passes:

```powershell
npm run verify
```


## No-backend Bradbury MVP

The dashboard now uses Bradbury explorer as the default real-data source for the public MVP. It does not require running the indexer, SQLite, or a separate backend worker.

```env
NEXT_PUBLIC_GENLAYER_EXPLORER_API_URL=https://explorer-bradbury.genlayer.com/api/v1
NEXT_PUBLIC_GENLAYER_EXPLORER_PAGE_SIZE=25
```

Run only the web app:

```powershell
npm run dev:web
```

The Next.js API routes fetch recent accepted/finalized Bradbury transactions directly from the explorer, normalize validator vote enrichment, and return overview, executions, hot contracts, and execution detail data to the dashboard.
