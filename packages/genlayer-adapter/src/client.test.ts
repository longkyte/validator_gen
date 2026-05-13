import { describe, expect, it, vi } from 'vitest';
import { createGenLayerRpcClient } from './client';

describe('createGenLayerRpcClient', () => {
  it('fetches tracked Studionet transactions through genlayer-js', async () => {
    const sdkClient = {
      getTransaction: vi.fn().mockResolvedValue({ hash: '0xtx' }),
      request: vi.fn(),
    };

    const client = createGenLayerRpcClient({ rpcUrl: 'https://studio.genlayer.com/api', trackedTxHashes: ['0xtx'], sdkClient });

    await expect(client.fetchRecentExecutions()).resolves.toEqual([{ hash: '0xtx' }]);
    expect(sdkClient.getTransaction).toHaveBeenCalledWith({ hash: '0xtx' });
  });

  it('throws when a tracked Studionet transaction is missing', async () => {
    const sdkClient = {
      getTransaction: vi.fn().mockResolvedValue(null),
      request: vi.fn(),
    };

    const client = createGenLayerRpcClient({ rpcUrl: 'https://studio.genlayer.com/api', trackedTxHashes: ['0xmissing'], sdkClient });

    await expect(client.fetchRecentExecutions()).rejects.toThrow('GenLayer transaction not found: 0xmissing');
  });

  it('fetches recent Bradbury explorer transactions', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        total: 1,
        page: 1,
        page_size: 1,
        transactions: [{ hash: '0xbradbury' }],
      }),
    });

    const client = createGenLayerRpcClient({
      rpcUrl: 'https://rpc-bradbury.genlayer.com',
      explorerApiUrl: 'https://explorer-bradbury.genlayer.com/api/v1',
      fetcher,
    });

    await expect(client.fetchRecentExecutions()).resolves.toEqual([{ hash: '0xbradbury' }]);
    expect(fetcher).toHaveBeenCalledWith('https://explorer-bradbury.genlayer.com/api/v1/transactions?page=1&page_size=25&statuses=accepted&statuses=finalized');
  });
});
