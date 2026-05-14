import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchRegistry, trackExecutionTxHash } from '@/lib/api-client';

describe('dashboard api client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches registry state from the registry endpoint', async () => {
    const registryResponse = {
      status: 'ready',
      registry: {
        address: '0x1111111111111111111111111111111111111111',
        owner: '0x2222222222222222222222222222222222222222',
        projectName: 'Validator Gen',
        dashboardUrl: 'https://example.com',
        watchedContracts: ['0x3333333333333333333333333333333333333333'],
      },
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(registryResponse), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchRegistry()).resolves.toEqual(registryResponse);
    expect(fetchMock).toHaveBeenCalledWith('/api/registry');
  });

  it('reports non-json registry errors with the response status and body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('upstream unavailable', { status: 503, statusText: 'Service Unavailable' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchRegistry()).rejects.toThrow('Failed to load registry (503 Service Unavailable): upstream unavailable');
  });

  it('posts a transaction hash to the watch target tracking endpoint', async () => {
    const trackingResponse = { status: 'indexed', execution: { id: 'execution-1' }, votes: [] };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(trackingResponse), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(trackExecutionTxHash('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'operator-secret')).resolves.toEqual(trackingResponse);
    expect(fetchMock).toHaveBeenCalledWith('/api/watch-targets/executions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-genlayer-index-secret': 'operator-secret',
      },
      body: JSON.stringify({ txHash: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }),
    });
  });

  it('reports non-json tracking errors with the response status and body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('invalid tx hash', { status: 400, statusText: 'Bad Request' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(trackExecutionTxHash('not-a-hash', 'operator-secret')).rejects.toThrow('Failed to track execution (400 Bad Request): invalid tx hash');
  });
});
