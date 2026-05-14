import type { ContractConflictScore, DashboardOverview, Execution, ValidatorVote } from '@core/types';

export interface ExecutionsResponse {
  executions: Execution[];
  hotContracts: ContractConflictScore[];
}

export interface ExecutionDetailResponse {
  execution: Execution;
  votes: ValidatorVote[];
}

export interface RegistryState {
  address: string;
  owner: string;
  projectName: string;
  dashboardUrl: string;
  watchedContracts: string[];
}

export interface RegistrySetupIssue {
  code: string;
  message: string;
}

export type RegistryResponse =
  | { status: 'setup_needed'; issues: RegistrySetupIssue[] }
  | { status: 'ready'; registry: RegistryState }
  | { status: 'error'; message: string };

export interface RegistryDeployment {
  address?: string;
  stdout: string;
  stderr: string;
}

export type DeployRegistryResponse =
  | { status: 'deployed'; deployment: RegistryDeployment }
  | { status: 'setup_needed'; issues: RegistrySetupIssue[] }
  | { status: 'unauthorized'; message: string }
  | { status: 'error'; message: string };

export type TrackExecutionResponse =
  | { status: 'indexed'; execution: Execution; votes: ValidatorVote[] }
  | { status: 'setup_needed'; message: string }
  | { status: 'error'; message: string };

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

export async function fetchRegistry(): Promise<RegistryResponse> {
  const response = await fetch('/api/registry');
  if (!response.ok) throw new Error('Failed to load registry');
  return response.json();
}

export async function deployRegistryFromServer(secret: string): Promise<DeployRegistryResponse> {
  const response = await fetch('/api/registry/deploy', {
    method: 'POST',
    headers: { 'x-genlayer-deploy-secret': secret },
  });
  const data = await response.json() as DeployRegistryResponse;
  if (!response.ok && data.status === 'error') throw new Error(data.message);
  return data;
}

export async function trackExecutionTxHash(txHash: string): Promise<TrackExecutionResponse> {
  const response = await fetch('/api/watch-targets/executions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ txHash }),
  });
  const data = await response.json() as TrackExecutionResponse;
  if (!response.ok && data.status === 'error') throw new Error(data.message);
  return data;
}
