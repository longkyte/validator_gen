# Contract Interaction MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add real GenLayer contract interaction, self-deploy support through GenLayer CLI, and real tx-hash indexing without mock data.

**Architecture:** Extend the existing registry contract to store watched contracts on-chain. Add focused server utilities and API routes for registry reads, CLI deployment, and tx-hash indexing. Add a dashboard control center that reads real registry state, triggers real deployment/update operations through server APIs, and never fabricates successful writes.

**Tech Stack:** Next.js App Router, React, TypeScript, genlayer-js, GenLayer CLI, better-sqlite3, Vitest, Playwright, PowerShell scripts.

---

## File Structure

- Modify `contracts/consensus_watch_registry.py`: migrate to current GenLayer import style and add watched contract storage/views/writes.
- Modify `scripts/deploy-studionet.ps1`: keep CLI deployment path compatible with extended contract.
- Create `src/lib/validation.ts`: shared address/hash validation.
- Create `src/lib/registry-config.ts`: read registry/RPC/dashboard config and expose setup status.
- Create `src/lib/genlayer-registry.ts`: server-side registry read/deploy helpers using real RPC/CLI only.
- Create `src/app/api/registry/route.ts`: read registry setup and state.
- Create `src/app/api/registry/deploy/route.ts`: run GenLayer CLI deploy from the app server environment when configured.
- Create `src/app/api/watch-targets/executions/route.ts`: validate/fetch/normalize/store real tx hashes.
- Modify `src/lib/api-client.ts`: add typed clients for new routes.
- Create `src/components/dashboard/contract-control-center.tsx`: UI for registry setup, deployment trigger, watched contracts, and tx-hash tracking.
- Modify `src/components/dashboard/dashboard.tsx`: render the control center and refresh dashboard data after indexing.
- Modify `.env.example`: document real configuration variables.
- Modify `README.md`: document usage and no-mock behavior.
- Add/modify tests under `tests/api` and `src/components/dashboard` or existing test structure.

---

### Task 1: Contract Registry Extension

**Files:**
- Modify: `contracts/consensus_watch_registry.py`

- [ ] **Step 1: Replace contract with extended GenLayer v0.3-compatible code**

Use this complete file content:

```python
import genlayer as gl
from genlayer.types import Address


class ConsensusWatchRegistry(gl.contract.Contract):
    owner: Address
    project_name: str
    dashboard_url: str
    watched_contracts: list[str]

    def __init__(self, project_name: str = "GenLayer Consensus Watch", dashboard_url: str = "local"):
        self.owner = gl.message.sender_address
        self.project_name = project_name
        self.dashboard_url = dashboard_url
        self.watched_contracts = []

    @gl.public.view
    def get_info(self) -> str:
        return self.project_name

    @gl.public.view
    def get_owner(self) -> Address:
        return self.owner

    @gl.public.view
    def get_project_name(self) -> str:
        return self.project_name

    @gl.public.view
    def get_dashboard_url(self) -> str:
        return self.dashboard_url

    @gl.public.view
    def get_watched_contracts(self) -> list[str]:
        return self.watched_contracts

    @gl.public.view
    def is_watched_contract(self, contract_address: str) -> bool:
        return contract_address.lower() in [address.lower() for address in self.watched_contracts]

    @gl.public.write
    def set_dashboard_url(self, dashboard_url: str) -> None:
        self._require_owner()
        self.dashboard_url = dashboard_url

    @gl.public.write
    def add_watched_contract(self, contract_address: str) -> None:
        self._require_owner()
        if self.is_watched_contract(contract_address):
            gl.vm.UserError.immediate("Contract is already watched")
        self.watched_contracts.append(contract_address)

    @gl.public.write
    def remove_watched_contract(self, contract_address: str) -> None:
        self._require_owner()
        normalized = contract_address.lower()
        next_contracts = [address for address in self.watched_contracts if address.lower() != normalized]
        if len(next_contracts) == len(self.watched_contracts):
            gl.vm.UserError.immediate("Contract is not watched")
        self.watched_contracts = next_contracts

    def _require_owner(self) -> None:
        if gl.message.sender_address != self.owner:
            gl.vm.UserError.immediate("Only the owner can update the registry")
```

