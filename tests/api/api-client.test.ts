import { afterEach, describe, expect, it, vi } from 'vitest';

import { deployRegistryFromServer, fetchRegistry, trackExecutionTxHash } from '@/lib/api-client';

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

  it('sends the deploy secret in the required header', async () => {
    const deploymentResponse = {
      status: 'deployed',
      deployment: { address: '0x4444444444444444444444444444444444444444', stdout: 'deployed', stderr: '' },
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(deploymentResponse), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deployRegistryFromServer('server-secret')).resolves.toEqual(deploymentResponse);
    expect(fetchMock).toHaveBeenCalledWith('/api/registry/deploy', {
      method: 'POST',
      headers: { 'x-genlayer-deploy-secret': 'server-secret' },
    });
  });

  it('posts a transaction hash to the watch target tracking endpoint', async () => {
    const trackingResponse = { status: 'indexed', execution: { id: 'execution-1' }, votes: [] };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(trackingResponse), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(trackExecutionTxHash('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')).resolves.toEqual(trackingResponse);
    expect(fetchMock).toHaveBeenCalledWith('/api/watch-targets/executions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ txHash: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }),
    });
  });
});
