import { readFileSync } from 'node:fs';
import path, { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const execFileMock = vi.fn();

vi.mock('@/lib/genlayer-deploy', async () => {
  const actual = await vi.importActual<typeof import('@/lib/genlayer-deploy')>('@/lib/genlayer-deploy');
  return actual;
});

vi.mock('node:child_process', () => ({
  execFile: execFileMock,
}));

vi.mock('node:util', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:util')>();
  return {
    ...actual,
    promisify: () => execFileMock,
  };
});

describe('genlayer registry module boundaries', () => {
  it('keeps deploy-only Node helpers out of the registry read helper', async () => {
    const source = readFileSync(join(process.cwd(), 'src', 'lib', 'genlayer-registry.ts'), 'utf8');

    expect(source).not.toContain('node:child_process');
    expect(source).not.toContain('node:path');
    expect(source).not.toContain('process.cwd()');
    expect(source).not.toContain('deployRegistry');
  });

  it('imports deployRegistry only from the deploy helper in the deploy route', async () => {
    const routeSource = readFileSync(join(process.cwd(), 'src', 'app', 'api', 'registry', 'deploy', 'route.ts'), 'utf8');

    expect(routeSource).toContain("import { deployRegistry } from '@/lib/genlayer-deploy';");
  });
});

describe('readRegistryState', () => {
  it('rejects invalid registry addresses before making RPC requests', async () => {
    const { readRegistryState } = await import('@/lib/genlayer-registry');
    const client = { request: vi.fn() };

    await expect(readRegistryState('https://rpc.example', 'not-an-address', client)).rejects.toThrow('valid 0x-prefixed 20-byte hex address');
    expect(client.request).not.toHaveBeenCalled();
  });

  it('reads all registry fields with gen_call requests', async () => {
    const { readRegistryState } = await import('@/lib/genlayer-registry');
    const registryAddress = '0x1111111111111111111111111111111111111111';
    const responses = ['0x2222222222222222222222222222222222222222', 'Validator Gen', 'https://dashboard.example', ['0x3333333333333333333333333333333333333333']];
    const client = {
      request: vi.fn().mockImplementation(() => Promise.resolve(responses.shift())),
    };

    await expect(readRegistryState('https://rpc.example', registryAddress, client)).resolves.toEqual({
      address: registryAddress,
      owner: '0x2222222222222222222222222222222222222222',
      projectName: 'Validator Gen',
      dashboardUrl: 'https://dashboard.example',
      watchedContracts: ['0x3333333333333333333333333333333333333333'],
    });

    expect(client.request).toHaveBeenCalledTimes(4);
    expect(client.request).toHaveBeenNthCalledWith(1, { method: 'gen_call', params: [{ to: registryAddress, method: 'get_owner', args: [] }] });
    expect(client.request).toHaveBeenNthCalledWith(2, { method: 'gen_call', params: [{ to: registryAddress, method: 'get_project_name', args: [] }] });
    expect(client.request).toHaveBeenNthCalledWith(3, { method: 'gen_call', params: [{ to: registryAddress, method: 'get_dashboard_url', args: [] }] });
    expect(client.request).toHaveBeenNthCalledWith(4, { method: 'gen_call', params: [{ to: registryAddress, method: 'get_watched_contracts', args: [] }] });
  });
});

