import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const repo = getRepository();
    const detail = await repo.getRunDetail(id);
    if (!detail) {
      return NextResponse.json({ error: `Run ${id} not found` }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load run detail' },
      { status: 500 },
    );
  }
}
