import { createDatabase } from '@db/database';
import { createGenLayerRpcClient } from '@genlayer-adapter/client';
import { loadIndexerConfig } from './config';
import { startIndexerLoop } from './indexer';

const config = loadIndexerConfig();
const db = createDatabase(config.sqlitePath);
const client = createGenLayerRpcClient({
  rpcUrl: config.rpcUrl,
  trackedTxHashes: config.trackedTxHashes,
  explorerApiUrl: config.explorerApiUrl,
  explorerPageSize: config.explorerPageSize,
});

startIndexerLoop({ db, client, pollIntervalMs: config.pollIntervalMs });
console.log(`GenLayer indexer polling every ${config.pollIntervalMs}ms`);