- [ ] **Step 2: Verify contract syntax with GenLayer CLI if available**

Run: `genlayer --help`
Expected: command exists. If missing, report `GenLayer CLI is required for contract deployment` and continue implementing app code without claiming deployment works.

- [ ] **Step 3: Commit contract change**

Run:

```bash
git add contracts/consensus_watch_registry.py
git commit -m "feat: extend consensus watch registry"
```

---

### Task 2: Validation and Registry Config

**Files:**
- Create: `src/lib/validation.ts`
- Create: `src/lib/registry-config.ts`
- Modify: `.env.example`

- [ ] **Step 1: Create validation helpers**

Create `src/lib/validation.ts`:

```ts
const hexAddressPattern = /^0x[a-fA-F0-9]{40}$/;
const txHashPattern = /^0x[a-fA-F0-9]{64}$/;

export function isHexAddress(value: string): boolean {
  return hexAddressPattern.test(value.trim());
}

export function isTxHash(value: string): boolean {
  return txHashPattern.test(value.trim());
}

export function normalizeHexInput(value: string): string {
  return value.trim();
}
```

- [ ] **Step 2: Create registry config helper**

Create `src/lib/registry-config.ts`:

```ts
export interface RegistryConfig {
  rpcUrl?: string;
  registryAddress?: string;
  dashboardUrl?: string;
  contractPath: string;
}

export interface RegistrySetupIssue {
  code: 'missing_rpc_url' | 'missing_registry_address';
  message: string;
}

export function loadRegistryConfig(env: NodeJS.ProcessEnv = process.env): RegistryConfig {
  return {
    rpcUrl: env.GENLAYER_STUDIONET_RPC_URL ?? env.GENLAYER_RPC_URL,
    registryAddress: env.GENLAYER_REGISTRY_CONTRACT_ADDRESS ?? env.NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS,
    dashboardUrl: env.NEXT_PUBLIC_DASHBOARD_URL,
    contractPath: 'contracts/consensus_watch_registry.py',
  };
}

export function getRegistrySetupIssues(config: RegistryConfig): RegistrySetupIssue[] {
  const issues: RegistrySetupIssue[] = [];
  if (!config.rpcUrl) issues.push({ code: 'missing_rpc_url', message: 'GENLAYER_STUDIONET_RPC_URL or GENLAYER_RPC_URL is required.' });
  if (!config.registryAddress) issues.push({ code: 'missing_registry_address', message: 'GENLAYER_REGISTRY_CONTRACT_ADDRESS is required after deploying the registry contract.' });
  return issues;
}
```

- [ ] **Step 3: Update `.env.example`**

Append:

```env
GENLAYER_REGISTRY_CONTRACT_ADDRESS=
NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS=
NEXT_PUBLIC_GENLAYER_RPC_URL=https://studio.genlayer.com/api
```

- [ ] **Step 4: Run tests/build for type checks**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/lib/validation.ts src/lib/registry-config.ts .env.example
git commit -m "feat: add registry configuration helpers"
```

---

### Task 3: Registry Server APIs and CLI Deployment

**Files:**
- Create: `src/lib/genlayer-registry.ts`
- Create: `src/app/api/registry/route.ts`
- Create: `src/app/api/registry/deploy/route.ts`

- [ ] **Step 1: Create server helper**

Create `src/lib/genlayer-registry.ts`:

```ts
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';
import { isHexAddress } from './validation';

const execFileAsync = promisify(execFile);

type GenLayerRequestClient = {
  request(args: unknown): Promise<unknown>;
};

export interface RegistryState {
  address: string;
  owner: string;
  projectName: string;
  dashboardUrl: string;
  watchedContracts: string[];
}

export interface DeployRegistryInput {
  rpcUrl: string;
  dashboardUrl: string;
  projectName: string;
  contractPath: string;
}

