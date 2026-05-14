import { NextResponse } from 'next/server';

import { readRegistryState } from '@/lib/genlayer-registry';
import { getRegistrySetupIssues, loadRegistryConfig } from '@/lib/registry-config';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Failed to read registry state.';
}

export async function GET() {
  const config = loadRegistryConfig();
  const issues = getRegistrySetupIssues(config);

  if (issues.length > 0) {
    return NextResponse.json({ status: 'setup_needed', issues }, { status: 200 });
  }

  if (!config.rpcUrl || !config.registryAddress) {
    return NextResponse.json({ status: 'setup_needed', issues }, { status: 200 });
  }

  try {
    const registry = await readRegistryState(config.rpcUrl, config.registryAddress);
    return NextResponse.json({ status: 'ready', registry });
  } catch (error) {
    return NextResponse.json({ status: 'error', message: errorMessage(error) }, { status: 502 });
  }
}

