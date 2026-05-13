import { calculateConflictScore, calculateNetworkHealth } from '@core/metrics';
import type { ContractConflictScore, DashboardOverview, Execution, ValidatorVote } from '@core/types';
import { normalizeExecution } from '@genlayer-adapter/normalize';

const DEFAULT_EXPLORER_API_URL = 'https://explorer-bradbury.genlayer.com/api/v1';
const DEFAULT_PAGE_SIZE = 25;

type ExplorerFetch = (url: string, init?: { next?: { revalidate: number } }) => Promise<{ ok: boolean; status?: number; statusText?: string; json(): Promise<unknown> }>;

interface BradburyExplorerInput {
  fetcher?: ExplorerFetch;
  now?: Date;
}

interface ExplorerListResponse {
  transactions?: unknown[];
}

export async function getBradburyExplorerOverview(input: BradburyExplorerInput = {}): Promise<DashboardOverview> {
  const now = input.now ?? new Date();
  const { executions, votes, hotContracts } = await loadBradburyData(input.fetcher, now);
  const recentExecutions = executions.filter((execution) => now.getTime() - new Date(execution.startedAt).getTime() <= 24 * 60 * 60 * 1000);
  const activeValidators = new Set(votes.map((vote) => vote.validatorAddress)).size;
  const avgAgreement24h = recentExecutions.length === 0 ? 0 : round(recentExecutions.reduce((sum, execution) => sum + execution.agreementRatio, 0) / recentExecutions.length);

  return {
    health: calculateNetworkHealth(recentExecutions, now),
    avgAgreement24h,
    executions24h: recentExecutions.length,
    activeValidators,
    hotContracts: hotContracts.filter((contract) => contract.score > 20).length,
    lastIndexedAt: now.toISOString(),
    rpcStatus: 'connected',
  };
}

export async function getBradburyExplorerExecutions(input: BradburyExplorerInput = {}): Promise<{ executions: Execution[]; hotContracts: ContractConflictScore[] }> {
  const now = input.now ?? new Date();
  const { executions, hotContracts } = await loadBradburyData(input.fetcher, now);
  return { executions, hotContracts };
}

export async function getBradburyExplorerDetail(id: string, input: BradburyExplorerInput = {}): Promise<{ execution: Execution; votes: ValidatorVote[] } | null> {
  const { details } = await loadBradburyData(input.fetcher, input.now ?? new Date());
  return details.get(id) ?? null;
}

async function loadBradburyData(fetcher: ExplorerFetch = fetch, now: Date): Promise<{ executions: Execution[]; votes: ValidatorVote[]; hotContracts: ContractConflictScore[]; details: Map<string, { execution: Execution; votes: ValidatorVote[] }> }> {
  const response = await fetcher(buildTransactionsUrl(), { next: { revalidate: 5 } });
  if (!response.ok) throw new Error(`Bradbury explorer request failed: ${response.status ?? ''} ${response.statusText ?? ''}`.trim());

  const body = await response.json() as ExplorerListResponse;
  const normalized = (body.transactions ?? []).map((transaction) => normalizeExecution(transaction as Parameters<typeof normalizeExecution>[0]));
  const executions = normalized.map((item) => item.execution).sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  const votes = normalized.flatMap((item) => item.votes);
  const details = new Map(normalized.map((item) => [item.execution.id, item]));

  return { executions, votes, hotContracts: calculateHotContracts(executions, now), details };
}

function buildTransactionsUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_GENLAYER_EXPLORER_API_URL ?? process.env.GENLAYER_EXPLORER_API_URL ?? DEFAULT_EXPLORER_API_URL;
  const pageSize = process.env.NEXT_PUBLIC_GENLAYER_EXPLORER_PAGE_SIZE ?? process.env.GENLAYER_EXPLORER_PAGE_SIZE ?? String(DEFAULT_PAGE_SIZE);
  return `${baseUrl.replace(/\/$/, '')}/transactions?page=1&page_size=${pageSize}&statuses=accepted&statuses=finalized`;
}

function calculateHotContracts(executions: Execution[], now: Date): ContractConflictScore[] {
  const windowStart = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const windowEnd = now.toISOString();
  const grouped = new Map<string, Execution[]>();

  for (const execution of executions) {
    if (new Date(execution.startedAt).getTime() < new Date(windowStart).getTime()) continue;
    grouped.set(execution.contractAddress, [...(grouped.get(execution.contractAddress) ?? []), execution]);
  }

  return Array.from(grouped.entries()).map(([contractAddress, contractExecutions]) => {
    const dissentCount = contractExecutions.reduce((sum, execution) => sum + execution.dissentedValidators, 0);
    const challengeCount = contractExecutions.filter((execution) => execution.status === 'challenged').length;
    const avgDissentRatio = round(contractExecutions.reduce((sum, execution) => sum + execution.dissentRatio, 0) / contractExecutions.length);

    return {
      contractAddress,
      windowStart,
      windowEnd,
      executionCount: contractExecutions.length,
      dissentCount,
      challengeCount,
      avgDissentRatio,
      score: calculateConflictScore({
        executionCount: contractExecutions.length,
        dissentCount,
        challengeCount,
        avgDissentRatio,
      }),
    };
  }).sort((a, b) => b.score - a.score);
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
