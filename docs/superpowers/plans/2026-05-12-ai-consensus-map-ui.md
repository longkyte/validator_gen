# AI Consensus Map UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the existing GenLayer Consensus Watch presentation layer into an AI Consensus Map DApp interface without changing backend, schema, indexer, or API behavior.

**Architecture:** Keep `Dashboard` as the client-side data coordinator using the current API client and 5-second refresh interval. Split presentation into focused components: `ConsensusMap`, `MetricCard`, `ExecutionList`, and `HotContractsPanel`, then restyle the page, wallet button, drawer, and global background around the approved dark AI-network visual direction.

**Tech Stack:** Next.js App Router, React, TypeScript, Tailwind CSS, wagmi, Playwright, Vitest.

---

## File Structure

Create or modify only presentation/test files:

```text
src/app/globals.css
src/components/dashboard/dashboard.tsx
src/components/dashboard/consensus-map.tsx
src/components/dashboard/metric-card.tsx
src/components/dashboard/execution-list.tsx
src/components/dashboard/hot-contracts-panel.tsx
src/components/dashboard/execution-detail-drawer.tsx
src/components/dashboard/wallet-connect-button.tsx
tests/e2e/dashboard.spec.ts
```

Responsibilities:

- `dashboard.tsx`: fetch API data, track selected execution detail, pass props to UI components.
- `consensus-map.tsx`: render central execution/contract node, validator vote nodes when available, and honest empty/unknown state.
- `metric-card.tsx`: reusable visual metric card.
- `execution-list.tsx`: render live executions with mini agreement bars.
- `hot-contracts-panel.tsx`: render leaderboard with conflict score bars.
- `execution-detail-drawer.tsx`: keep drawer behavior and restyle detail/timeline.
- `wallet-connect-button.tsx`: restyle existing non-gating wallet control.
- `dashboard.spec.ts`: verify the redesigned shell and empty state.

---

### Task 1: Add Consensus Map Component

**Files:**
- Create: `src/components/dashboard/consensus-map.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/dashboard/consensus-map.tsx`:

```tsx
import type { Execution, ValidatorVote } from '@core/types';
import { formatPercent, shortAddress } from '@/lib/format';

interface ConsensusMapProps {
  execution: Execution | null;
  votes: ValidatorVote[];
}

const nodePositions = [
  { left: '50%', top: '12%' },
  { left: '78%', top: '30%' },
  { left: '78%', top: '68%' },
  { left: '50%', top: '86%' },
  { left: '22%', top: '68%' },
  { left: '22%', top: '30%' },
];

export function ConsensusMap({ execution, votes }: ConsensusMapProps) {
  const hasVotes = votes.length > 0;

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-cyan-400/20 bg-[radial-gradient(circle_at_50%_30%,rgba(14,165,233,0.28),rgba(15,23,42,0.86)_45%,rgba(2,6,23,1)_100%)] p-6 shadow-2xl shadow-cyan-950/40">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(125,211,252,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(125,211,252,0.06)_1px,transparent_1px)] bg-[size:32px_32px]" />
      <div className="relative z-10 mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-cyan-200/80">AI consensus observatory</p>
          <h2 className="mt-2 text-2xl font-bold text-white">Consensus Map</h2>
          <p className="mt-1 text-sm text-slate-300">
            {hasVotes ? 'Validator votes are mapped from indexed GenLayer execution data.' : 'Waiting for validator vote data.'}
          </p>
        </div>
        <div className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-100">
          {execution ? `${formatPercent(execution.agreementRatio)} agreement` : 'No execution selected'}
        </div>
      </div>

      <div className="relative z-10 min-h-[360px] rounded-[1.5rem] border border-white/10 bg-slate-950/40">
        {execution ? (
          <>
            <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
              {hasVotes && votes.slice(0, 6).map((vote, index) => {
                const position = nodePositions[index % nodePositions.length];
                return <line key={vote.id} x1="50%" y1="50%" x2={position.left} y2={position.top} stroke={vote.vote === 'dissent' ? '#fb7185' : vote.vote === 'agree' ? '#34d399' : '#64748b'} strokeOpacity="0.65" strokeWidth="2" />;
              })}
            </svg>

            <div className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-cyan-200/60 bg-cyan-300/20 text-center shadow-[0_0_60px_rgba(34,211,238,0.35)]">
              <span className="text-xs uppercase tracking-widest text-cyan-100">Execution</span>
              <span className="mt-1 text-sm font-bold text-white">{shortAddress(execution.contractAddress)}</span>
              <span className="text-xs text-cyan-100/80">{execution.status}</span>
            </div>

            {hasVotes ? votes.slice(0, 6).map((vote, index) => {
              const position = nodePositions[index % nodePositions.length];
              return (
                <div key={vote.id} className={`absolute flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border text-center text-[11px] shadow-lg ${voteClassName(vote.vote)}`} style={position}>
                  <span className="font-semibold">{shortAddress(vote.validatorAddress)}</span>
                  <span className="uppercase">{vote.vote}</span>
                </div>
              );
            }) : (
              <div className="absolute inset-x-6 bottom-6 rounded-2xl border border-slate-600/40 bg-slate-950/70 p-4 text-center text-sm text-slate-300">
                Validator-level vote detail is unavailable for this execution. The dashboard will show nodes as soon as GenLayer exposes indexed vote data.
              </div>
            )}
          </>
        ) : (
          <div className="flex min-h-[360px] items-center justify-center p-8 text-center">
            <div>
              <div className="mx-auto mb-4 h-20 w-20 rounded-full border border-slate-500/50 bg-slate-800/60 shadow-[0_0_40px_rgba(100,116,139,0.25)]" />
              <p className="text-lg font-semibold text-white">Waiting for GenLayer activity</p>
              <p className="mt-2 max-w-md text-sm text-slate-400">Start the indexer with a real GenLayer RPC endpoint to populate executions and validator vote data.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function voteClassName(vote: ValidatorVote['vote']): string {
  if (vote === 'agree') return 'border-emerald-300/60 bg-emerald-400/20 text-emerald-50 shadow-emerald-900/40';
  if (vote === 'dissent') return 'border-rose-300/60 bg-rose-400/20 text-rose-50 shadow-rose-900/40';
  return 'border-slate-400/60 bg-slate-500/20 text-slate-100 shadow-slate-900/40';
}
```