export async function readRegistryState(rpcUrl: string, registryAddress: string, client?: GenLayerRequestClient): Promise<RegistryState> {
  if (!isHexAddress(registryAddress)) throw new Error('Configured registry address is invalid.');
  const sdkClient = client ?? createClient({ chain: studionet, endpoint: rpcUrl });

  const [owner, projectName, dashboardUrl, watchedContracts] = await Promise.all([
    callRegistryView(sdkClient, registryAddress, 'get_owner'),
    callRegistryView(sdkClient, registryAddress, 'get_project_name'),
    callRegistryView(sdkClient, registryAddress, 'get_dashboard_url'),
    callRegistryView(sdkClient, registryAddress, 'get_watched_contracts'),
  ]);

  return {
    address: registryAddress,
    owner: String(owner),
    projectName: String(projectName),
    dashboardUrl: String(dashboardUrl),
    watchedContracts: Array.isArray(watchedContracts) ? watchedContracts.map(String) : [],
  };
}

export async function deployRegistry(input: DeployRegistryInput): Promise<{ stdout: string; stderr: string; address?: string }> {
  const { stdout, stderr } = await execFileAsync('genlayer', ['deploy', '--contract', input.contractPath, '--rpc', input.rpcUrl, '--args', input.projectName, input.dashboardUrl], { timeout: 120_000 });
  const address = extractAddress(stdout + '\n' + stderr);
  return { stdout, stderr, address };
}

async function callRegistryView(client: GenLayerRequestClient, registryAddress: string, method: string): Promise<unknown> {
  return client.request({ method: 'gen_call', params: [{ to: registryAddress, method, args: [] }] });
}

function extractAddress(output: string): string | undefined {
  return output.match(/0x[a-fA-F0-9]{40}/)?.[0];
}
```

- [ ] **Step 2: Create registry read route**

Create `src/app/api/registry/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { getRegistrySetupIssues, loadRegistryConfig } from '@/lib/registry-config';
import { readRegistryState } from '@/lib/genlayer-registry';

export async function GET() {
  const config = loadRegistryConfig();
  const issues = getRegistrySetupIssues(config);
  if (issues.length) return NextResponse.json({ status: 'setup_needed', issues }, { status: 200 });

  try {
    const registry = await readRegistryState(config.rpcUrl!, config.registryAddress!);
    return NextResponse.json({ status: 'ready', registry });
  } catch (error) {
    return NextResponse.json({ status: 'error', message: error instanceof Error ? error.message : 'Failed to read registry.' }, { status: 502 });
  }
}
```

- [ ] **Step 3: Create registry deploy route**

Create `src/app/api/registry/deploy/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { deployRegistry } from '@/lib/genlayer-registry';
import { loadRegistryConfig } from '@/lib/registry-config';

