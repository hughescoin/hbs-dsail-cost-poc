import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import { start } from 'workflow/api';
import { z } from 'zod';
import { MODEL_CONFIG, getEnvScope } from '@/lib/ai/config';
import { hasConfiguredGatewayKey } from '@/lib/ai/gateway';
import { isStubModeEnabled } from '@/lib/ai/stub';
import { getRepository } from '@/lib/db';
import {
  DEFAULT_MAX_TURNS,
  DEFAULT_NEGOTIATIONS_PER_DAY,
  DEFAULT_RUN_DAYS,
} from '@/lib/domain/catalog';
import { simulationWorkflow } from '@/workflows/simulation';

export const dynamic = 'force-dynamic';

const CreateRunSchema = z.object({
  instructionVersionId: z.string().min(1).default('v1'),
  mode: z.enum(['full', 'single_day', 'single_negotiation']).default('full'),
  stubScenario: z.string().max(64).optional().nullable(),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const envParam = url.searchParams.get('env');
    const envFilter = envParam === 'all' ? 'all' : envParam || getEnvScope();

    const repo = getRepository();
    const runs = await repo.listRuns(envFilter);
    return NextResponse.json({ runs, env: envFilter });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list runs' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = CreateRunSchema.safeParse(body);
    if (!parsed.success) {
      outcome = 'invalid';
      return NextResponse.json(
        { error: 'Invalid run configuration', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const stubMode = isStubModeEnabled();
    if (!stubMode && !hasConfiguredGatewayKey()) {
      outcome = 'missing_key';
      return NextResponse.json(
        {
          error:
            'AI_GATEWAY_API_KEY is not configured. Add it to .env.development.local or Vercel Environment Variables.',
          code: 'missing_gateway_key',
        },
        { status: 401 },
      );
    }

    const repo = getRepository();
    const version = await repo.getInstructionVersion(
      parsed.data.instructionVersionId,
    );
    if (!version) {
      outcome = 'not_found';
      return NextResponse.json(
        { error: `Instruction version ${parsed.data.instructionVersionId} not found` },
        { status: 404 },
      );
    }

    const envScope = getEnvScope();
    const totalDays = parsed.data.mode === 'full' ? DEFAULT_RUN_DAYS : 1;
    const negotiationsPerDay =
      parsed.data.mode === 'single_negotiation' ? 1 : DEFAULT_NEGOTIATIONS_PER_DAY;

    const run = await repo.createRun({
      env: envScope,
      mode: parsed.data.mode,
      isStub: stubMode,
      instructionVersionId: version.id,
      modelId: MODEL_CONFIG.primary,
      totalDays,
      negotiationsPerDay,
      maxTurnsPerNegotiation: DEFAULT_MAX_TURNS,
    });

    const workflowHandle = await start(simulationWorkflow, [
      {
        runId: run.id,
        mode: parsed.data.mode,
        totalDays,
        negotiationsPerDay,
        stubScenario: stubMode ? (parsed.data.stubScenario ?? null) : null,
      },
    ]);

    await repo.updateRunProgress(run.id, {
      status: 'running',
      workflowRunId: workflowHandle.runId,
    });

    const updated = (await repo.getRun(run.id)) ?? run;
    return NextResponse.json(
      {
        run: updated,
        workflowRunId: workflowHandle.runId,
      },
      { status: 202 },
    );
  } catch (err) {
    outcome = 'error';
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to start simulation run' },
      { status: 500 },
    );
  } finally {
    metric('simulation.run_started', 1, { outcome });
    metric('simulation.run_start_ms', performance.now() - startedAt, { outcome });
  }
}
