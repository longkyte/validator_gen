import { NextResponse } from 'next/server';
import { createDatabase } from '@db/database';
import { upsertExecutionWithVotes } from '@db/queries';
import { createGenLayerRpcClient } from '@genlayer-adapter/client';
import { normalizeExecution } from '@genlayer-adapter/normalize';
import { isTxHash, normalizeHexInput } from '@/lib/validation';

const invalidTxHashResponse = {
  status: 'error',
  message: 'A 32-byte transaction hash is required.',
} as const;

const missingRpcUrlResponse = {
  status: 'setup_needed',
  message: 'GENLAYER_RPC_URL or GENLAYER_STUDIONET_RPC_URL is required.',
} as const;

const missingIndexSecretResponse = {
  status: 'setup_needed',
  message: 'GENLAYER_INDEX_SECRET is required.',
} as const;

const invalidIndexSecretResponse = {
  status: 'error',
  message: 'A valid x-genlayer-index-secret header is required.',
} as const;

export async function POST(request: Request) {
  const indexSecret = process.env.GENLAYER_INDEX_SECRET?.trim();
  if (!indexSecret) {
    return NextResponse.json(missingIndexSecretResponse, { status: 403 });
  }

  if (request.headers.get('x-genlayer-index-secret') !== indexSecret) {
    return NextResponse.json(invalidIndexSecretResponse, { status: 401 });
  }

  const body = await parseJsonBody(request);
  const txHashInput = typeof body?.txHash === 'string' ? body.txHash : '';
  const txHash = normalizeHexInput(txHashInput);

  if (!isTxHash(txHash)) {
    return NextResponse.json(invalidTxHashResponse, { status: 400 });
  }

  const rpcUrl = getRpcUrl();
  if (!rpcUrl) {
    return NextResponse.json(missingRpcUrlResponse, { status: 400 });
  }

  try {
    const client = createGenLayerRpcClient({ rpcUrl, trackedTxHashes: [txHash] });
    const rawExecutions = await client.fetchRecentExecutions();
    const rawExecution = rawExecutions[0];

    if (!rawExecution) {
      return NextResponse.json({ status: 'error', message: 'Transaction was not found.' }, { status: 404 });
    }

    const { execution, votes } = normalizeExecution(rawExecution as Parameters<typeof normalizeExecution>[0]);
    const db = createDatabase(process.env.SQLITE_PATH ?? './data/consensus-watch.sqlite');
    try {
      upsertExecutionWithVotes(db, execution, votes);
    } finally {
      db.close();
    }

    return NextResponse.json({ status: 'indexed', execution, votes });
  } catch (error) {
    return NextResponse.json({ status: 'error', message: getErrorMessage(error) }, { status: 502 });
  }
}

async function parseJsonBody(request: Request): Promise<{ txHash?: unknown } | null> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body as { txHash?: unknown } : null;
  } catch {
    return null;
  }
}

function getRpcUrl(): string | null {
  const rpcUrl = process.env.GENLAYER_RPC_URL?.trim() || process.env.GENLAYER_STUDIONET_RPC_URL?.trim();
  return rpcUrl || null;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
