import { NextResponse } from 'next/server';
import { getBradburyExplorerDetail } from '@/lib/bradbury-explorer';
import { getStudionetDemoDetail, isStudionetDemoMode } from '@/lib/studionet-demo';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const detail = isStudionetDemoMode() ? getStudionetDemoDetail(id) : await getBradburyExplorerDetail(id);
  if (!detail) return NextResponse.json({ error: 'Execution not found' }, { status: 404 });
  return NextResponse.json(detail);
}
