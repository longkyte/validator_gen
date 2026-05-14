import { isHexAddress } from './validation';

export interface RegistryConfig {
  rpcUrl?: string;
  registryAddress?: string;
  dashboardUrl?: string;
  contractPath: string;
}

export interface RegistrySetupIssue {
  code: 'missing_rpc_url' | 'missing_registry_address' | 'invalid_registry_address';
  message: string;
}

function readNonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function loadRegistryConfig(env: NodeJS.ProcessEnv = process.env): RegistryConfig {
  return {
    rpcUrl: readNonEmpty(env.GENLAYER_STUDIONET_RPC_URL) ?? readNonEmpty(env.GENLAYER_RPC_URL),
    registryAddress: readNonEmpty(env.GENLAYER_REGISTRY_CONTRACT_ADDRESS) ?? readNonEmpty(env.NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS),
    dashboardUrl: readNonEmpty(env.NEXT_PUBLIC_DASHBOARD_URL),
    contractPath: 'contracts/consensus_watch_registry.py',
  };
}

export function getRegistrySetupIssues(config: RegistryConfig): RegistrySetupIssue[] {
  const issues: RegistrySetupIssue[] = [];
  if (!config.rpcUrl) issues.push({ code: 'missing_rpc_url', message: 'GENLAYER_STUDIONET_RPC_URL or GENLAYER_RPC_URL is required.' });
  if (!config.registryAddress) issues.push({ code: 'missing_registry_address', message: 'GENLAYER_REGISTRY_CONTRACT_ADDRESS or NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS is required after deploying the registry contract.' });
  if (config.registryAddress && !isHexAddress(config.registryAddress)) issues.push({ code: 'invalid_registry_address', message: 'Registry contract address must be a valid 0x-prefixed 20-byte hex address.' });
  return issues;
}
