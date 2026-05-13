import type { GenLayerRpcClient } from '@genlayer-adapter/client';
import { normalizeExecution } from '@genlayer-adapter/normalize';
import type { SqliteDatabase } from '@db/database';
import { markRpcStatus, pruneOlderThan, upsertExecutionWithVotes } from '@db/queries';

export interface IndexerTickInput {
  db: SqliteDatabase;
  client: GenLayerRpcClient;
  now: Date;
}

export async function runIndexerTick(input: IndexerTickInput): Promise<void> {
  try {
    const rawExecutions = await input.client.fetchRecentExecutions();
    for (const rawExecution of rawExecutions) {
      const normalized = normalizeExecution(rawExecution as Parameters<typeof normalizeExecution>[0]);
      upsertExecutionWithVotes(input.db, normalized.execution, normalized.votes);
    }
    pruneOlderThan(input.db, new Date(input.now.getTime() - 24 * 60 * 60 * 1000));
    markRpcStatus(input.db, 'connected');
  } catch (error) {
    markRpcStatus(input.db, 'disconnected');
    console.error(error);
  }
}

export function startIndexerLoop(input: Omit<IndexerTickInput, 'now'> & { pollIntervalMs: number }): NodeJS.Timeout {
  void runIndexerTick({ ...input, now: new Date() });
  return setInterval(() => {
    void runIndexerTick({ ...input, now: new Date() });
  }, input.pollIntervalMs);
}
