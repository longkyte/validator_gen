import { describe, expect, it } from 'vitest';
import { createDatabase } from '@db/database';
import { upsertExecutionWithVotes } from '@db/queries';
import { buildOverviewResponse } from '../../src/app/api/overview/route';

describe('overview api', () => {
  it('returns dashboard overview from database', () => {
    const db = createDatabase(':memory:');
    upsertExecutionWithVotes(
      db,
      {
        id: 'exec-1',
        contractAddress: '0xabc',
        startedAt: '2026-05-12T10:00:00.000Z',
        status: 'finalized',
        totalValidators: 1,
        agreedValidators: 1,
        dissentedValidators: 0,
        unknownValidators: 0,
        agreementRatio: 1,
        dissentRatio: 0,
      },
      [{ id: 'vote-1', executionId: 'exec-1', validatorAddress: '0x1', vote: 'agree', timestamp: '2026-05-12T10:00:01.000Z' }],
    );

    const response = buildOverviewResponse(db, new Date('2026-05-12T10:05:00.000Z'));
    expect(response.executions24h).toBe(1);
    expect(response.health.status).toBe('green');
  });
});
