import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import type { NegotiationOutcome, PersonaId } from '@/lib/domain/types';

export const dynamic = 'force-dynamic';

const VALID_PERSONAS = new Set<PersonaId>([
  'loyal_regular',
  'bargain_hunter',
  'casual_browser',
  'time_crunched_exec',
  'group_orderer',
]);

const VALID_OUTCOMES = new Set<NegotiationOutcome>([
  'in_progress',
  'deal',
  'walkaway',
  'sold_out',
  'halted',
]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const dayParam = url.searchParams.get('day');
    const personaParam = url.searchParams.get('persona');
    const outcomeParam = url.searchParams.get('outcome');
    const q = url.searchParams.get('q') ?? undefined;
    const sortParam = url.searchParams.get('sort');

    const day = dayParam ? Number(dayParam) : undefined;
    const persona =
      personaParam && VALID_PERSONAS.has(personaParam as PersonaId)
        ? (personaParam as PersonaId)
        : undefined;
    const outcome =
      outcomeParam && VALID_OUTCOMES.has(outcomeParam as NegotiationOutcome)
        ? (outcomeParam as NegotiationOutcome)
        : undefined;
    const sort =
      sortParam === 'profit_desc' || sortParam === 'discount_desc'
        ? sortParam
        : 'chronological';

    const repo = getRepository();
    const run = await repo.getRun(id);
    if (!run) {
      return NextResponse.json({ error: `Run ${id} not found` }, { status: 404 });
    }

    const negotiations = await repo.listNegotiations(
      id,
      {
        day: day && Number.isFinite(day) ? day : undefined,
        persona,
        outcome,
        q,
        sort,
      },
      true,
    );

    return NextResponse.json({ runId: id, negotiations });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load transcripts' },
      { status: 500 },
    );
  }
}
