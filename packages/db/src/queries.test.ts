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
