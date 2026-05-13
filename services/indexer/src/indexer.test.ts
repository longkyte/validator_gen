import { describe, expect, it } from 'vitest';
import { createDatabase } from '@db/database';
import { getOverview } from '@db/queries';
import { runIndexerTick } from './indexer';

describe('runIndexerTick', () => {
  it('fetches, normalizes, stores, and marks RPC connected', async () => {
    const db = createDatabase(':memory:');
    await runIndexerTick({
      db,
      client: {
        async fetchRecentExecutions() {
          return [
            {
              id: 'exec-1',
              contractAddress: '0xabc',
              status: 'finalized',
              startedAt: '2026-05-12T10:00:00.000Z',
              votes: [
                { validator: '0x1', vote: 'agree', timestamp: '2026-05-12T10:00:01.000Z' },
                { validator: '0x2', vote: 'dissent', timestamp: '2026-05-12T10:00:02.000Z' },
              ],
            },
          ];
        },
      },
      now: new Date('2026-05-12T10:05:00.000Z'),
    });

    const overview = getOverview(db, new Date('2026-05-12T10:05:00.000Z'));
    expect(overview.executions24h).toBe(1);
    expect(overview.rpcStatus).toBe('connected');
  });
});
