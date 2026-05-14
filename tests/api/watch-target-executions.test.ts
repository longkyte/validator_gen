import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchRecentExecutions = vi.fn();
const close = vi.fn();

const createGenLayerRpcClient = vi.fn(() => ({ fetchRecentExecutions }));
const normalizeExecution = vi.fn();
const createDatabase = vi.fn(() => ({ close }));
const upsertExecutionWithVotes = vi.fn();

vi.mock('@genlayer-adapter/client', () => ({ createGenLayerRpcClient }));
vi.mock('@genlayer-adapter/normalize', () => ({ normalizeExecution }));
vi.mock('@db/database', () => ({ createDatabase }));
vi.mock('@db/queries', () => ({ upsertExecutionWithVotes }));

const routePath = '../../src/app/api/watch-targets/executions/route';
const validHash = `0x${'a'.repeat(64)}`;

async function importRoute() {
  vi.resetModules();
  return import(routePath) as Promise<typeof import('../../src/app/api/watch-targets/executions/route')>;
}

function request(body: unknown): Request {
  return new Request('http://localhost/api/watch-targets/executions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('watch target executions api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.GENLAYER_RPC_URL;
    delete process.env.GENLAYER_STUDIONET_RPC_URL;
    delete process.env.SQLITE_PATH;
    fetchRecentExecutions.mockResolvedValue([]);
    close.mockReturnValue(undefined);
  });

  afterEach(() => {
    delete process.env.GENLAYER_RPC_URL;
    delete process.env.GENLAYER_STUDIONET_RPC_URL;
    delete process.env.SQLITE_PATH;
  });

  it('rejects missing and invalid transaction hashes', async () => {
    const { POST } = await importRoute();

    const response = await POST(request({ txHash: 'not-a-hash' }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'A 32-byte transaction hash is required.',
    });
    expect(createGenLayerRpcClient).not.toHaveBeenCalled();
  });

  it('treats invalid JSON as a missing transaction hash', async () => {
    const { POST } = await importRoute();
    const badRequest = new Request('http://localhost/api/watch-targets/executions', {
      method: 'POST',
      body: '{',
    });

    const response = await POST(badRequest);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'A 32-byte transaction hash is required.',
    });
  });

  it('requires a non-blank GenLayer RPC URL', async () => {
    process.env.GENLAYER_RPC_URL = '   ';
    process.env.GENLAYER_STUDIONET_RPC_URL = '';
    const { POST } = await importRoute();

    const response = await POST(request({ txHash: validHash }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      status: 'setup_needed',
      message: 'GENLAYER_RPC_URL or GENLAYER_STUDIONET_RPC_URL is required.',
    });
  });

  it('returns not found when the RPC client returns no execution', async () => {
    process.env.GENLAYER_STUDIONET_RPC_URL = 'https://rpc.example';
    fetchRecentExecutions.mockResolvedValue([]);
    const { POST } = await importRoute();

    const response = await POST(request({ txHash: `  ${validHash}  ` }));

    expect(response.status).toBe(404);
    expect(createGenLayerRpcClient).toHaveBeenCalledWith({
      rpcUrl: 'https://rpc.example',
      trackedTxHashes: [validHash],
    });
    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'Transaction was not found.',
    });
  });

  it('normalizes, stores, and returns the fetched execution', async () => {
    process.env.GENLAYER_RPC_URL = ' https://rpc.primary ';
    process.env.SQLITE_PATH = ':memory:';
    const rawExecution = { hash: validHash, status: 'accepted' };
    const execution = {
      id: 'exec-1',
      contractAddress: '0xcontract',
      txHash: validHash,
      startedAt: '2026-05-14T00:00:00.000Z',
      status: 'finalized',
      totalValidators: 1,
      agreedValidators: 1,
      dissentedValidators: 0,
      unknownValidators: 0,
      agreementRatio: 1,
      dissentRatio: 0,
    };
    const votes = [
      {
        id: 'vote-1',
        executionId: 'exec-1',
        validatorAddress: '0xvalidator',
        vote: 'agree',
        timestamp: '2026-05-14T00:00:00.000Z',
      },
    ];
    fetchRecentExecutions.mockResolvedValue([rawExecution]);
    normalizeExecution.mockReturnValue({ execution, votes });
    const { POST } = await importRoute();

    const response = await POST(request({ txHash: validHash }));

    expect(response.status).toBe(200);
    expect(createGenLayerRpcClient).toHaveBeenCalledWith({
      rpcUrl: 'https://rpc.primary',
      trackedTxHashes: [validHash],
    });
    expect(normalizeExecution).toHaveBeenCalledWith(rawExecution);
    expect(createDatabase).toHaveBeenCalledWith(':memory:');
    expect(upsertExecutionWithVotes).toHaveBeenCalledWith(expect.any(Object), execution, votes);
    expect(close).toHaveBeenCalledTimes(1);
    await expect(response.json()).resolves.toEqual({ status: 'indexed', execution, votes });
  });

  it('returns operational errors as bad gateway responses', async () => {
    process.env.GENLAYER_RPC_URL = 'https://rpc.example';
    fetchRecentExecutions.mockRejectedValue(new Error('RPC unavailable'));
    const { POST } = await importRoute();

    const response = await POST(request({ txHash: validHash }));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'RPC unavailable',
    });
  });
});
