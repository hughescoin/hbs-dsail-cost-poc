import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { computeLineDiff } from '@/lib/domain/diff';
import type { ComparePayload } from '@/lib/domain/types';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const runAId = url.searchParams.get('runA');
    const runBId = url.searchParams.get('runB');

    if (!runAId || !runBId) {
      return NextResponse.json(
        { error: 'Both runA and runB query parameters are required.' },
        { status: 400 },
      );
    }

    const repo = getRepository();
    const [runA, runB] = await Promise.all([
      repo.getRunDetail(runAId),
      repo.getRunDetail(runBId),
    ]);

    if (!runA || !runB) {
      return NextResponse.json(
        { error: 'One or both selected runs were not found.' },
        { status: 404 },
      );
    }

    const vA = runA.instructionVersion;
    const vB = runB.instructionVersion;
    const identicalInstructions =
      vA.id === vB.id ||
      (vA.pricingInstructions === vB.pricingInstructions &&
        vA.negotiationInstructions === vB.negotiationInstructions &&
        vA.buyerInstructions === vB.buyerInstructions);

    const payload: ComparePayload = {
      runA,
      runB,
      identicalInstructions,
      diffs: {
        pricingInstructions: computeLineDiff(
          vA.pricingInstructions,
          vB.pricingInstructions,
        ),
        negotiationInstructions: computeLineDiff(
          vA.negotiationInstructions,
          vB.negotiationInstructions,
        ),
        buyerInstructions: computeLineDiff(
          vA.buyerInstructions,
          vB.buyerInstructions,
        ),
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to compare runs' },
      { status: 500 },
    );
  }
}
