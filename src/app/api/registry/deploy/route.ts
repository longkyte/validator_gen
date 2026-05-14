import { NextResponse } from 'next/server';

import { deployRegistry } from '@/lib/genlayer-registry';
import { loadRegistryConfig } from '@/lib/registry-config';

function errorMessage(error: unknown): string {
  if (process.env.NODE_ENV === 'production') {
    return 'GenLayer registry deployment failed.';
  }

  return error instanceof Error ? error.message : 'Failed to deploy registry contract.';
}

export async function POST(request: Request) {
  const deploySecret = process.env.GENLAYER_DEPLOY_SECRET;

  if (!deploySecret) {
    return NextResponse.json({
      status: 'setup_needed',
      issues: [{ code: 'missing_deploy_secret', message: 'GENLAYER_DEPLOY_SECRET is required to enable registry deployment.' }],
    }, { status: 403 });
  }

  if (request.headers.get('x-genlayer-deploy-secret') !== deploySecret) {
    return NextResponse.json({ status: 'unauthorized', message: 'Invalid deploy secret.' }, { status: 401 });
  }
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