export async function POST() {
  const config = loadRegistryConfig();
  if (!config.rpcUrl) return NextResponse.json({ status: 'setup_needed', message: 'GENLAYER_STUDIONET_RPC_URL or GENLAYER_RPC_URL is required.' }, { status: 400 });

  try {
    const deployment = await deployRegistry({
      rpcUrl: config.rpcUrl,
      dashboardUrl: config.dashboardUrl ?? 'local',
      projectName: 'GenLayer Consensus Watch',
      contractPath: config.contractPath,
    });
    return NextResponse.json({ status: 'deployed', deployment });
  } catch (error) {
    return NextResponse.json({ status: 'error', message: error instanceof Error ? error.message : 'GenLayer CLI deployment failed.' }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run focused build**

Run: `npm run build`
Expected: PASS or expose exact SDK method incompatibility. If `gen_call` is incompatible with current GenLayer RPC, change only `callRegistryView` to the documented method discovered during execution; do not fake responses.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/lib/genlayer-registry.ts src/app/api/registry/route.ts src/app/api/registry/deploy/route.ts
git commit -m "feat: add registry API and deployment route"
```

---

### Task 4: Real Transaction Hash Indexing API

**Files:**
- Create: `src/app/api/watch-targets/executions/route.ts`
- Modify: `packages/genlayer-adapter/src/client.ts` if a single-hash helper is needed

- [ ] **Step 1: Create tx hash API route**

Create `src/app/api/watch-targets/executions/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { createDatabase } from '@db/database';
import { upsertExecutionWithVotes } from '@db/queries';
import { createGenLayerRpcClient } from '@genlayer-adapter/client';
import { normalizeExecution } from '@genlayer-adapter/normalize';
import { isTxHash, normalizeHexInput } from '@/lib/validation';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { txHash?: string } | null;
  const txHash = normalizeHexInput(body?.txHash ?? '');
  if (!isTxHash(txHash)) return NextResponse.json({ status: 'error', message: 'A 32-byte transaction hash is required.' }, { status: 400 });

  const rpcUrl = process.env.GENLAYER_RPC_URL ?? process.env.GENLAYER_STUDIONET_RPC_URL;
  if (!rpcUrl) return NextResponse.json({ status: 'setup_needed', message: 'GENLAYER_RPC_URL or GENLAYER_STUDIONET_RPC_URL is required.' }, { status: 400 });

  try {
    const client = createGenLayerRpcClient({ rpcUrl, trackedTxHashes: [txHash] });
    const [rawExecution] = await client.fetchRecentExecutions();
    if (!rawExecution) return NextResponse.json({ status: 'error', message: 'Transaction was not found.' }, { status: 404 });

    const normalized = normalizeExecution(rawExecution as Parameters<typeof normalizeExecution>[0]);
    const db = createDatabase(process.env.SQLITE_PATH ?? './data/consensus-watch.sqlite');
    upsertExecutionWithVotes(db, normalized.execution, normalized.votes);
    db.close();

    return NextResponse.json({ status: 'indexed', execution: normalized.execution, votes: normalized.votes });
  } catch (error) {
    return NextResponse.json({ status: 'error', message: error instanceof Error ? error.message : 'Failed to index transaction.' }, { status: 502 });
  }
}
```

- [ ] **Step 2: Run build**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 3: Commit**

Run:

```bash
git add src/app/api/watch-targets/executions/route.ts
git commit -m "feat: index real execution transaction hashes"
```

---

### Task 5: Frontend API Client and Control Center

**Files:**
- Modify: `src/lib/api-client.ts`
- Create: `src/components/dashboard/contract-control-center.tsx`
- Modify: `src/components/dashboard/dashboard.tsx`

- [ ] **Step 1: Extend API client**

Append to `src/lib/api-client.ts`:

```ts
export interface RegistryReadyResponse {
  status: 'ready';
  registry: {
    address: string;
    owner: string;
    projectName: string;
    dashboardUrl: string;
    watchedContracts: string[];
  };
}

export interface RegistrySetupResponse {
  status: 'setup_needed';
  issues: Array<{ code: string; message: string }>;
}

export interface RegistryErrorResponse {
  status: 'error';
  message: string;
}

export type RegistryResponse = RegistryReadyResponse | RegistrySetupResponse | RegistryErrorResponse;

export async function fetchRegistry(): Promise<RegistryResponse> {
  const response = await fetch('/api/registry');
  const body = await response.json();
  if (!response.ok && body?.status !== 'error') throw new Error('Failed to load registry');
  return body;
}

export async function deployRegistryFromServer(): Promise<unknown> {
  const response = await fetch('/api/registry/deploy', { method: 'POST' });
  const body = await response.json();
  if (!response.ok) throw new Error(body?.message ?? 'Failed to deploy registry');
  return body;
}

export async function trackExecutionTxHash(txHash: string): Promise<unknown> {
  const response = await fetch('/api/watch-targets/executions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ txHash }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body?.message ?? 'Failed to index transaction');
  return body;
}
```

- [ ] **Step 2: Create control center component**

Create `src/components/dashboard/contract-control-center.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import { deployRegistryFromServer, fetchRegistry, trackExecutionTxHash, type RegistryResponse } from '@/lib/api-client';
import { isHexAddress, isTxHash } from '@/lib/validation';
import { shortAddress } from '@/lib/format';

interface ContractControlCenterProps {
  onIndexedExecution(): void;
}

export function ContractControlCenter({ onIndexedExecution }: ContractControlCenterProps) {
  const { address, isConnected } = useAccount();
  const [registry, setRegistry] = useState<RegistryResponse | null>(null);
  const [contractAddress, setContractAddress] = useState('');
  const [txHash, setTxHash] = useState('');
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  async function loadRegistry() {
    setRegistry(await fetchRegistry());
  }

  useEffect(() => {
    void loadRegistry();
  }, []);

  async function deployRegistry() {
    setBusy(true);
    setStatus('Deploying registry with GenLayer CLI...');
    try {
      const result = await deployRegistryFromServer();
      setStatus(`Registry deployment completed. Add the returned address to GENLAYER_REGISTRY_CONTRACT_ADDRESS: ${JSON.stringify(result)}`);
      await loadRegistry();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Registry deployment failed.');
    } finally {
      setBusy(false);
    }
  }

  async function addWatchedContract() {
    if (!isConnected) {
      setStatus('Connect the owner wallet before adding a watched contract.');
      return;
    }
    if (!isHexAddress(contractAddress)) {
      setStatus('Enter a valid 0x contract address.');
      return;
    }
    setStatus('Browser wallet contract writes are not enabled until the GenLayer wallet client is configured. No transaction was sent.');
  }

  async function trackTxHash() {
    if (!isTxHash(txHash)) {
      setStatus('Enter a valid 32-byte transaction hash.');
      return;
    }
    setBusy(true);
    setStatus('Indexing real transaction...');
    try {
      await trackExecutionTxHash(txHash);
      setStatus('Transaction indexed. Dashboard data refreshed.');
      onIndexedExecution();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Transaction indexing failed.');
    } finally {
      setBusy(false);
    }
  }

  const ownerMatches = registry?.status === 'ready' && address ? registry.registry.owner.toLowerCase() === address.toLowerCase() : false;

  return (
    <section className="mt-6 rounded-3xl border border-cyan-400/20 bg-slate-950/80 p-5 shadow-2xl shadow-cyan-950/20">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-200/80">Contract control center</p>
          <h2 className="mt-2 text-2xl font-black text-white">Real GenLayer interactions</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">Reads registry state from GenLayer, deploys through GenLayer CLI when configured, and indexes only real transaction hashes.</p>
        </div>
        <button className="rounded-full border border-slate-600 px-4 py-2 text-sm text-slate-200 disabled:opacity-50" disabled={busy} onClick={() => void loadRegistry()}>
          Refresh registry
        </button>
      </div>

      {registry?.status === 'setup_needed' && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-950/20 p-4 text-sm text-amber-100">
          <p className="font-semibold">Registry setup needed</p>
          <ul className="mt-2 list-disc pl-5 text-amber-100/80">
            {registry.issues.map((issue) => <li key={issue.code}>{issue.message}</li>)}
          </ul>
          <button className="mt-4 rounded-full bg-amber-300 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50" disabled={busy} onClick={() => void deployRegistry()}>
            Deploy registry with GenLayer CLI
          </button>
        </div>
      )}

      {registry?.status === 'error' && <div className="rounded-2xl border border-rose-400/30 bg-rose-950/20 p-4 text-sm text-rose-100">{registry.message}</div>}

      {registry?.status === 'ready' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
            <p><span className="text-slate-500">Registry:</span> {shortAddress(registry.registry.address)}</p>
            <p><span className="text-slate-500">Owner:</span> {shortAddress(registry.registry.owner)}</p>
            <p><span className="text-slate-500">Wallet:</span> {address ? shortAddress(address) : 'not connected'} {ownerMatches ? '· owner' : ''}</p>
            <p><span className="text-slate-500">Project:</span> {registry.registry.projectName}</p>
            <p><span className="text-slate-500">Dashboard:</span> {registry.registry.dashboardUrl}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
            <p className="font-semibold text-white">Watched contracts</p>
            {registry.registry.watchedContracts.length === 0 ? <p className="mt-2 text-slate-500">No watched contracts registered on-chain.</p> : registry.registry.watchedContracts.map((item) => <p key={item} className="mt-2">{item}</p>)}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Watched contract address</label>
          <input className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" value={contractAddress} onChange={(event) => setContractAddress(event.target.value)} placeholder="0x..." />
          <button className="mt-3 rounded-full bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50" disabled={busy} onClick={() => void addWatchedContract()}>
            Add watched contract on-chain
          </button>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Execution transaction hash</label>
          <input className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" value={txHash} onChange={(event) => setTxHash(event.target.value)} placeholder="0x..." />
          <button className="mt-3 rounded-full bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50" disabled={busy} onClick={() => void trackTxHash()}>
            Track real execution
          </button>
        </div>
      </div>

      {status && <p className="mt-4 rounded-2xl border border-slate-800 bg-slate-950 p-3 text-sm text-slate-300">{status}</p>}
    </section>
  );
}
```

- [ ] **Step 3: Render control center and refresh dashboard**

Modify `src/components/dashboard/dashboard.tsx`:

- Import `ContractControlCenter`.
- Extract the existing `load` logic into a `loadDashboard` callback or local function.
- Render `<ContractControlCenter onIndexedExecution={() => void loadDashboard()} />` after the header and before the metrics grid.

- [ ] **Step 4: Run build**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/lib/api-client.ts src/components/dashboard/contract-control-center.tsx src/components/dashboard/dashboard.tsx
git commit -m "feat: add contract control center"
```

---

### Task 6: Tests and Documentation

**Files:**
- Create/modify tests under `tests/api`
- Modify: `README.md`

- [ ] **Step 1: Add API tests for validation-first behavior**

Create tests that assert:

- `POST /api/watch-targets/executions` rejects non-hash input with 400.
- Missing RPC env returns setup-needed instead of mock data.
- `GET /api/registry` returns setup-needed when registry address is missing.

- [ ] **Step 2: Update README usage**

Add a section:

```md
## Contract interaction MVP

The dashboard can read and operate against a real GenLayer registry contract. It does not fabricate registry state or transaction results.

1. Configure Studionet RPC:
   ```powershell
   $env:GENLAYER_STUDIONET_RPC_URL="https://studio.genlayer.com/api"
   $env:GENLAYER_RPC_URL="https://studio.genlayer.com/api"
   ```
2. Deploy the registry through the UI or CLI:
   ```powershell
   .\scripts\deploy-studionet.ps1 -RpcUrl $env:GENLAYER_STUDIONET_RPC_URL -DashboardUrl "http://localhost:3000"
   ```
3. Set the deployed address:
   ```powershell
   $env:GENLAYER_REGISTRY_CONTRACT_ADDRESS="0x..."
   $env:NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS="0x..."
   ```
4. Start the app:
   ```powershell
   npm run dev:web
   ```

If the GenLayer CLI, RPC, wallet client, or registry address is missing, the UI shows setup/error states instead of mock data.
```

- [ ] **Step 3: Run verification**

Run: `npm test`
Expected: PASS.

Run: `npm run build`
Expected: PASS.

- [ ] **Step 4: Commit**

Run:

```bash
git add tests README.md
git commit -m "test: cover contract interaction setup states"
```

---

## Self-Review

- Spec coverage: contract extension, registry reads, server CLI deploy, tx-hash indexing, frontend control center, no mock fallback, and docs are covered.
- Known implementation constraint: browser-side GenLayer wallet writes are not specified because current available docs/tooling did not confirm a safe SDK method. The UI must state no transaction was sent instead of simulating success until the wallet client path is verified.
- Placeholder scan: no TBD/TODO placeholders.
- Type consistency: registry response types, validation helper names, and API route paths are consistent across tasks.
