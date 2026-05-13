import { describe, expect, it } from 'vitest';
import { loadIndexerConfig } from './config';

describe('loadIndexerConfig', () => {
  it('loads Bradbury explorer ingestion settings', () => {
    const config = loadIndexerConfig({
      NODE_ENV: 'test',
      GENLAYER_RPC_URL: 'https://rpc-bradbury.genlayer.com',
      GENLAYER_EXPLORER_API_URL: 'https://explorer-bradbury.genlayer.com/api/v1',
      GENLAYER_EXPLORER_PAGE_SIZE: '10',
    });

    expect(config.explorerApiUrl).toBe('https://explorer-bradbury.genlayer.com/api/v1');
    expect(config.explorerPageSize).toBe(10);
  });
});