- [ ] **Step 2: Run TypeScript check through build**

Run: `npm run build`

Expected: build may fail because the component is not wired yet, but there must be no syntax errors in `consensus-map.tsx`. If it fails only because later components are not created, continue.

- [ ] **Step 3: Commit if git is available**

```bash
git add src/components/dashboard/consensus-map.tsx
git commit -m "feat: add consensus map component"
```

If the directory is not a git repository, skip the commit step.

---

### Task 2: Add Presentation Panel Components

**Files:**
- Create: `src/components/dashboard/metric-card.tsx`
- Create: `src/components/dashboard/execution-list.tsx`
- Create: `src/components/dashboard/hot-contracts-panel.tsx`

- [ ] **Step 1: Create reusable metric card**

Create `src/components/dashboard/metric-card.tsx`:

```tsx
import type { ReactNode } from 'react';

interface MetricCardProps {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'slate';
}

const accents = {
  cyan: 'from-cyan-400/15 to-slate-950 border-cyan-300/20',
  emerald: 'from-emerald-400/15 to-slate-950 border-emerald-300/20',
  amber: 'from-amber-400/15 to-slate-950 border-amber-300/20',
  rose: 'from-rose-400/15 to-slate-950 border-rose-300/20',
  slate: 'from-slate-400/10 to-slate-950 border-slate-500/20',
};

export function MetricCard({ label, value, detail, accent = 'cyan' }: MetricCardProps) {
  return (
    <div className={`rounded-2xl border bg-gradient-to-br p-4 shadow-lg shadow-slate-950/30 ${accents[accent]}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{label}</p>
      <div className="mt-3 text-2xl font-bold text-white">{value}</div>
      {detail ? <div className="mt-2 text-xs text-slate-400">{detail}</div> : null}
    </div>
  );
}
```

- [ ] **Step 2: Create live execution list**

Create `src/components/dashboard/execution-list.tsx`:

```tsx
import type { Execution } from '@core/types';
import { formatPercent, formatTime, shortAddress } from '@/lib/format';

interface ExecutionListProps {
  executions: Execution[];
  onSelect: (id: string) => void;
}

