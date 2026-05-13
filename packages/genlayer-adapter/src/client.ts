import { createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';

type GenLayerSdkClient = {
  getTransaction(args: { hash: `0x${string}` }): Promise<unknown>;
  request(args: unknown): Promise<unknown>;
};

type Fetcher = (url: string) => Promise<{ ok: boolean; status?: number; statusText?: string; json(): Promise<unknown> }>;

interface ExplorerTransactionListResponse {
  transactions?: unknown[];
}

export interface GenLayerClientConfig {
  rpcUrl: string;
  trackedTxHashes?: string[];
  explorerApiUrl?: string;
  explorerPageSize?: number;
  sdkClient?: GenLayerSdkClient;
  fetcher?: Fetcher;
}

export interface GenLayerRpcClient {
  fetchRecentExecutions(): Promise<unknown[]>;
}

export function createGenLayerRpcClient(config: GenLayerClientConfig): GenLayerRpcClient {
  const sdkClient = config.sdkClient ?? createClient({ chain: studionet, endpoint: config.rpcUrl });

  return {
    async fetchRecentExecutions(): Promise<unknown[]> {
      if (config.explorerApiUrl) {
        return fetchExplorerTransactions(config);
      }

      if (config.trackedTxHashes?.length) {
        return Promise.all(config.trackedTxHashes.map((hash) => fetchTransactionByHash(sdkClient, hash)));
      }

      const body = await sdkClient.request({ method: 'gen_getRecentExecutions', params: [] });
      return Array.isArray(body) ? body : [];
    },
  };
}

async function fetchExplorerTransactions(config: GenLayerClientConfig): Promise<unknown[]> {
  const fetcher = config.fetcher ?? fetch;
  const pageSize = config.explorerPageSize ?? 25;
  const url = `${config.explorerApiUrl!.replace(/\/$/, '')}/transactions?page=1&page_size=${pageSize}&statuses=accepted&statuses=finalized`;
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`GenLayer explorer request failed: ${response.status ?? ''} ${response.statusText ?? ''}`.trim());

  const body = await response.json() as ExplorerTransactionListResponse;
  return Array.isArray(body.transactions) ? body.transactions : [];
}

async function fetchTransactionByHash(client: GenLayerSdkClient, hash: string): Promise<unknown> {
  const transaction = await client.getTransaction({ hash: hash as `0x${string}` });
  if (!transaction) throw new Error(`GenLayer transaction not found: ${hash}`);
  return transaction;
}
