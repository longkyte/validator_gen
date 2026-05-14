import { NextResponse } from 'next/server';

import { deployRegistry } from '@/lib/genlayer-registry';
import { loadRegistryConfig } from '@/lib/registry-config';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Failed to deploy registry contract.';
}

export async function POST() {
  const config = loadRegistryConfig();

  if (!config.rpcUrl) {
    return NextResponse.json({
      status: 'setup_needed',
      issues: [{ code: 'missing_rpc_url', message: 'GENLAYER_STUDIONET_RPC_URL or GENLAYER_RPC_URL is required.' }],
    }, { status: 400 });
  }

  try {
    const deployment = await deployRegistry({
      rpcUrl: config.rpcUrl,
      dashboardUrl: config.dashboardUrl,
      projectName: 'Validator Gen',
      contractPath: config.contractPath,
    });
    return NextResponse.json({ status: 'deployed', deployment });
  } catch (error) {
    return NextResponse.json({ status: 'error', message: errorMessage(error) }, { status: 500 });
  }
}
