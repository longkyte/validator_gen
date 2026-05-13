# GenLayer Consensus Watch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a greenfield MVP dashboard that indexes real GenLayer consensus data, stores 24h history, displays network health/hot contracts/live executions, and includes non-gating wallet connection.

**Architecture:** Use a root Next.js App Router app for the public dashboard and API routes, a Node indexer process for ingestion, SQLite for rolling 24h storage, and small shared packages for domain types, metric calculations, GenLayer normalization, and database access. Keep GenLayer RPC access isolated behind an adapter so missing or changing RPC shapes surface as `unknown` data instead of fabricated records.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Vitest, Playwright, better-sqlite3, Zod, wagmi/viem, npm workspaces, tsx.

---

## File Structure

Create this greenfield structure:

```text
package.json
package-lock.json
tsconfig.base.json
vitest.config.ts
playwright.config.ts
.env.example
.gitignore
next.config.ts
postcss.config.mjs
tailwind.config.ts
src/app/layout.tsx
src/app/page.tsx
src/app/api/overview/route.ts
src/app/api/executions/route.ts
src/app/api/executions/[id]/route.ts
src/components/dashboard/dashboard.tsx
src/components/dashboard/execution-detail-drawer.tsx
src/components/dashboard/health-badge.tsx
src/components/dashboard/wallet-connect-button.tsx
src/components/providers/wallet-provider.tsx
src/lib/api-client.ts
src/lib/format.ts
packages/core/src/types.ts
packages/core/src/metrics.ts
packages/core/src/metrics.test.ts
packages/genlayer-adapter/src/client.ts
packages/genlayer-adapter/src/normalize.ts
packages/genlayer-adapter/src/normalize.test.ts
packages/db/src/schema.ts
packages/db/src/database.ts
packages/db/src/queries.ts
packages/db/src/queries.test.ts
services/indexer/src/config.ts
services/indexer/src/indexer.ts
services/indexer/src/main.ts
services/indexer/src/indexer.test.ts
tests/api/overview.test.ts
tests/e2e/dashboard.spec.ts
```

Responsibilities:

- `packages/core`: canonical domain types and pure metric functions.
- `packages/genlayer-adapter`: RPC client and response normalization only.
- `packages/db`: SQLite schema, writes, reads, and 24h pruning.
- `services/indexer`: polling loop and ingestion orchestration.
- `src/app/api/*`: read-only JSON API for the dashboard.
- `src/components/*`: UI only; no direct GenLayer RPC calls.

---

### Task 1: Scaffold Project Tooling

**Files:**
- Create: `package.json`
- Create: `tsconfig.base.json`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `next.config.ts`
- Create: `postcss.config.mjs`
- Create: `tailwind.config.ts`

- [ ] **Step 1: Create package metadata and scripts**

Create `package.json`:

```json
{
  "name": "genlayer-consensus-watch",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "workspaces": [
    "packages/*",
    "services/*"
  ],
  "scripts": {
    "dev": "concurrently \"npm run dev:web\" \"npm run dev:indexer\"",
    "dev:web": "next dev",
    "dev:indexer": "tsx watch services/indexer/src/main.ts",
    "build": "next build && tsc -p tsconfig.base.json --noEmit",
    "start": "next start",
    "indexer": "tsx services/indexer/src/main.ts",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "lint": "next lint"
  },
  "dependencies": {
    "@tanstack/react-query": "latest",
    "better-sqlite3": "latest",
    "clsx": "latest",
    "concurrently": "latest",
    "next": "latest",
    "react": "latest",
    "react-dom": "latest",
    "tsx": "latest",
    "viem": "latest",
    "wagmi": "latest",
    "zod": "latest"
  },
  "devDependencies": {
    "@playwright/test": "latest",
    "@testing-library/jest-dom": "latest",
    "@testing-library/react": "latest",
    "@types/better-sqlite3": "latest",
    "@types/node": "latest",
    "@types/react": "latest",
    "@types/react-dom": "latest",
    "autoprefixer": "latest",
    "eslint": "latest",
    "eslint-config-next": "latest",
    "jsdom": "latest",
    "postcss": "latest",
    "tailwindcss": "latest",
    "typescript": "latest",
    "vitest": "latest"
  }
}
```

- [ ] **Step 2: Create TypeScript and test config**

Create `tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "baseUrl": ".",
    "paths": {
      "@/components/*": ["src/components/*"],
      "@/lib/*": ["src/lib/*"],
      "@core/*": ["packages/core/src/*"],
      "@db/*": ["packages/db/src/*"],
      "@genlayer-adapter/*": ["packages/genlayer-adapter/src/*"]
    }
  },
  "include": ["next-env.d.ts", "src/**/*.ts", "src/**/*.tsx", "packages/**/*.ts", "services/**/*.ts", "tests/**/*.ts"],
  "exclude": ["node_modules"]
}
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['packages/**/*.test.ts', 'services/**/*.test.ts', 'tests/api/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@core': new URL('./packages/core/src', import.meta.url).pathname,
      '@db': new URL('./packages/db/src', import.meta.url).pathname,
      '@genlayer-adapter': new URL('./packages/genlayer-adapter/src', import.meta.url).pathname,
    },
  },
});
```

Create `playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev:web',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
```

- [ ] **Step 3: Create app config files**

Create `.env.example`:

```env
GENLAYER_RPC_URL=
GENLAYER_WS_URL=
SQLITE_PATH=./data/consensus-watch.sqlite
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
```

Create `.gitignore`:

```gitignore
node_modules
.next
.env
.env.local
data
coverage
playwright-report
test-results
.superpowers
```

Create `next.config.ts`:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {},
};

export default nextConfig;
```

Create `postcss.config.mjs`:

```js
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config;
```

Create `tailwind.config.ts`:

```ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 4: Install dependencies**

Run: `npm install`

Expected: packages install and `package-lock.json` is created.

- [ ] **Step 5: Run initial test command**

Run: `npm test`

Expected: Vitest exits with no tests or passes once files are added; if it reports no tests, continue because Task 2 adds tests.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tsconfig.base.json vitest.config.ts playwright.config.ts .env.example .gitignore next.config.ts postcss.config.mjs tailwind.config.ts
git commit -m "chore: scaffold project tooling"
```

If the directory is not a git repository, skip the commit step and continue.

---

### Task 2: Define Core Types and Metrics

**Files:**
- Create: `packages/core/src/types.ts`
- Create: `packages/core/src/metrics.ts`
- Create: `packages/core/src/metrics.test.ts`

- [ ] **Step 1: Write failing metrics tests**

Create `packages/core/src/metrics.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { calculateRatios, calculateConflictScore, calculateNetworkHealth } from './metrics';
import type { Execution } from './types';

