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
  if (avgDissent > 0.2 || challenged >= 1) return { status: 'amber', reason: 'Recent dissent is elevated' };
  return { status: 'green', reason: 'Recent executions show low dissent' };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
