# GenLayer Consensus Watch Demo Checklist

## Public demo

- Dashboard: https://validatorgen.vercel.app
- Mode: Studionet demo receipt data
- Wallet: Connect wallet button is visible and non-gating

## Studionet contract

- Network: Studionet
- Chain ID: 61999
- Registry contract: `0xdC079d09AF5083186c026056AFD920DFF2Ac3883`
- Deploy tx: `0x4108a523b54c63f5cb7e352152bc45d485ee402738b49e3ff1181a8cc1ee58e1`
- Dashboard URL update tx: `0x943e280ac9905bdc18a021b2b34a7095943f69d0ae3d8241c474998fa455a245`

Verify registry metadata:

```powershell
genlayer call 0xdC079d09AF5083186c026056AFD920DFF2Ac3883 get_info
genlayer call 0xdC079d09AF5083186c026056AFD920DFF2Ac3883 get_dashboard_url
```

Expected:

```text
GenLayer Consensus Watch
https://validatorgen.vercel.app
```

## Demo flow

1. Open https://validatorgen.vercel.app.
2. Show the AI Consensus Map and 100% agreement metric.
3. Show network health, active validators, executions, and hot contracts panels.
4. Click the live execution row.
5. Show validator nodes around the execution in the map.
6. Show the Consensus detail drawer with validator timeline.
7. Click Connect wallet to demonstrate non-gating wallet connection.
8. Show the Studionet registry contract address and call `get_dashboard_url`.

## Local verification

Run:

```powershell
npm run verify
```

This runs unit/API/indexer tests, Playwright E2E tests, and the production build.

## Local demo data (historical/local only)

This section is retained for reproducing the original demo recording locally. Do not enable demo or mock data for the public Contract interaction MVP; public use should rely on the real registry contract, configured RPC, and real transaction hashes.

Seed the same Studionet deployment receipt into local SQLite:

```powershell
npm run seed:studionet-demo
npm run dev:web
```

## Real Studionet receipt ingestion

Run the indexer against real Studionet transaction receipts:

```powershell
$env:GENLAYER_RPC_URL="https://studio.genlayer.com/api"
$env:GENLAYER_TRACKED_TX_HASHES="0x4108a523b54c63f5cb7e352152bc45d485ee402738b49e3ff1181a8cc1ee58e1,0x943e280ac9905bdc18a021b2b34a7095943f69d0ae3d8241c474998fa455a245"
$env:SQLITE_PATH="./data/real-studionet.sqlite"
npm run indexer
```

This indexes two real finalized Studionet executions for the deployed registry contract. Each tracked receipt currently has five agreeing validators and no dissent.


## Real Bradbury full-data ingestion

Run the indexer against the Bradbury explorer API to ingest recent network-wide transactions without manually listing hashes:

```powershell
$env:GENLAYER_RPC_URL="https://rpc-bradbury.genlayer.com"
$env:GENLAYER_EXPLORER_API_URL="https://explorer-bradbury.genlayer.com/api/v1"
$env:GENLAYER_EXPLORER_PAGE_SIZE="25"
$env:SQLITE_PATH="./data/real-bradbury.sqlite"
npm run indexer
```

The explorer API returns paginated transactions plus validator vote enrichment, so this is the current recommended MVP path for full real data discovery.
## Known MVP limitation

Studionet RPC currently returns `Method not found: gen_getRecentExecutions` for the generic recent-executions method originally planned for live indexing. The MVP therefore supports real receipt ingestion for known transaction hashes through `GENLAYER_TRACKED_TX_HASHES`. Full global execution discovery still needs a documented Studionet history endpoint, explorer API, event source, or contract-specific transaction list.

Network health is recency-based and only evaluates executions from the last 15 minutes, so historical tracked receipts can be indexed successfully while health remains `unknown`.


## No-backend public MVP mode

For the MVP public demo, no separate backend is required. Deploy the Next.js app with:

```env
NEXT_PUBLIC_GENLAYER_EXPLORER_API_URL=https://explorer-bradbury.genlayer.com/api/v1
NEXT_PUBLIC_GENLAYER_EXPLORER_PAGE_SIZE=25
NEXT_PUBLIC_DEMO_MODE=
```

The dashboard API routes fetch Bradbury explorer transactions directly at request time and refresh through the existing UI polling.
