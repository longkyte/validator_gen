import { describe, expect, it, vi } from 'vitest';

import { addWatchedContractWithWallet, BrowserWriteUnsupportedError } from '@/lib/genlayer-browser-write';

describe('genlayer browser write adapter', () => {
  it('rejects when no real browser write function exists on the wallet client', async () => {
    await expect(addWatchedContractWithWallet({
      registryAddress: '0x1111111111111111111111111111111111111111',
      contractAddress: '0x2222222222222222222222222222222222222222',
      walletClient: { account: { address: '0x3333333333333333333333333333333333333333' } },
    })).rejects.toThrow(BrowserWriteUnsupportedError);
  });

  it('throws a clear error when writeContract does not return a valid transaction hash', async () => {
    const writeContract = vi.fn().mockResolvedValue({});

    await expect(addWatchedContractWithWallet({
      registryAddress: '0x1111111111111111111111111111111111111111',
      contractAddress: '0x2222222222222222222222222222222222222222',
      walletClient: { writeContract },
    })).rejects.toThrow('GenLayer wallet write did not return a valid transaction hash.');
  });

  it('calls a compatible writeContract wallet client with the GenLayer method name', async () => {
    const writeContract = vi.fn().mockResolvedValue('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');

    await expect(addWatchedContractWithWallet({
      registryAddress: '0x1111111111111111111111111111111111111111',
      contractAddress: '0x2222222222222222222222222222222222222222',
      walletClient: { writeContract },
    })).resolves.toEqual({ txHash: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });

    expect(writeContract).toHaveBeenCalledWith({
      address: '0x1111111111111111111111111111111111111111',
      functionName: 'add_watched_contract',
      args: ['0x2222222222222222222222222222222222222222'],
    });
  });
});

