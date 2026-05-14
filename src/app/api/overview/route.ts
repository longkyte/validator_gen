import { NextResponse } from 'next/server';
import type { SqliteDatabase } from '@db/database';
import { getOverview } from '@db/queries';
import { getBradburyExplorerOverview } from '@/lib/bradbury-explorer';

export function buildOverviewResponse(db: SqliteDatabase, now: Date) {
  return getOverview(db, now);
}

export async function GET() {
  return NextResponse.json(await getBradburyExplorerOverview());
}
