# AI Consensus Map UI Redesign

## Goal

Redesign the GenLayer Consensus Watch dashboard into a more distinctive DApp interface centered on an AI consensus network map, while keeping the existing backend, indexer, API routes, metrics, refresh behavior, and wallet connection model.

## Approved direction

Use the **AI Consensus Map MVP** direction.

The interface should feel like an AI-consensus observatory rather than a generic blockchain table. It should use a dark radial gradient, glowing validator/contract nodes, and color-coded agreement states.

## Scope

### In scope

- Redesign the existing dashboard presentation layer.
- Keep current API calls and 5-second refresh behavior.
- Keep public, non-gated dashboard access.
- Keep connect wallet visible in the header.
- Add a central consensus map panel.
- Show validator nodes when vote data is available.
- Show an honest unknown/empty graph state when validator-level data is unavailable.
- Improve metric cards, live executions, hot contracts, and detail drawer styling.

### Out of scope

- Changing GenLayer adapter behavior.
- Changing SQLite schema.
- Adding new backend endpoints.
- Adding real graph layout libraries.
- Wallet-gated features.
- Fabricating validator nodes in production data.

## Information architecture

### Header

The header contains:

- Product title: `GenLayer Consensus Watch`.
- Subtitle: `Real-time AI consensus visibility`.
- RPC status and last indexed timestamp.
- Connect wallet button as a prominent pill control.

The connected wallet state remains shortened address plus disconnect action.

### Hero / Consensus Map

The top visual section becomes a large card titled `Consensus Map`.

It contains:

- One center node representing the selected/latest execution or contract.
- Surrounding validator nodes derived from available vote data.
- Node colors:
  - green: agree
  - red: dissent
  - gray: unknown
- Connecting lines from the center node to validators.
- A short status caption explaining whether the graph is based on available validator votes or unavailable data.

If there are no executions or no validator-level votes, the panel must show an explicit empty/unknown state such as `Waiting for validator vote data` rather than fake validators.

### Metric orbit cards

Around or below the map, show compact metric cards:

- Network health.
- Average agreement over 24h.
- Executions in 24h.
- Active validators.
- Hot contracts.

Cards should use stronger visual hierarchy than the current version, with subtle borders, gradient backgrounds, and color accents.

### Bottom panels

Keep the current information but upgrade presentation:

- Live executions:
  - contract address
  - status
  - agreement percentage
  - agreed/dissent/unknown counts
  - last update
  - mini agreement bar per row
- Hot contracts:
  - contract address
  - conflict score
  - execution count
  - average dissent
  - challenge count
  - visual score/progress bar

### Detail drawer

Keep current click-to-open behavior. Restyle the drawer to match the AI map theme:

- dark elevated panel
- agreement/dissent summary
- validator vote timeline cards
- clear unavailable state when votes are missing

## Component boundaries

Create small presentation components rather than growing `dashboard.tsx` further:

- `ConsensusMap`: renders the graph/empty state from selected execution detail or latest execution data.
- `MetricCard`: reusable metric card.
- `ExecutionList`: live executions panel.
- `HotContractsPanel`: leaderboard panel.

`Dashboard` remains the data coordinator that fetches API data and passes props down.

## Visual style

- Background: dark navy/black radial gradient.
- Primary accent: cyan/blue.
- Agreement: emerald green.
- Dissent: red/rose.
- Unknown: slate gray.
- Hot/conflict accent: amber.
- Shape language: rounded cards, thin borders, subtle glow, pill controls.

## Behavior

- Dashboard continues fetching overview and executions every 5 seconds.
- Clicking an execution opens the detail drawer and can feed available vote detail into the map.
- When no execution is selected, the map may use the latest execution summary.
- Wallet connect remains non-gating and does not alter dashboard data.

## Testing

Update E2E coverage to assert:

- `Consensus Map` is visible.
- Connect wallet button remains visible.
- Network health metric remains visible.
- Live executions panel remains visible.
- Hot contracts panel remains visible.
- Empty state is visible when no GenLayer data exists.

Run existing verification after implementation:

- `npm test`
- `npm run build`
- `npm run test:e2e`

## Acceptance criteria

- The dashboard visually matches the AI Consensus Map direction.
- The UI still works with the existing API response shapes.
- No backend/indexer/schema changes are required.
- Wallet connection remains present and public data remains accessible while disconnected.
- Missing validator detail is represented as unavailable/unknown, not fabricated.
- All tests and build pass.
