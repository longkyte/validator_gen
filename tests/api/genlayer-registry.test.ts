import { beforeEach, describe, expect, it, vi } from 'vitest';

const execFileMock = vi.fn();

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

  it('runs the GenLayer CLI deploy command and extracts the deployed address', async () => {
    execFileMock.mockResolvedValue({ stdout: 'deployed at 0x4444444444444444444444444444444444444444', stderr: 'warning' });
    const { deployRegistry } = await import('@/lib/genlayer-registry');

    await expect(deployRegistry({
      rpcUrl: 'https://rpc.example',
      dashboardUrl: 'https://dashboard.example',
      projectName: 'Validator Gen',
      contractPath: 'contracts/consensus_watch_registry.py',
    })).resolves.toEqual({
      address: '0x4444444444444444444444444444444444444444',
      stdout: 'deployed at 0x4444444444444444444444444444444444444444',
      stderr: 'warning',
    });

    expect(execFileMock).toHaveBeenCalledWith('genlayer', [
      'deploy',
      '--contract',
      'contracts/consensus_watch_registry.py',
      '--rpc',
      'https://rpc.example',
      '--args',
      'Validator Gen',
      'https://dashboard.example',
    ], { timeout: 120_000, windowsHide: true });
  });
});
