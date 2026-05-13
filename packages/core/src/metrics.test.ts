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
