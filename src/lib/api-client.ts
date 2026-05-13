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
