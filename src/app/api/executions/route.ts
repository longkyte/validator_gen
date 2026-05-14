import { NextResponse } from 'next/server';
import { getBradburyExplorerExecutions } from '@/lib/bradbury-explorer';

export async function GET() {
  return NextResponse.json(await getBradburyExplorerExecutions());
}
