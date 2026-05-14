export interface RegistryConfig {
  rpcUrl?: string;
  registryAddress?: string;
  dashboardUrl?: string;
  contractPath: string;
}

export interface RegistrySetupIssue {
  code: 'missing_rpc_url' | 'missing_registry_address';
  message: string;
}

export function loadRegistryConfig(env: NodeJS.ProcessEnv = process.env): RegistryConfig {
  return {
    rpcUrl: env.GENLAYER_STUDIONET_RPC_URL ?? env.GENLAYER_RPC_URL,
    registryAddress: env.GENLAYER_REGISTRY_CONTRACT_ADDRESS ?? env.NEXT_PUBLIC_GENLAYER_REGISTRY_CONTRACT_ADDRESS,
    dashboardUrl: env.NEXT_PUBLIC_DASHBOARD_URL,
    contractPath: 'contracts/consensus_watch_registry.py',
  };
}

export function getRegistrySetupIssues(config: RegistryConfig): RegistrySetupIssue[] {
  const issues: RegistrySetupIssue[] = [];
  if (!config.rpcUrl) issues.push({ code: 'missing_rpc_url', message: 'GENLAYER_STUDIONET_RPC_URL or GENLAYER_RPC_URL is required.' });
  if (!config.registryAddress) issues.push({ code: 'missing_registry_address', message: 'GENLAYER_REGISTRY_CONTRACT_ADDRESS is required after deploying the registry contract.' });
  return issues;
}
