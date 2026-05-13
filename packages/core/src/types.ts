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