export function ExecutionList({ executions, onSelect }: ExecutionListProps) {
  return (
    <section className="rounded-[1.5rem] border border-slate-700/60 bg-slate-950/70 p-5 shadow-xl shadow-slate-950/30">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-200/70">Realtime feed</p>
          <h2 className="mt-1 text-xl font-semibold text-white">Live executions</h2>
        </div>
        <span className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300">5s refresh</span>
      </div>

      {executions.length === 0 ? (
        <p className="rounded-2xl border border-slate-700/60 bg-slate-900/70 p-5 text-sm text-slate-400">Waiting for GenLayer activity from the indexer.</p>
      ) : (
        <div className="space-y-3">
          {executions.map((execution) => (
            <button key={execution.id} className="w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-cyan-400/40 hover:bg-slate-900" onClick={() => onSelect(execution.id)}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{shortAddress(execution.contractAddress)}</p>
                  <p className="text-xs text-slate-400">{execution.status} · {formatTime(execution.startedAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-cyan-100">{formatPercent(execution.agreementRatio)}</p>
                  <p className="text-xs text-slate-500">agree/dissent/unknown {execution.agreedValidators}/{execution.dissentedValidators}/{execution.unknownValidators}</p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${Math.round(execution.agreementRatio * 100)}%` }} />
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
```

- [ ] **Step 3: Create hot contracts panel**

Create `src/components/dashboard/hot-contracts-panel.tsx`:

```tsx
import type { ContractConflictScore } from '@core/types';
import { formatPercent, shortAddress } from '@/lib/format';

export function HotContractsPanel({ hotContracts }: { hotContracts: ContractConflictScore[] }) {
  return (
    <section className="rounded-[1.5rem] border border-slate-700/60 bg-slate-950/70 p-5 shadow-xl shadow-slate-950/30">
      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-200/80">Conflict radar</p>
        <h2 className="mt-1 text-xl font-semibold text-white">Hot contracts</h2>
      </div>

      {hotContracts.length === 0 ? (
        <p className="rounded-2xl border border-slate-700/60 bg-slate-900/70 p-5 text-sm text-slate-400">No conflict-heavy contracts in the current 24h window.</p>
      ) : (
        <div className="space-y-3">
          {hotContracts.map((contract) => (
            <div key={contract.contractAddress} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{shortAddress(contract.contractAddress)}</p>
                  <p className="text-xs text-slate-400">{contract.executionCount} executions · {formatPercent(contract.avgDissentRatio)} avg dissent · {contract.challengeCount} challenges</p>
                </div>
                <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1 text-sm font-semibold text-amber-100">{contract.score}</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-400" style={{ width: `${Math.min(Math.round(contract.score), 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
```

- [ ] **Step 4: Run build**

Run: `npm run build`

Expected: build passes or only fails because `dashboard.tsx` has not yet been wired to these new components.

- [ ] **Step 5: Commit if git is available**

```bash
git add src/components/dashboard/metric-card.tsx src/components/dashboard/execution-list.tsx src/components/dashboard/hot-contracts-panel.tsx
git commit -m "feat: add dashboard presentation panels"
```

If the directory is not a git repository, skip the commit step.

---

### Task 3: Wire AI Map Layout Into Dashboard

**Files:**
- Modify: `src/components/dashboard/dashboard.tsx`

- [ ] **Step 1: Replace dashboard layout**

Replace the full contents of `src/components/dashboard/dashboard.tsx` with:

```tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ContractConflictScore, DashboardOverview, Execution } from '@core/types';
import { fetchExecutionDetail, fetchExecutions, fetchOverview, type ExecutionDetailResponse } from '@/lib/api-client';
import { formatPercent, formatTime } from '@/lib/format';
import { ConsensusMap } from './consensus-map';
import { ExecutionDetailDrawer } from './execution-detail-drawer';
import { ExecutionList } from './execution-list';
import { HealthBadge } from './health-badge';
import { HotContractsPanel } from './hot-contracts-panel';
import { MetricCard } from './metric-card';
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

  const mapExecution = detail?.execution ?? executions[0] ?? null;
  const mapVotes = detail?.votes ?? [];
  const healthAccent = useMemo(() => {
    if (overview?.health.status === 'green') return 'emerald';
    if (overview?.health.status === 'amber') return 'amber';
    if (overview?.health.status === 'red') return 'rose';
    return 'slate';
  }, [overview?.health.status]);

  return (
    <main className="min-h-screen overflow-hidden px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-cyan-200/80">Real-time AI consensus visibility</p>
            <h1 className="mt-2 text-4xl font-black tracking-tight text-white sm:text-5xl">GenLayer Consensus Watch</h1>
            <p className="mt-3 max-w-2xl text-sm text-slate-400">Observe validator agreement, dissent, and contract-level conflict signals across indexed GenLayer executions.</p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <WalletConnectButton />
            <div className="rounded-full border border-slate-700 bg-slate-950/70 px-4 py-2 text-xs text-slate-400">
              RPC <span className="text-slate-100">{overview?.rpcStatus ?? 'unknown'}</span> · Last indexed <span className="text-slate-100">{formatTime(overview?.lastIndexedAt)}</span>
            </div>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <ConsensusMap execution={mapExecution} votes={mapVotes} />

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <MetricCard label="Network health" value={overview ? <HealthBadge health={overview.health} /> : 'Loading…'} detail={overview?.health.reason} accent={healthAccent} />
            <MetricCard label="Avg agreement" value={overview ? formatPercent(overview.avgAgreement24h) : '—'} detail="24h indexed executions" accent="cyan" />
            <MetricCard label="Executions 24h" value={overview?.executions24h ?? '—'} detail="Rolling history window" accent="slate" />
            <MetricCard label="Active validators" value={overview?.activeValidators ?? '—'} detail="Seen in validator vote records" accent="emerald" />
            <MetricCard label="Hot contracts" value={overview?.hotContracts ?? '—'} detail="Conflict score above threshold" accent="amber" />
          </section>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_0.85fr]">
          <ExecutionList executions={executions} onSelect={(id) => void openDetail(id)} />
          <HotContractsPanel hotContracts={hotContracts} />
        </div>
      </div>

      <ExecutionDetailDrawer detail={detail} onClose={() => setDetail(null)} />
    </main>
  );
}
```

- [ ] **Step 2: Run build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 3: Commit if git is available**

```bash
git add src/components/dashboard/dashboard.tsx
git commit -m "feat: wire AI consensus map dashboard layout"
```

If the directory is not a git repository, skip the commit step.

---

### Task 4: Restyle Global Background, Wallet Button, and Detail Drawer

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/components/dashboard/wallet-connect-button.tsx`
- Modify: `src/components/dashboard/execution-detail-drawer.tsx`

- [ ] **Step 1: Replace global styles**

Replace `src/app/globals.css` with:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  color-scheme: dark;
}

body {
  margin: 0;
  min-height: 100vh;
  background:
    radial-gradient(circle at 20% 10%, rgba(14, 165, 233, 0.22), transparent 30%),
    radial-gradient(circle at 80% 0%, rgba(168, 85, 247, 0.18), transparent 28%),
    linear-gradient(135deg, #020617 0%, #07111f 45%, #020617 100%);
  color: #e5edf7;
}

* {
  box-sizing: border-box;
}
```

- [ ] **Step 2: Replace wallet button styling**

Replace `src/components/dashboard/wallet-connect-button.tsx` with:

```tsx
'use client';

import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { shortAddress } from '@/lib/format';

const buttonClassName = 'rounded-full border border-cyan-300/40 bg-cyan-300/10 px-5 py-2.5 text-sm font-semibold text-cyan-50 shadow-lg shadow-cyan-950/30 transition hover:border-cyan-200/70 hover:bg-cyan-300/20 disabled:cursor-not-allowed disabled:opacity-50';

export function WalletConnectButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();

  if (isConnected && address) {
    return (
      <button className={buttonClassName} onClick={() => disconnect()}>
        {shortAddress(address)} · Disconnect
      </button>
    );
  }

  return (
    <button className={buttonClassName} disabled={isPending || connectors.length === 0} onClick={() => connect({ connector: connectors[0] })}>
      {isPending ? 'Connecting…' : 'Connect wallet'}
    </button>
  );
}
```

- [ ] **Step 3: Replace detail drawer styling**

Replace `src/components/dashboard/execution-detail-drawer.tsx` with:

```tsx
'use client';

import type { ExecutionDetailResponse } from '@/lib/api-client';
import { formatPercent, formatTime, shortAddress } from '@/lib/format';

export function ExecutionDetailDrawer({ detail, onClose }: { detail: ExecutionDetailResponse | null; onClose: () => void }) {
  if (!detail) return null;
  return (
    <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-xl overflow-y-auto border-l border-cyan-300/20 bg-slate-950/95 p-6 shadow-2xl shadow-cyan-950/40 backdrop-blur-xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-200/70">Execution analysis</p>
          <h2 className="mt-1 text-2xl font-bold text-white">Consensus detail</h2>
        </div>
        <button className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-cyan-300/50" onClick={onClose}>Close</button>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
        <p><span className="text-slate-500">Contract:</span> {detail.execution.contractAddress}</p>
        <p className="mt-2"><span className="text-slate-500">Status:</span> {detail.execution.status}</p>
        <p className="mt-2"><span className="text-slate-500">Started:</span> {formatTime(detail.execution.startedAt)}</p>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3"><p className="text-lg font-bold text-emerald-100">{detail.execution.agreedValidators}</p><p className="text-xs text-emerald-200/70">Agree</p></div>
          <div className="rounded-xl border border-rose-300/20 bg-rose-300/10 p-3"><p className="text-lg font-bold text-rose-100">{detail.execution.dissentedValidators}</p><p className="text-xs text-rose-200/70">Dissent</p></div>
          <div className="rounded-xl border border-slate-500/20 bg-slate-500/10 p-3"><p className="text-lg font-bold text-slate-100">{detail.execution.unknownValidators}</p><p className="text-xs text-slate-400">Unknown</p></div>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${Math.round(detail.execution.agreementRatio * 100)}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-400">Agreement {formatPercent(detail.execution.agreementRatio)}</p>
      </div>

      <h3 className="mt-8 mb-3 font-semibold text-white">Validator timeline</h3>
      {detail.votes.length === 0 ? (
        <p className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-400">Validator-level vote detail unavailable for this execution.</p>
      ) : (
        <div className="space-y-3">
          {detail.votes.map((vote) => (
            <div key={vote.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm">
              <div className="flex justify-between gap-3"><span className="font-semibold text-white">{shortAddress(vote.validatorAddress)}</span><span className={vote.vote === 'dissent' ? 'text-rose-200' : vote.vote === 'agree' ? 'text-emerald-200' : 'text-slate-300'}>{vote.vote}</span></div>
              <div className="mt-1 text-slate-500">{formatTime(vote.timestamp)}{vote.reason ? ` · ${vote.reason}` : ''}</div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
```

- [ ] **Step 4: Run build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 5: Commit if git is available**

```bash
git add src/app/globals.css src/components/dashboard/wallet-connect-button.tsx src/components/dashboard/execution-detail-drawer.tsx
git commit -m "style: apply AI consensus visual theme"
```

If the directory is not a git repository, skip the commit step.

---

### Task 5: Update E2E Verification

**Files:**
- Modify: `tests/e2e/dashboard.spec.ts`

- [ ] **Step 1: Replace E2E test**

Replace `tests/e2e/dashboard.spec.ts` with:

```ts
import { test, expect } from '@playwright/test';

test('dashboard renders AI consensus map MVP elements', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'GenLayer Consensus Watch' })).toBeVisible();
  await expect(page.getByText('Real-time AI consensus visibility')).toBeVisible();
  await expect(page.getByRole('button', { name: /connect wallet/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Consensus Map' })).toBeVisible();
  await expect(page.getByText('Waiting for GenLayer activity')).toBeVisible();
  await expect(page.getByText('Network health')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Live executions' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hot contracts' })).toBeVisible();
});
```

- [ ] **Step 2: Run E2E test**

Run: `npm run test:e2e`

Expected: PASS.

- [ ] **Step 3: Commit if git is available**

```bash
git add tests/e2e/dashboard.spec.ts
git commit -m "test: verify AI consensus map dashboard"
```

If the directory is not a git repository, skip the commit step.

---

### Task 6: Final Verification

**Files:**
- No planned code changes.

- [ ] **Step 1: Run unit tests**

Run: `npm test`

Expected: PASS with existing tests.

- [ ] **Step 2: Run production build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 3: Run E2E tests**

Run: `npm run test:e2e`

Expected: PASS.

- [ ] **Step 4: Browser check**

Run: `npm run dev:web`

Open `http://127.0.0.1:3000` and verify:

- The page uses the dark AI-network gradient.
- `Consensus Map` is prominent above bottom panels.
- Empty state says `Waiting for GenLayer activity` when no data exists.
- Connect wallet button is visible and not required for dashboard access.
- Live executions and hot contracts panels remain visible.

- [ ] **Step 5: Commit if git is available**

```bash
git add .
git commit -m "chore: finalize AI consensus map UI"
```

Skip this commit if there are no changes or the directory is not a git repository.

---

## Self-Review

- Spec coverage: central consensus map, honest empty state, metric cards, live executions, hot contracts, drawer restyle, global theme, wallet visibility, existing refresh/API behavior, and E2E assertions are all covered.
- Scope check: plan only changes presentation and E2E test files; it does not change backend/indexer/schema/API behavior.
- Placeholder scan: no pending implementation placeholders are required.
- Type consistency: `ConsensusMap` uses existing `Execution` and `ValidatorVote`; `Dashboard` continues using existing `ExecutionDetailResponse`, `DashboardOverview`, and `ContractConflictScore`.
