import { NextResponse } from 'next/server';
import { getBradburyExplorerExecutions } from '@/lib/bradbury-explorer';
import { getStudionetDemoExecutions, isStudionetDemoMode } from '@/lib/studionet-demo';

export async function GET() {
  if (isStudionetDemoMode()) return NextResponse.json(getStudionetDemoExecutions());
  return NextResponse.json(await getBradburyExplorerExecutions());
}
