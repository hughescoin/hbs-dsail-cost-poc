import { NextResponse } from 'next/server';
import { classifyGatewayError } from '@/lib/ai/errors';
import { isStubModeEnabled } from '@/lib/ai/stub';
import { advanceRunOneStep } from '@/lib/simulation/engine';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const stubScenario =
      isStubModeEnabled() && typeof body?.stubScenario === 'string'
        ? body.stubScenario
        : null;

    const result = await advanceRunOneStep(id, { stubScenario });
    if (result.run.status === 'budget_reached') {
      return NextResponse.json(result, { status: 402 });
    }
    return NextResponse.json(result);
  } catch (err) {
    const classified = classifyGatewayError(err);
    if (classified.kind === 'budget_reached') {
      return NextResponse.json(
        { error: classified.message, code: classified.code },
        { status: 402 },
      );
    }
    return NextResponse.json(
      { error: classified.message, code: classified.code },
      { status: classified.statusCode ?? 500 },
    );
  }
}
