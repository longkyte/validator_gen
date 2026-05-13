export interface IndexerConfig {
  rpcUrl: string;
  sqlitePath: string;
  pollIntervalMs: number;
  trackedTxHashes: string[];
  explorerApiUrl?: string;
  explorerPageSize?: number;
}

export function loadIndexerConfig(env: NodeJS.ProcessEnv = process.env): IndexerConfig {
  if (!env.GENLAYER_RPC_URL) throw new Error('GENLAYER_RPC_URL is required');
  return {
    rpcUrl: env.GENLAYER_RPC_URL,
    sqlitePath: env.SQLITE_PATH ?? './data/consensus-watch.sqlite',
    pollIntervalMs: 5_000,
    trackedTxHashes: parseTrackedTxHashes(env.GENLAYER_TRACKED_TX_HASHES),
    explorerApiUrl: env.GENLAYER_EXPLORER_API_URL,
    explorerPageSize: env.GENLAYER_EXPLORER_PAGE_SIZE ? Number(env.GENLAYER_EXPLORER_PAGE_SIZE) : undefined,
  };
}

function parseTrackedTxHashes(value: string | undefined): string[] {
  return value?.split(',').map((hash) => hash.trim()).filter(Boolean) ?? [];
}