const baseExecution: Execution = {
  id: 'exec-1',
  contractAddress: '0xcontract',
  startedAt: '2026-05-12T10:00:00.000Z',
  status: 'finalized',
  totalValidators: 5,
  agreedValidators: 4,
  dissentedValidators: 1,
  unknownValidators: 0,
  agreementRatio: 0.8,
  dissentRatio: 0.2,
};

describe('metrics', () => {
  it('calculates agreement and dissent ratios from known votes', () => {
    expect(calculateRatios({ agreed: 3, dissented: 1 })).toEqual({ agreementRatio: 0.75, dissentRatio: 0.25 });
  });

  it('returns zero ratios when no known votes exist', () => {
    expect(calculateRatios({ agreed: 0, dissented: 0 })).toEqual({ agreementRatio: 0, dissentRatio: 0 });
  });

  it('calculates higher conflict score for dissent and challenges', () => {
    const low = calculateConflictScore({ executionCount: 10, dissentCount: 1, challengeCount: 0, avgDissentRatio: 0.05 });
    const high = calculateConflictScore({ executionCount: 10, dissentCount: 5, challengeCount: 2, avgDissentRatio: 0.5 });
    expect(high).toBeGreaterThan(low);
  });

  it('marks health unknown without fresh executions', () => {
    expect(calculateNetworkHealth([], new Date('2026-05-12T10:00:00.000Z'))).toEqual({ status: 'unknown', reason: 'No recent execution data' });
  });

  it('marks health green for low dissent', () => {
    expect(calculateNetworkHealth([baseExecution], new Date('2026-05-12T10:05:00.000Z')).status).toBe('green');
  });

  it('marks health red for high dissent', () => {
    const highDissent = { ...baseExecution, id: 'exec-2', agreedValidators: 1, dissentedValidators: 4, agreementRatio: 0.2, dissentRatio: 0.8 };
    expect(calculateNetworkHealth([highDissent], new Date('2026-05-12T10:05:00.000Z')).status).toBe('red');
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run packages/core/src/metrics.test.ts`

Expected: FAIL because `metrics.ts` and `types.ts` do not exist.

- [ ] **Step 3: Create core types**

Create `packages/core/src/types.ts`:

```ts
export type ExecutionStatus = 'pending' | 'finalized' | 'challenged' | 'unknown';
export type ValidatorVoteValue = 'agree' | 'dissent' | 'unknown';
export type NetworkHealthStatus = 'green' | 'amber' | 'red' | 'unknown';

export interface Execution {
  id: string;
  contractAddress: string;
  contractName?: string;
  txHash?: string;
  blockNumber?: number;
  startedAt: string;
  finalizedAt?: string;
  status: ExecutionStatus;
  totalValidators: number;
  agreedValidators: number;
  dissentedValidators: number;
  unknownValidators: number;
  agreementRatio: number;
  dissentRatio: number;
}

export interface ValidatorVote {
  id: string;
  executionId: string;
  validatorAddress: string;
  vote: ValidatorVoteValue;
  reason?: string;
  timestamp: string;
}

export interface ContractConflictScore {
  contractAddress: string;
  windowStart: string;
  windowEnd: string;
  executionCount: number;
  dissentCount: number;
  challengeCount: number;
  avgDissentRatio: number;
  score: number;
}

export interface NetworkHealth {
  status: NetworkHealthStatus;
  reason: string;
}

export interface DashboardOverview {
  health: NetworkHealth;
  avgAgreement24h: number;
  executions24h: number;
  activeValidators: number;
  hotContracts: number;
  lastIndexedAt?: string;
  rpcStatus: 'connected' | 'disconnected' | 'unknown';
}
```

- [ ] **Step 4: Create metrics implementation**

Create `packages/core/src/metrics.ts`:

```ts
import type { ContractConflictScore, Execution, NetworkHealth } from './types';

export function calculateRatios(input: { agreed: number; dissented: number }): { agreementRatio: number; dissentRatio: number } {
  const knownVotes = input.agreed + input.dissented;
  if (knownVotes === 0) return { agreementRatio: 0, dissentRatio: 0 };
  return {
    agreementRatio: round(input.agreed / knownVotes),
    dissentRatio: round(input.dissented / knownVotes),
  };
}

export function calculateConflictScore(input: Omit<ContractConflictScore, 'contractAddress' | 'windowStart' | 'windowEnd' | 'score'>): number {
  const dissentWeight = input.avgDissentRatio * 70;
  const challengeWeight = Math.min(input.challengeCount * 15, 45);
  const volumeWeight = Math.min(input.executionCount, 20);
  return round(dissentWeight + challengeWeight + volumeWeight);
}

export function calculateNetworkHealth(executions: Execution[], now: Date): NetworkHealth {
  const recent = executions.filter((execution) => now.getTime() - new Date(execution.startedAt).getTime() <= 15 * 60 * 1000);
  if (recent.length === 0) return { status: 'unknown', reason: 'No recent execution data' };

  const avgDissent = recent.reduce((sum, execution) => sum + execution.dissentRatio, 0) / recent.length;
  const challenged = recent.filter((execution) => execution.status === 'challenged').length;

  if (avgDissent >= 0.5 || challenged >= 3) return { status: 'red', reason: 'High recent dissent or repeated challenges' };
  if (avgDissent >= 0.2 || challenged >= 1) return { status: 'amber', reason: 'Recent dissent is elevated' };
  return { status: 'green', reason: 'Recent executions show low dissent' };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run packages/core/src/metrics.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/core/src/types.ts packages/core/src/metrics.ts packages/core/src/metrics.test.ts
git commit -m "feat: add consensus metric calculations"
```

---

### Task 3: Build GenLayer Response Normalization

**Files:**
- Create: `packages/genlayer-adapter/src/normalize.ts`
- Create: `packages/genlayer-adapter/src/normalize.test.ts`
- Create: `packages/genlayer-adapter/src/client.ts`

- [ ] **Step 1: Write failing normalization tests**

Create `packages/genlayer-adapter/src/normalize.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { normalizeExecution } from './normalize';

describe('normalizeExecution', () => {
  it('normalizes validator vote data when available', () => {
    const result = normalizeExecution({
      id: 'exec-1',
      contractAddress: '0xabc',
      txHash: '0xtx',
      blockNumber: 10,
      status: 'finalized',
      startedAt: '2026-05-12T10:00:00.000Z',
      votes: [
        { validator: '0x1', vote: 'agree', timestamp: '2026-05-12T10:00:01.000Z' },
        { validator: '0x2', vote: 'dissent', reason: 'different LLM result', timestamp: '2026-05-12T10:00:02.000Z' },
      ],
    });

    expect(result.execution).toMatchObject({
      id: 'exec-1',
      contractAddress: '0xabc',
      totalValidators: 2,
      agreedValidators: 1,
      dissentedValidators: 1,
      unknownValidators: 0,
      agreementRatio: 0.5,
      dissentRatio: 0.5,
    });
    expect(result.votes).toHaveLength(2);
    expect(result.votes[1].reason).toBe('different LLM result');
  });

  it('records unknown validator counts when vote detail is missing', () => {
    const result = normalizeExecution({
      id: 'exec-2',
      contractAddress: '0xdef',
      status: 'pending',
      startedAt: '2026-05-12T10:00:00.000Z',
      totalValidators: 5,
    });

    expect(result.execution).toMatchObject({
      totalValidators: 5,
      agreedValidators: 0,
      dissentedValidators: 0,
      unknownValidators: 5,
      agreementRatio: 0,
      dissentRatio: 0,
    });
    expect(result.votes).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run packages/genlayer-adapter/src/normalize.test.ts`

Expected: FAIL because `normalize.ts` does not exist.

- [ ] **Step 3: Implement normalization**

Create `packages/genlayer-adapter/src/normalize.ts`:

```ts
import { calculateRatios } from '@core/metrics';
import type { Execution, ExecutionStatus, ValidatorVote, ValidatorVoteValue } from '@core/types';

interface RawVote {
  validator?: string;
  validatorAddress?: string;
  vote?: string;
  reason?: string;
  timestamp?: string;
}

interface RawExecution {
  id?: string;
  executionId?: string;
  contractAddress?: string;
  contract?: string;
  contractName?: string;
  txHash?: string;
  blockNumber?: number;
  status?: string;
  startedAt?: string;
  timestamp?: string;
  finalizedAt?: string;
  totalValidators?: number;
  votes?: RawVote[];
}

export interface NormalizedExecutionResult {
  execution: Execution;
  votes: ValidatorVote[];
}

export function normalizeExecution(raw: RawExecution): NormalizedExecutionResult {
  const id = String(raw.id ?? raw.executionId ?? `${raw.contractAddress ?? raw.contract ?? 'unknown'}-${raw.txHash ?? raw.timestamp ?? Date.now()}`);
  const startedAt = raw.startedAt ?? raw.timestamp ?? new Date().toISOString();
  const rawVotes = Array.isArray(raw.votes) ? raw.votes : [];

  const votes: ValidatorVote[] = rawVotes
    .map((vote, index) => normalizeVote(vote, id, startedAt, index))
    .filter((vote): vote is ValidatorVote => vote !== null);

  const agreedValidators = votes.filter((vote) => vote.vote === 'agree').length;
  const dissentedValidators = votes.filter((vote) => vote.vote === 'dissent').length;
  const totalValidators = raw.totalValidators ?? votes.length;
  const unknownValidators = Math.max(totalValidators - agreedValidators - dissentedValidators, 0);
  const ratios = calculateRatios({ agreed: agreedValidators, dissented: dissentedValidators });

  return {
    execution: {
      id,
      contractAddress: String(raw.contractAddress ?? raw.contract ?? 'unknown'),
      contractName: raw.contractName,
      txHash: raw.txHash,
      blockNumber: raw.blockNumber,
      startedAt,
      finalizedAt: raw.finalizedAt,
      status: normalizeStatus(raw.status),
      totalValidators,
      agreedValidators,
      dissentedValidators,
      unknownValidators,
      agreementRatio: ratios.agreementRatio,
      dissentRatio: ratios.dissentRatio,
    },
    votes,
  };
}

function normalizeVote(raw: RawVote, executionId: string, fallbackTimestamp: string, index: number): ValidatorVote | null {
  const validatorAddress = raw.validatorAddress ?? raw.validator;
  if (!validatorAddress) return null;

  return {
    id: `${executionId}-${validatorAddress}-${index}`,
    executionId,
    validatorAddress,
    vote: normalizeVoteValue(raw.vote),
    reason: raw.reason,
    timestamp: raw.timestamp ?? fallbackTimestamp,
  };
}

function normalizeVoteValue(value: string | undefined): ValidatorVoteValue {
  if (value === 'agree' || value === 'accepted' || value === 'yes') return 'agree';
  if (value === 'dissent' || value === 'rejected' || value === 'no') return 'dissent';
  return 'unknown';
}

function normalizeStatus(value: string | undefined): ExecutionStatus {
  if (value === 'pending' || value === 'finalized' || value === 'challenged') return value;
  return 'unknown';
}
```

- [ ] **Step 4: Add GenLayer RPC client**

Create `packages/genlayer-adapter/src/client.ts`:

```ts
export interface GenLayerClientConfig {
  rpcUrl: string;
}

export interface GenLayerRpcClient {
  fetchRecentExecutions(): Promise<unknown[]>;
}

export function createGenLayerRpcClient(config: GenLayerClientConfig): GenLayerRpcClient {
  return {
    async fetchRecentExecutions(): Promise<unknown[]> {
      const response = await fetch(config.rpcUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'gen_getRecentExecutions', params: [] }),
      });

      if (!response.ok) throw new Error(`GenLayer RPC returned ${response.status}`);
      const body = (await response.json()) as { result?: unknown; error?: { message?: string } };
      if (body.error) throw new Error(body.error.message ?? 'GenLayer RPC error');
      return Array.isArray(body.result) ? body.result : [];
    },
  };
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run packages/genlayer-adapter/src/normalize.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/genlayer-adapter/src/normalize.ts packages/genlayer-adapter/src/normalize.test.ts packages/genlayer-adapter/src/client.ts
git commit -m "feat: normalize GenLayer execution data"
```

---

### Task 4: Implement SQLite Storage

**Files:**
- Create: `packages/db/src/schema.ts`
- Create: `packages/db/src/database.ts`
- Create: `packages/db/src/queries.ts`
- Create: `packages/db/src/queries.test.ts`

- [ ] **Step 1: Write failing database tests**

Create `packages/db/src/queries.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createDatabase } from './database';
import { getExecutionDetail, getHotContracts, getOverview, listExecutions, upsertExecutionWithVotes } from './queries';
import type { Execution, ValidatorVote } from '@core/types';

const execution: Execution = {
  id: 'exec-1',
  contractAddress: '0xabc',
  startedAt: '2026-05-12T10:00:00.000Z',
  status: 'challenged',
  totalValidators: 2,
  agreedValidators: 1,
  dissentedValidators: 1,
  unknownValidators: 0,
  agreementRatio: 0.5,
  dissentRatio: 0.5,
};

const votes: ValidatorVote[] = [
  { id: 'vote-1', executionId: 'exec-1', validatorAddress: '0x1', vote: 'agree', timestamp: '2026-05-12T10:00:01.000Z' },
  { id: 'vote-2', executionId: 'exec-1', validatorAddress: '0x2', vote: 'dissent', reason: 'different result', timestamp: '2026-05-12T10:00:02.000Z' },
];

describe('database queries', () => {
  it('stores and reads execution detail with votes', () => {
    const db = createDatabase(':memory:');
    upsertExecutionWithVotes(db, execution, votes);

    const detail = getExecutionDetail(db, 'exec-1');
    expect(detail?.execution.id).toBe('exec-1');
    expect(detail?.votes).toHaveLength(2);
  });

  it('returns overview and hot contracts', () => {
    const db = createDatabase(':memory:');
    upsertExecutionWithVotes(db, execution, votes);

    const overview = getOverview(db, new Date('2026-05-12T10:05:00.000Z'));
    expect(overview.executions24h).toBe(1);
    expect(overview.activeValidators).toBe(2);
    expect(overview.hotContracts).toBe(1);

    const hotContracts = getHotContracts(db, new Date('2026-05-12T10:05:00.000Z'));
    expect(hotContracts[0].contractAddress).toBe('0xabc');
  });

  it('lists recent executions', () => {
    const db = createDatabase(':memory:');
    upsertExecutionWithVotes(db, execution, votes);
    expect(listExecutions(db, 20)[0].id).toBe('exec-1');
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run packages/db/src/queries.test.ts`

Expected: FAIL because database files do not exist.

- [ ] **Step 3: Create schema and database setup**

Create `packages/db/src/schema.ts`:

```ts
export const schema = `
CREATE TABLE IF NOT EXISTS executions (
  id TEXT PRIMARY KEY,
  contract_address TEXT NOT NULL,
  contract_name TEXT,
  tx_hash TEXT,
  block_number INTEGER,
  started_at TEXT NOT NULL,
  finalized_at TEXT,
  status TEXT NOT NULL,
  total_validators INTEGER NOT NULL,
  agreed_validators INTEGER NOT NULL,
  dissented_validators INTEGER NOT NULL,
  unknown_validators INTEGER NOT NULL,
  agreement_ratio REAL NOT NULL,
  dissent_ratio REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS validator_votes (
  id TEXT PRIMARY KEY,
  execution_id TEXT NOT NULL,
  validator_address TEXT NOT NULL,
  vote TEXT NOT NULL,
  reason TEXT,
  timestamp TEXT NOT NULL,
  FOREIGN KEY (execution_id) REFERENCES executions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS indexer_status (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_indexed_at TEXT,
  rpc_status TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_executions_started_at ON executions(started_at);
CREATE INDEX IF NOT EXISTS idx_executions_contract ON executions(contract_address);
CREATE INDEX IF NOT EXISTS idx_votes_execution ON validator_votes(execution_id);
`;
```

Create `packages/db/src/database.ts`:

```ts
import Database from 'better-sqlite3';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { schema } from './schema';

export type SqliteDatabase = Database.Database;

export function createDatabase(path: string): SqliteDatabase {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('foreign_keys = ON');
  db.exec(schema);
  db.prepare('INSERT OR IGNORE INTO indexer_status (id, rpc_status) VALUES (1, ?)').run('unknown');
  return db;
}
```

- [ ] **Step 4: Create query functions**

Create `packages/db/src/queries.ts`:

```ts
import { calculateConflictScore, calculateNetworkHealth } from '@core/metrics';
import type { ContractConflictScore, DashboardOverview, Execution, ValidatorVote } from '@core/types';
import type { SqliteDatabase } from './database';

export function upsertExecutionWithVotes(db: SqliteDatabase, execution: Execution, votes: ValidatorVote[]): void {
  const insertExecution = db.prepare(`
    INSERT OR REPLACE INTO executions (
      id, contract_address, contract_name, tx_hash, block_number, started_at, finalized_at, status,
      total_validators, agreed_validators, dissented_validators, unknown_validators, agreement_ratio, dissent_ratio
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertVote = db.prepare(`
    INSERT OR REPLACE INTO validator_votes (id, execution_id, validator_address, vote, reason, timestamp)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    insertExecution.run(
      execution.id,
      execution.contractAddress,
      execution.contractName ?? null,
      execution.txHash ?? null,
      execution.blockNumber ?? null,
      execution.startedAt,
      execution.finalizedAt ?? null,
      execution.status,
      execution.totalValidators,
      execution.agreedValidators,
      execution.dissentedValidators,
      execution.unknownValidators,
      execution.agreementRatio,
      execution.dissentRatio,
    );
    for (const vote of votes) insertVote.run(vote.id, vote.executionId, vote.validatorAddress, vote.vote, vote.reason ?? null, vote.timestamp);
    db.prepare('UPDATE indexer_status SET last_indexed_at = ?, rpc_status = ? WHERE id = 1').run(new Date().toISOString(), 'connected');
  });

  tx();
}

export function markRpcStatus(db: SqliteDatabase, status: 'connected' | 'disconnected' | 'unknown'): void {
  db.prepare('UPDATE indexer_status SET rpc_status = ? WHERE id = 1').run(status);
}

export function pruneOlderThan(db: SqliteDatabase, cutoff: Date): void {
  db.prepare('DELETE FROM executions WHERE started_at < ?').run(cutoff.toISOString());
}

export function listExecutions(db: SqliteDatabase, limit: number): Execution[] {
  const rows = db.prepare('SELECT * FROM executions ORDER BY started_at DESC LIMIT ?').all(limit) as ExecutionRow[];
  return rows.map(mapExecution);
}

export function getExecutionDetail(db: SqliteDatabase, id: string): { execution: Execution; votes: ValidatorVote[] } | null {
  const row = db.prepare('SELECT * FROM executions WHERE id = ?').get(id) as ExecutionRow | undefined;
  if (!row) return null;
  const votes = db.prepare('SELECT * FROM validator_votes WHERE execution_id = ? ORDER BY timestamp ASC').all(id) as VoteRow[];
  return { execution: mapExecution(row), votes: votes.map(mapVote) };
}

export function getOverview(db: SqliteDatabase, now: Date): DashboardOverview {
  const executions = listExecutions(db, 500).filter((execution) => now.getTime() - new Date(execution.startedAt).getTime() <= 24 * 60 * 60 * 1000);
  const activeValidators = new Set(
    (db.prepare('SELECT DISTINCT validator_address FROM validator_votes').all() as Array<{ validator_address: string }>).map((row) => row.validator_address),
  ).size;
  const status = db.prepare('SELECT last_indexed_at, rpc_status FROM indexer_status WHERE id = 1').get() as { last_indexed_at?: string; rpc_status: 'connected' | 'disconnected' | 'unknown' };
  const hotContracts = getHotContracts(db, now).filter((contract) => contract.score > 20).length;
  const avgAgreement24h = executions.length === 0 ? 0 : round(executions.reduce((sum, execution) => sum + execution.agreementRatio, 0) / executions.length);

  return {
    health: calculateNetworkHealth(executions, now),
    avgAgreement24h,
    executions24h: executions.length,
    activeValidators,
    hotContracts,
    lastIndexedAt: status.last_indexed_at,
    rpcStatus: status.rpc_status,
  };
}

export function getHotContracts(db: SqliteDatabase, now: Date): ContractConflictScore[] {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const rows = db.prepare(`
    SELECT contract_address, COUNT(*) as execution_count, SUM(dissented_validators) as dissent_count,
      SUM(CASE WHEN status = 'challenged' THEN 1 ELSE 0 END) as challenge_count,
      AVG(dissent_ratio) as avg_dissent_ratio
    FROM executions
    WHERE started_at >= ?
    GROUP BY contract_address
  `).all(cutoff) as Array<{ contract_address: string; execution_count: number; dissent_count: number; challenge_count: number; avg_dissent_ratio: number }>;

  return rows
    .map((row) => ({
      contractAddress: row.contract_address,
      windowStart: cutoff,
      windowEnd: now.toISOString(),
      executionCount: row.execution_count,
      dissentCount: row.dissent_count,
      challengeCount: row.challenge_count,
      avgDissentRatio: round(row.avg_dissent_ratio),
      score: calculateConflictScore({
        executionCount: row.execution_count,
        dissentCount: row.dissent_count,
        challengeCount: row.challenge_count,
        avgDissentRatio: row.avg_dissent_ratio,
      }),
    }))
    .sort((a, b) => b.score - a.score);
}

interface ExecutionRow {
  id: string;
  contract_address: string;
  contract_name: string | null;
  tx_hash: string | null;
  block_number: number | null;
  started_at: string;
  finalized_at: string | null;
  status: Execution['status'];
  total_validators: number;
  agreed_validators: number;
  dissented_validators: number;
  unknown_validators: number;
  agreement_ratio: number;
  dissent_ratio: number;
}

interface VoteRow {
  id: string;
  execution_id: string;
  validator_address: string;
  vote: ValidatorVote['vote'];
  reason: string | null;
  timestamp: string;
}

function mapExecution(row: ExecutionRow): Execution {
  return {
    id: row.id,
    contractAddress: row.contract_address,
    contractName: row.contract_name ?? undefined,
    txHash: row.tx_hash ?? undefined,
    blockNumber: row.block_number ?? undefined,
    startedAt: row.started_at,
    finalizedAt: row.finalized_at ?? undefined,
    status: row.status,
    totalValidators: row.total_validators,
    agreedValidators: row.agreed_validators,
    dissentedValidators: row.dissented_validators,
    unknownValidators: row.unknown_validators,
    agreementRatio: row.agreement_ratio,
    dissentRatio: row.dissent_ratio,
  };
}

function mapVote(row: VoteRow): ValidatorVote {
  return {
    id: row.id,
    executionId: row.execution_id,
    validatorAddress: row.validator_address,
    vote: row.vote,
    reason: row.reason ?? undefined,
    timestamp: row.timestamp,
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run packages/db/src/queries.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema.ts packages/db/src/database.ts packages/db/src/queries.ts packages/db/src/queries.test.ts
git commit -m "feat: add sqlite consensus storage"
```

---

### Task 5: Implement Indexer Service

**Files:**
- Create: `services/indexer/src/config.ts`
- Create: `services/indexer/src/indexer.ts`
- Create: `services/indexer/src/main.ts`
- Create: `services/indexer/src/indexer.test.ts`

- [ ] **Step 1: Write failing indexer test**

Create `services/indexer/src/indexer.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createDatabase } from '@db/database';
import { getOverview } from '@db/queries';
import { runIndexerTick } from './indexer';

describe('runIndexerTick', () => {
  it('fetches, normalizes, stores, and marks RPC connected', async () => {
    const db = createDatabase(':memory:');
    await runIndexerTick({
      db,
      client: {
        async fetchRecentExecutions() {
          return [
            {
              id: 'exec-1',
              contractAddress: '0xabc',
              status: 'finalized',
              startedAt: '2026-05-12T10:00:00.000Z',
              votes: [
                { validator: '0x1', vote: 'agree', timestamp: '2026-05-12T10:00:01.000Z' },
                { validator: '0x2', vote: 'dissent', timestamp: '2026-05-12T10:00:02.000Z' },
              ],
            },
          ];
        },
      },
      now: new Date('2026-05-12T10:05:00.000Z'),
    });

    const overview = getOverview(db, new Date('2026-05-12T10:05:00.000Z'));
    expect(overview.executions24h).toBe(1);
    expect(overview.rpcStatus).toBe('connected');
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run services/indexer/src/indexer.test.ts`

Expected: FAIL because indexer files do not exist.

- [ ] **Step 3: Implement config**

Create `services/indexer/src/config.ts`:

```ts
export interface IndexerConfig {
  rpcUrl: string;
  sqlitePath: string;
  pollIntervalMs: number;
}

export function loadIndexerConfig(env: NodeJS.ProcessEnv = process.env): IndexerConfig {
  if (!env.GENLAYER_RPC_URL) throw new Error('GENLAYER_RPC_URL is required');
  return {
    rpcUrl: env.GENLAYER_RPC_URL,
    sqlitePath: env.SQLITE_PATH ?? './data/consensus-watch.sqlite',
    pollIntervalMs: 5_000,
  };
}
```

- [ ] **Step 4: Implement indexer tick and loop**

Create `services/indexer/src/indexer.ts`:

```ts
import type { GenLayerRpcClient } from '@genlayer-adapter/client';
import { normalizeExecution } from '@genlayer-adapter/normalize';
import type { SqliteDatabase } from '@db/database';
import { markRpcStatus, pruneOlderThan, upsertExecutionWithVotes } from '@db/queries';

export interface IndexerTickInput {
  db: SqliteDatabase;
  client: GenLayerRpcClient;
  now: Date;
}

export async function runIndexerTick(input: IndexerTickInput): Promise<void> {
  try {
    const rawExecutions = await input.client.fetchRecentExecutions();
    for (const rawExecution of rawExecutions) {
      const normalized = normalizeExecution(rawExecution as Parameters<typeof normalizeExecution>[0]);
      upsertExecutionWithVotes(input.db, normalized.execution, normalized.votes);
    }
    pruneOlderThan(input.db, new Date(input.now.getTime() - 24 * 60 * 60 * 1000));
    markRpcStatus(input.db, 'connected');
  } catch (error) {
    markRpcStatus(input.db, 'disconnected');
    console.error(error);
  }
}

export function startIndexerLoop(input: Omit<IndexerTickInput, 'now'> & { pollIntervalMs: number }): NodeJS.Timeout {
  void runIndexerTick({ ...input, now: new Date() });
  return setInterval(() => {
    void runIndexerTick({ ...input, now: new Date() });
  }, input.pollIntervalMs);
}
```

- [ ] **Step 5: Implement service entrypoint**

Create `services/indexer/src/main.ts`:

```ts
import { createDatabase } from '@db/database';
import { createGenLayerRpcClient } from '@genlayer-adapter/client';
import { loadIndexerConfig } from './config';
import { startIndexerLoop } from './indexer';

const config = loadIndexerConfig();
const db = createDatabase(config.sqlitePath);
const client = createGenLayerRpcClient({ rpcUrl: config.rpcUrl });

startIndexerLoop({ db, client, pollIntervalMs: config.pollIntervalMs });
console.log(`GenLayer indexer polling every ${config.pollIntervalMs}ms`);
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run services/indexer/src/indexer.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add services/indexer/src/config.ts services/indexer/src/indexer.ts services/indexer/src/main.ts services/indexer/src/indexer.test.ts
git commit -m "feat: add GenLayer indexer service"
```

---

### Task 6: Add Next.js API Routes

**Files:**
- Create: `src/app/api/overview/route.ts`
- Create: `src/app/api/executions/route.ts`
- Create: `src/app/api/executions/[id]/route.ts`
- Create: `src/lib/server-db.ts`
- Create: `tests/api/overview.test.ts`

- [ ] **Step 1: Write failing API test**

Create `tests/api/overview.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createDatabase } from '@db/database';
import { upsertExecutionWithVotes } from '@db/queries';
import { buildOverviewResponse } from '../../src/app/api/overview/route';

describe('overview api', () => {
  it('returns dashboard overview from database', () => {
    const db = createDatabase(':memory:');
    upsertExecutionWithVotes(
      db,
      {
        id: 'exec-1',
        contractAddress: '0xabc',
        startedAt: '2026-05-12T10:00:00.000Z',
        status: 'finalized',
        totalValidators: 1,
        agreedValidators: 1,
        dissentedValidators: 0,
        unknownValidators: 0,
        agreementRatio: 1,
        dissentRatio: 0,
      },
      [{ id: 'vote-1', executionId: 'exec-1', validatorAddress: '0x1', vote: 'agree', timestamp: '2026-05-12T10:00:01.000Z' }],
    );

    const response = buildOverviewResponse(db, new Date('2026-05-12T10:05:00.000Z'));
    expect(response.executions24h).toBe(1);
    expect(response.health.status).toBe('green');
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run tests/api/overview.test.ts`

Expected: FAIL because API route does not exist.

- [ ] **Step 3: Create server DB helper**

Create `src/lib/server-db.ts`:

```ts
import { createDatabase, type SqliteDatabase } from '@db/database';

let db: SqliteDatabase | null = null;

export function getServerDatabase(): SqliteDatabase {
  if (!db) db = createDatabase(process.env.SQLITE_PATH ?? './data/consensus-watch.sqlite');
  return db;
}
```

- [ ] **Step 4: Create overview route**

Create `src/app/api/overview/route.ts`:

```ts
import { NextResponse } from 'next/server';
import type { SqliteDatabase } from '@db/database';
import { getOverview } from '@db/queries';
import { getServerDatabase } from '@/lib/server-db';

export function buildOverviewResponse(db: SqliteDatabase, now: Date) {
  return getOverview(db, now);
}

export async function GET() {
  return NextResponse.json(buildOverviewResponse(getServerDatabase(), new Date()));
}
```

- [ ] **Step 5: Create executions routes**

Create `src/app/api/executions/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { getHotContracts, listExecutions } from '@db/queries';
import { getServerDatabase } from '@/lib/server-db';

export async function GET() {
  const db = getServerDatabase();
  return NextResponse.json({
    executions: listExecutions(db, 100),
    hotContracts: getHotContracts(db, new Date()),
  });
}
```

Create `src/app/api/executions/[id]/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { getExecutionDetail } from '@db/queries';
import { getServerDatabase } from '@/lib/server-db';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const detail = getExecutionDetail(getServerDatabase(), id);
  if (!detail) return NextResponse.json({ error: 'Execution not found' }, { status: 404 });
  return NextResponse.json(detail);
}
```

- [ ] **Step 6: Run API tests**

Run: `npx vitest run tests/api/overview.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/app/api/overview/route.ts src/app/api/executions/route.ts src/app/api/executions/[id]/route.ts src/lib/server-db.ts tests/api/overview.test.ts
git commit -m "feat: expose dashboard api routes"
```

---

### Task 7: Build Dashboard UI and Wallet Connection

**Files:**
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `src/app/globals.css`
- Create: `src/components/providers/wallet-provider.tsx`
- Create: `src/components/dashboard/wallet-connect-button.tsx`
- Create: `src/components/dashboard/health-badge.tsx`
- Create: `src/components/dashboard/execution-detail-drawer.tsx`
- Create: `src/components/dashboard/dashboard.tsx`
- Create: `src/lib/api-client.ts`
- Create: `src/lib/format.ts`

- [ ] **Step 1: Create API client and format helpers**

Create `src/lib/api-client.ts`:

```ts
import type { ContractConflictScore, DashboardOverview, Execution, ValidatorVote } from '@core/types';

export interface ExecutionsResponse {
  executions: Execution[];
  hotContracts: ContractConflictScore[];
}

export interface ExecutionDetailResponse {
  execution: Execution;
  votes: ValidatorVote[];
}

export async function fetchOverview(): Promise<DashboardOverview> {
  const response = await fetch('/api/overview');
  if (!response.ok) throw new Error('Failed to load overview');
  return response.json();
}

export async function fetchExecutions(): Promise<ExecutionsResponse> {
  const response = await fetch('/api/executions');
  if (!response.ok) throw new Error('Failed to load executions');
  return response.json();
}

export async function fetchExecutionDetail(id: string): Promise<ExecutionDetailResponse> {
  const response = await fetch(`/api/executions/${id}`);
  if (!response.ok) throw new Error('Failed to load execution detail');
  return response.json();
}
```

Create `src/lib/format.ts`:

```ts
export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function shortAddress(value: string): string {
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function formatTime(value?: string): string {
  if (!value) return 'never';
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value));
}
```

- [ ] **Step 2: Add root layout and styles**

Create `src/app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  color-scheme: dark;
}

body {
  margin: 0;
  background: #070b12;
  color: #e5edf7;
}
```

Create `src/app/layout.tsx`:

```tsx
import type { Metadata } from 'next';
import './globals.css';
import { WalletProvider } from '@/components/providers/wallet-provider';

export const metadata: Metadata = {
  title: 'GenLayer Consensus Watch',
  description: 'Public dashboard for GenLayer validator consensus behavior',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 3: Create wallet provider and connect button**

Create `src/components/providers/wallet-provider.tsx`:

```tsx
'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { useState } from 'react';

const config = createConfig({
  chains: [mainnet],
  connectors: [injected()],
  transports: {
    [mainnet.id]: http(),
  },
});

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
```

Create `src/components/dashboard/wallet-connect-button.tsx`:

```tsx
'use client';

import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { shortAddress } from '@/lib/format';

export function WalletConnectButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();

  if (isConnected && address) {
    return (
      <button className="rounded-lg border border-cyan-500/40 px-4 py-2 text-sm text-cyan-100 hover:bg-cyan-500/10" onClick={() => disconnect()}>
        {shortAddress(address)} · Disconnect
      </button>
    );
  }

  return (
    <button
      className="rounded-lg border border-cyan-500/40 px-4 py-2 text-sm text-cyan-100 hover:bg-cyan-500/10 disabled:opacity-50"
      disabled={isPending || connectors.length === 0}
      onClick={() => connect({ connector: connectors[0] })}
    >
      {isPending ? 'Connecting…' : 'Connect wallet'}
    </button>
  );
}
```

- [ ] **Step 4: Create dashboard components**

Create `src/components/dashboard/health-badge.tsx`:

```tsx
import type { NetworkHealth } from '@core/types';

const classes = {
  green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  red: 'border-red-500/40 bg-red-500/10 text-red-200',
  unknown: 'border-slate-500/40 bg-slate-500/10 text-slate-200',
};

export function HealthBadge({ health }: { health: NetworkHealth }) {
  return <span className={`rounded-full border px-3 py-1 text-sm uppercase ${classes[health.status]}`}>{health.status}</span>;
}
```

Create `src/components/dashboard/execution-detail-drawer.tsx`:

```tsx
'use client';

import type { ExecutionDetailResponse } from '@/lib/api-client';
import { formatPercent, formatTime, shortAddress } from '@/lib/format';

export function ExecutionDetailDrawer({ detail, onClose }: { detail: ExecutionDetailResponse | null; onClose: () => void }) {
  if (!detail) return null;
  return (
    <aside className="fixed inset-y-0 right-0 w-full max-w-xl overflow-y-auto border-l border-slate-800 bg-slate-950 p-6 shadow-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Execution detail</h2>
        <button className="rounded border border-slate-700 px-3 py-1 text-sm" onClick={onClose}>Close</button>
      </div>
      <div className="space-y-3 text-sm text-slate-300">
        <p><span className="text-slate-500">Contract:</span> {detail.execution.contractAddress}</p>
        <p><span className="text-slate-500">Status:</span> {detail.execution.status}</p>
        <p><span className="text-slate-500">Started:</span> {formatTime(detail.execution.startedAt)}</p>
        <p><span className="text-slate-500">Agreement:</span> {formatPercent(detail.execution.agreementRatio)}</p>
      </div>
      <h3 className="mt-8 mb-3 font-semibold">Validator timeline</h3>
      {detail.votes.length === 0 ? (
        <p className="rounded-lg border border-slate-800 p-4 text-sm text-slate-400">Validator-level vote detail unavailable for this execution.</p>
      ) : (
        <div className="space-y-2">
          {detail.votes.map((vote) => (
            <div key={vote.id} className="rounded-lg border border-slate-800 p-3 text-sm">
              <div className="flex justify-between"><span>{shortAddress(vote.validatorAddress)}</span><span>{vote.vote}</span></div>
              <div className="text-slate-500">{formatTime(vote.timestamp)}{vote.reason ? ` · ${vote.reason}` : ''}</div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
```

Create `src/components/dashboard/dashboard.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';
import type { ContractConflictScore, DashboardOverview, Execution } from '@core/types';
import { fetchExecutionDetail, fetchExecutions, fetchOverview, type ExecutionDetailResponse } from '@/lib/api-client';
import { formatPercent, formatTime, shortAddress } from '@/lib/format';
import { ExecutionDetailDrawer } from './execution-detail-drawer';
import { HealthBadge } from './health-badge';
import { WalletConnectButton } from './wallet-connect-button';

export function Dashboard() {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [hotContracts, setHotContracts] = useState<ContractConflictScore[]>([]);
  const [detail, setDetail] = useState<ExecutionDetailResponse | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const [overviewData, executionData] = await Promise.all([fetchOverview(), fetchExecutions()]);
      if (!active) return;
      setOverview(overviewData);
      setExecutions(executionData.executions);
      setHotContracts(executionData.hotContracts);
    }
    void load();
    const interval = setInterval(load, 5_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  async function openDetail(id: string) {
    setDetail(await fetchExecutionDetail(id));
  }

  return (
    <main className="min-h-screen p-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">GenLayer Consensus Watch</h1>
          <p className="text-slate-400">Live visibility into GenLayer validator agreement and dissent.</p>
        </div>
        <WalletConnectButton />
      </header>

      <section className="mb-6 grid gap-4 md:grid-cols-5">
        <Card title="Network health">{overview ? <><HealthBadge health={overview.health} /><p className="mt-2 text-xs text-slate-400">{overview.health.reason}</p></> : 'Loading…'}</Card>
        <Card title="Avg agreement">{overview ? formatPercent(overview.avgAgreement24h) : '—'}</Card>
        <Card title="Executions 24h">{overview?.executions24h ?? '—'}</Card>
        <Card title="Active validators">{overview?.activeValidators ?? '—'}</Card>
        <Card title="Hot contracts">{overview?.hotContracts ?? '—'}</Card>
      </section>

      <section className="mb-6 rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-sm text-slate-400">
        RPC status: <span className="text-slate-100">{overview?.rpcStatus ?? 'unknown'}</span> · Last indexed: <span className="text-slate-100">{formatTime(overview?.lastIndexedAt)}</span>
      </section>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <h2 className="mb-4 text-xl font-semibold">Live executions</h2>
          {executions.length === 0 ? <p className="text-slate-400">Waiting for GenLayer activity from the indexer.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-slate-400"><tr><th>Contract</th><th>Status</th><th>Agreement</th><th>Votes</th><th>Updated</th></tr></thead>
                <tbody>
                  {executions.map((execution) => (
                    <tr key={execution.id} className="cursor-pointer border-t border-slate-800 hover:bg-slate-800/40" onClick={() => void openDetail(execution.id)}>
                      <td className="py-3">{shortAddress(execution.contractAddress)}</td>
                      <td>{execution.status}</td>
                      <td>{formatPercent(execution.agreementRatio)}</td>
                      <td>{execution.agreedValidators}/{execution.dissentedValidators}/{execution.unknownValidators}</td>
                      <td>{formatTime(execution.startedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <h2 className="mb-4 text-xl font-semibold">Hot contracts</h2>
          <div className="space-y-3">
            {hotContracts.map((contract) => (
              <div key={contract.contractAddress} className="rounded-lg border border-slate-800 p-3">
                <div className="flex justify-between"><span>{shortAddress(contract.contractAddress)}</span><span>{contract.score}</span></div>
                <div className="text-xs text-slate-400">{contract.executionCount} executions · {formatPercent(contract.avgDissentRatio)} avg dissent · {contract.challengeCount} challenges</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ExecutionDetailDrawer detail={detail} onClose={() => setDetail(null)} />
    </main>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"><p className="text-sm text-slate-400">{title}</p><div className="mt-2 text-2xl font-semibold">{children}</div></div>;
}
```

- [ ] **Step 5: Create page**

Create `src/app/page.tsx`:

```tsx
import { Dashboard } from '@/components/dashboard/dashboard';

export default function Home() {
  return <Dashboard />;
}
```

- [ ] **Step 6: Run build/type check**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/app/layout.tsx src/app/page.tsx src/app/globals.css src/components/providers/wallet-provider.tsx src/components/dashboard/wallet-connect-button.tsx src/components/dashboard/health-badge.tsx src/components/dashboard/execution-detail-drawer.tsx src/components/dashboard/dashboard.tsx src/lib/api-client.ts src/lib/format.ts
git commit -m "feat: add public consensus dashboard"
```

---

### Task 8: Add E2E Browser Verification

**Files:**
- Create: `tests/e2e/dashboard.spec.ts`

- [ ] **Step 1: Write Playwright test**

Create `tests/e2e/dashboard.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('dashboard renders core public MVP elements', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'GenLayer Consensus Watch' })).toBeVisible();
  await expect(page.getByRole('button', { name: /connect wallet/i })).toBeVisible();
  await expect(page.getByText('Network health')).toBeVisible();
  await expect(page.getByText('Live executions')).toBeVisible();
  await expect(page.getByText('Hot contracts')).toBeVisible();
  await expect(page.getByText(/RPC status/i)).toBeVisible();
});
```

- [ ] **Step 2: Run E2E test**

Run: `npx playwright install chromium && npm run test:e2e`

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/dashboard.spec.ts
git commit -m "test: verify dashboard shell in browser"
```

---

### Task 9: Final Verification and Documentation Check

**Files:**
- Modify if needed: `.env.example`
- Modify if needed: `docs/superpowers/specs/2026-05-12-genlayer-consensus-watch-design.md`

- [ ] **Step 1: Run unit tests**

Run: `npm test`

Expected: PASS.

- [ ] **Step 2: Run production build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 3: Run browser verification**

Run: `npm run test:e2e`

Expected: PASS.

- [ ] **Step 4: Confirm local startup commands**

Run with a real endpoint configured in `.env.local`:

```bash
npm run dev
```

Expected: Next.js starts, indexer starts, dashboard loads, wallet button appears, and RPC status reflects connection state.

- [ ] **Step 5: Commit final adjustments**

```bash
git add .
git commit -m "chore: finalize GenLayer consensus watch MVP"
```

Skip this commit if there are no changes or the directory is not a git repository.

---

## Self-Review

- Spec coverage: dashboard, GenLayer adapter, polling indexer, SQLite 24h storage, hot contracts, network health, wallet connection, API routes, error states, and browser verification are covered.
- Placeholder scan: no `TBD`, `TODO`, or undefined future-work steps are required for MVP execution.
- Type consistency: core `Execution`, `ValidatorVote`, `ContractConflictScore`, and `DashboardOverview` are reused across adapter, DB, API, and UI tasks.