describe('deployRegistry', () => {
  beforeEach(() => {
    execFileMock.mockReset();
  });

  it('rejects invalid RPC URLs before running the CLI', async () => {
    const { deployRegistry } = await import('@/lib/genlayer-deploy');

    await expect(deployRegistry({
      rpcUrl: 'file:///tmp/socket',
      dashboardUrl: 'https://dashboard.example',
      projectName: 'Validator Gen',
      contractPath: 'consensus_watch_registry.py',
    })).rejects.toThrow('Registry deploy RPC URL must use http: or https:.');

    expect(execFileMock).not.toHaveBeenCalled();
  });

  it('rejects contract paths outside the contracts directory before running the CLI', async () => {
    const { deployRegistry } = await import('@/lib/genlayer-deploy');

    await expect(deployRegistry({
      rpcUrl: 'https://rpc.example',
      dashboardUrl: 'https://dashboard.example',
      projectName: 'Validator Gen',
      contractPath: '../scripts/deploy-studionet.ps1',
    })).rejects.toThrow('Registry deploy contract path must resolve under the contracts directory.');

    expect(execFileMock).not.toHaveBeenCalled();
  });

  it('runs the GenLayer CLI deploy command and extracts the deployed address', async () => {
    execFileMock.mockResolvedValue({ stdout: 'deployed at 0x4444444444444444444444444444444444444444', stderr: 'warning' });
    const { deployRegistry } = await import('@/lib/genlayer-deploy');

    await expect(deployRegistry({
      rpcUrl: 'https://rpc.example',
      dashboardUrl: 'https://dashboard.example',
      projectName: 'Validator Gen',
      contractPath: 'consensus_watch_registry.py',
    })).resolves.toEqual({
      address: '0x4444444444444444444444444444444444444444',
      stdout: 'deployed at 0x4444444444444444444444444444444444444444',
      stderr: 'warning',
    });

    expect(execFileMock).toHaveBeenCalledWith('genlayer', [
      'deploy',
      '--contract',
      path.join(process.cwd(), 'contracts', 'consensus_watch_registry.py'),
      '--rpc',
      'https://rpc.example/',
      '--args',
      'Validator Gen',
      'https://dashboard.example',
    ], { timeout: 120_000, windowsHide: true });
  });
});

describe('registry deploy route', () => {
  const originalSecret = process.env.GENLAYER_DEPLOY_SECRET;
  const originalRpcUrl = process.env.GENLAYER_STUDIONET_RPC_URL;
  const originalLegacyRpcUrl = process.env.GENLAYER_RPC_URL;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    vi.resetModules();
    execFileMock.mockReset();
    delete process.env.GENLAYER_DEPLOY_SECRET;
    delete process.env.GENLAYER_STUDIONET_RPC_URL;
    delete process.env.GENLAYER_RPC_URL;
  });

  afterEach(() => {
    vi.stubEnv('GENLAYER_DEPLOY_SECRET', originalSecret);
    vi.stubEnv('GENLAYER_STUDIONET_RPC_URL', originalRpcUrl);
    vi.stubEnv('GENLAYER_RPC_URL', originalLegacyRpcUrl);
    vi.stubEnv('NODE_ENV', originalNodeEnv);
  });

  it('returns 403 when deploy secret is not configured', async () => {
    vi.stubEnv('GENLAYER_STUDIONET_RPC_URL', 'https://rpc.example');
    const { POST } = await import('../../src/app/api/registry/deploy/route');

    const response = await POST(new Request('http://localhost/api/registry/deploy', { method: 'POST' }));

    await expect(response.json()).resolves.toMatchObject({
      status: 'setup_needed',
      issues: [{ code: 'missing_deploy_secret' }],
    });
    expect(response.status).toBe(403);
    expect(execFileMock).not.toHaveBeenCalled();
  });

  it('returns 401 when deploy secret header is missing or wrong', async () => {
    vi.stubEnv('GENLAYER_DEPLOY_SECRET', 'expected-secret');
    vi.stubEnv('GENLAYER_STUDIONET_RPC_URL', 'https://rpc.example');
    const { POST } = await import('../../src/app/api/registry/deploy/route');

    const missing = await POST(new Request('http://localhost/api/registry/deploy', { method: 'POST' }));
    const wrong = await POST(new Request('http://localhost/api/registry/deploy', {
      method: 'POST',
      headers: { 'x-genlayer-deploy-secret': 'wrong-secret' },
    }));

    expect(missing.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(execFileMock).not.toHaveBeenCalled();
  });

  it('returns a generic production error when deployment fails', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('GENLAYER_DEPLOY_SECRET', 'expected-secret');
    vi.stubEnv('GENLAYER_STUDIONET_RPC_URL', 'https://rpc.example');
    execFileMock.mockRejectedValue(new Error('internal cli token leaked'));
    const { POST } = await import('../../src/app/api/registry/deploy/route');

    const response = await POST(new Request('http://localhost/api/registry/deploy', {
      method: 'POST',
      headers: { 'x-genlayer-deploy-secret': 'expected-secret' },
    }));

    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'GenLayer registry deployment failed.',
    });
    expect(response.status).toBe(500);
  });
});
