import { NextResponse } from 'next/server';
import { getBradburyExplorerDetail } from '@/lib/bradbury-explorer';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const detail = await getBradburyExplorerDetail(id);
  if (!detail) return NextResponse.json({ error: 'Execution not found' }, { status: 404 });
  return NextResponse.json(detail);
}
