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

export type TrackExecutionResponse =
  | { status: 'indexed'; execution: Execution; votes: ValidatorVote[] }
  | { status: 'setup_needed'; message: string }
  | { status: 'error'; message: string };

async function parseJsonResponse<T>(response: Response, failureMessage: string): Promise<T> {
  const body = await response.text();
  let data: unknown;

  if (body.trim().length > 0) {
    try {
      data = JSON.parse(body);
    } catch {
      const statusText = response.statusText ? ` ${response.statusText}` : '';
      throw new Error(`${failureMessage} (${response.status}${statusText}): ${body}`);
    }
  }

  if (!response.ok) {
    const message = typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
      ? data.message
      : body;
    const statusText = response.statusText ? ` ${response.statusText}` : '';
    throw new Error(message ? `${failureMessage} (${response.status}${statusText}): ${message}` : `${failureMessage} (${response.status}${statusText})`);
  }

  return data as T;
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

export async function fetchRegistry(): Promise<RegistryResponse> {
  const response = await fetch('/api/registry');
  return parseJsonResponse<RegistryResponse>(response, 'Failed to load registry');
}

export async function trackExecutionTxHash(txHash: string, operatorSecret: string): Promise<TrackExecutionResponse> {
  const response = await fetch('/api/watch-targets/executions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-genlayer-index-secret': operatorSecret,
    },
    body: JSON.stringify({ txHash }),
  });
  return parseJsonResponse<TrackExecutionResponse>(response, 'Failed to track execution');
}
