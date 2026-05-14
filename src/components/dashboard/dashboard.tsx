'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ContractConflictScore, DashboardOverview, Execution } from '@core/types';
import { fetchExecutionDetail, fetchExecutions, fetchOverview, type ExecutionDetailResponse } from '@/lib/api-client';
import { formatPercent, formatTime } from '@/lib/format';
import { ConsensusMap } from './consensus-map';
import { ContractControlCenter } from './contract-control-center';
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
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const dashboardLoadingRef = useRef(false);
  const detailRequestIdRef = useRef(0);

  const refreshDashboard = useCallback(async () => {
    if (dashboardLoadingRef.current) return;
    dashboardLoadingRef.current = true;
    setDashboardError(null);
    try {
      const [overviewData, executionData] = await Promise.all([fetchOverview(), fetchExecutions()]);
      setOverview(overviewData);
      setExecutions(executionData.executions);
      setHotContracts(executionData.hotContracts);
    } catch (error) {
      setDashboardError(error instanceof Error ? error.message : 'Failed to load dashboard data.');
    } finally {
      dashboardLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (dashboardLoadingRef.current) return;
      dashboardLoadingRef.current = true;
      setDashboardError(null);
      try {
        const [overviewData, executionData] = await Promise.all([fetchOverview(), fetchExecutions()]);
        if (!active) return;
        setOverview(overviewData);
        setExecutions(executionData.executions);
        setHotContracts(executionData.hotContracts);
      } catch (error) {
        if (!active) return;
        setDashboardError(error instanceof Error ? error.message : 'Failed to load dashboard data.');
      } finally {
        dashboardLoadingRef.current = false;
      }
    }
    void load();
    const interval = setInterval(load, 5_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    return () => {
      detailRequestIdRef.current += 1;
    };
  }, []);

  async function openDetail(id: string) {
    const requestId = detailRequestIdRef.current + 1;
    detailRequestIdRef.current = requestId;
    setDetailError(null);
    try {
      const detailResponse = await fetchExecutionDetail(id);
      if (detailRequestIdRef.current !== requestId || detailResponse.execution.id !== id) return;
      setDetail(detailResponse);
    } catch (error) {
      if (detailRequestIdRef.current !== requestId) return;
      setDetailError(error instanceof Error ? error.message : 'Failed to load execution detail.');
    }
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

        {(dashboardError || detailError) && (
          <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100" role="alert" aria-live="polite">
            {dashboardError ?? detailError}
          </div>
        )}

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

        <ContractControlCenter onIndexedExecution={() => void refreshDashboard()} />

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_0.85fr]">
          <ExecutionList executions={executions} onSelect={(id) => void openDetail(id)} />
          <HotContractsPanel hotContracts={hotContracts} />
        </div>
      </div>

      <ExecutionDetailDrawer detail={detail} onClose={() => setDetail(null)} />
    </main>
  );
}
