# Contract Interaction MVP Design

## Goal

Turn GenLayer Consensus Watch from a read-only observability dashboard into a real contract-interaction dApp. The user should be able to connect a wallet, read real registry state from GenLayer, submit on-chain watch registrations, and track real execution transaction hashes without relying on mock data.

## Non-goals

- Do not fabricate validator votes, executions, registry state, contract addresses, or transaction hashes.
- Do not keep demo/mock data as a fallback for the new interaction flow.
- Do not add multi-network UI in this MVP.
- Do not require GitHub integration for deployment or runtime behavior.

## Network and data policy

Studionet is the default write network because the existing repository already contains a Studionet registry contract and deployment script. All new UI states must distinguish real data from unavailable data:

- If RPC, explorer, wallet, or contract reads fail, show an actionable empty/error state.
- If no contract is configured, show setup instructions rather than placeholder registry values.
- If no executions have been indexed, show the existing honest empty state.
- Demo mode must not be used by the new contract interaction panel.

## Contract design

Extend `ConsensusWatchRegistry` so it remains a small registry contract but can store real watch targets.

Storage:

- `owner: Address`
- `project_name: str`
- `dashboard_url: str`
- `watched_contracts`: persistent list of watched contract addresses

Views:

- `get_owner() -> Address`
- `get_project_name() -> str`
- `get_dashboard_url() -> str`
- `get_watched_contracts() -> list[str]`
- `is_watched_contract(contract_address: str) -> bool`

Writes:

- `set_dashboard_url(dashboard_url: str) -> None`
- `add_watched_contract(contract_address: str) -> None`
- `remove_watched_contract(contract_address: str) -> None`

Only the owner may mutate registry state. Duplicate watch registrations should be rejected or treated as no-op consistently. Address validation should happen at the UI/API boundary before sending a transaction.

## Backend/API design

Add server routes that expose real GenLayer state to the frontend:

- `GET /api/registry` reads configured registry contract state.
- `POST /api/watch-targets/executions` accepts a real transaction hash and records it for indexing.

`GET /api/registry` should require a configured registry contract address and RPC URL. If either is missing, return a structured setup-needed response instead of fake data.

`POST /api/watch-targets/executions` should validate transaction hash format, fetch the transaction from GenLayer through the existing adapter, normalize it, and store it through the existing database path. It should return the indexed execution summary or an error explaining why the transaction could not be indexed.

The existing dashboard endpoints remain the source for metrics and execution lists. They must continue to use real Bradbury/Studionet data paths or honest empty states.

## Frontend design

Add a `ContractControlCenter` section to the dashboard.

It shows:

- Wallet connection status.
- Registry setup status.
- Registry contract address.
- Owner address.
- Project name.
- Dashboard URL.
- Watched contracts list from the contract.
- Form to add a watched contract on-chain.
- Form to track a real execution transaction hash through the API.

Behavior:

- Read operations should work without wallet connection when RPC configuration is present.
- Write operations require wallet connection and the connected wallet should match the owner when possible to detect unauthorized writes early.
- Adding a watched contract sends a real GenLayer transaction through the selected client path.
- Tracking a tx hash calls the API, indexes real receipt data, then refreshes dashboard data.
- Loading, success, and error states should be visible inline.

## Client integration

Use the existing `genlayer-js` dependency and current adapter patterns where possible. If direct browser contract writes with `genlayer-js` are not supported by the available SDK/wallet connector, the implementation should stop with a clear integration error instead of simulating success.

The write path must never pretend to submit a transaction. The UI may display setup instructions when a required wallet/client capability is missing.

## Configuration

Add environment variables as needed:

- `GENLAYER_REGISTRY_CONTRACT_ADDRESS`
- `NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS`
- `NEXT_PUBLIC_GENLAYER_RPC_URL` if client-side read/write requires a public endpoint

Existing variables remain valid:

- `GENLAYER_RPC_URL`
- `GENLAYER_STUDIONET_RPC_URL`
- `SQLITE_PATH`

## Error handling

Use explicit states rather than fallbacks:

- Missing registry address: show setup instructions.
- RPC unavailable: show RPC error and keep the rest of the dashboard usable.
- Contract read fails: show registry read error.
- Wallet missing: disable write actions with explanation.
- Unauthorized owner: block or warn before write.
- Tx hash not found: return a validation error.
- Normalization lacks vote data: index the real execution summary and show vote data unavailable.

## Testing

Add tests for:

- Contract storage/view/write behavior where the GenLayer test harness allows it.
- Registry API setup-needed, success, and RPC error responses.
- Tx hash tracking validation and indexing behavior using real-shaped fixture responses, not invented dashboard data.
- Frontend control center states: setup needed, read success, wallet required, tx hash submit success/error.
- Existing dashboard tests should continue passing.

## Deployment notes

Vercel frontend deployments can host the UI/API, but persistent indexing needs durable storage. The MVP should keep local SQLite for development and make production persistence limitations explicit in UI/docs. No mock data should be enabled in deployed public previews unless explicitly configured for an isolated demo that is labeled as demo mode.
