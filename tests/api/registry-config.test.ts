import { describe, expect, it } from 'vitest';

import { getRegistrySetupIssues, loadRegistryConfig } from '@/lib/registry-config';

describe('registry config', () => {
  it('treats blank environment values as missing before fallback', () => {
    const env = {
      GENLAYER_STUDIONET_RPC_URL: '   ',
      GENLAYER_RPC_URL: ' https://rpc.example ',
      GENLAYER_REGISTRY_CONTRACT_ADDRESS: '\t',
      NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS: ' 0x1234567890abcdef1234567890abcdef12345678 ',
      NEXT_PUBLIC_DASHBOARD_URL: '  https://dashboard.example  ',
    } as unknown as NodeJS.ProcessEnv;

    const config = loadRegistryConfig(env);

    expect(config.rpcUrl).toBe('https://rpc.example');
    expect(config.registryAddress).toBe('0x1234567890abcdef1234567890abcdef12345678');
    expect(config.dashboardUrl).toBe('https://dashboard.example');
  });

  it('reports invalid registry addresses separately from missing addresses', () => {
    const issues = getRegistrySetupIssues({
      rpcUrl: 'https://rpc.example',
      registryAddress: 'not-an-address',
      contractPath: 'contracts/consensus_watch_registry.py',
    });

    expect(issues).toEqual([
      {
        code: 'invalid_registry_address',
        message: 'Registry contract address must be a valid 0x-prefixed 20-byte hex address.',
      },
    ]);
  });

  it('mentions both accepted registry address variables when missing', () => {
    const issues = getRegistrySetupIssues({
      rpcUrl: 'https://rpc.example',
      contractPath: 'contracts/consensus_watch_registry.py',
    });

    expect(issues).toContainEqual({
      code: 'missing_registry_address',
      message:
        'GENLAYER_REGISTRY_CONTRACT_ADDRESS or NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS is required after deploying the registry contract.',
    });
  });
});

