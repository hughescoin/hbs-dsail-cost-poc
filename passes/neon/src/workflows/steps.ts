import { FatalError, RetryableError } from 'workflow';
import { classifyGatewayError } from '@/lib/ai/errors';
import {
  executeDaySetup,
  executeDaySummary,
  executeNegotiation,
  finalizeRun,
  markRunFailedIfActive,
} from '@/lib/simulation/engine';

function rethrowForWorkflow(err: unknown): never {
  const classified = classifyGatewayError(err);
  if (classified.kind === 'budget_reached') {
    throw new FatalError(`BUDGET_REACHED:${classified.code}`);
  }
  if (classified.kind === 'auth' || classified.kind === 'fatal') {
    throw new FatalError(`${classified.code}:${classified.message}`);
  }
  throw new RetryableError(classified.message, {
    retryAfter: classified.retryAfterSeconds
      ? `${classified.retryAfterSeconds}s`
      : '5s',
  });
}

export async function setupDayStep(
  runId: string,
  dayNumber: number,
  stubScenario: string | null,
): Promise<{ dayNumber: number }> {
  'use step';
  try {
    await executeDaySetup(runId, dayNumber, { stubScenario });
    return { dayNumber };
  } catch (err) {
    rethrowForWorkflow(err);
  }
}

export async function runNegotiationStep(
  runId: string,
  dayNumber: number,
  negotiationIndex: number,
  stubScenario: string | null,
): Promise<{ dayNumber: number; negotiationIndex: number; outcome: string }> {
  'use step';
  try {
    const result = await executeNegotiation(runId, dayNumber, negotiationIndex, {
      stubScenario,
    });
    return {
      dayNumber,
      negotiationIndex,
      outcome: result.outcome,
    };
  } catch (err) {
    rethrowForWorkflow(err);
  }
}

export async function summarizeDayStep(
  runId: string,
  dayNumber: number,
  stubScenario: string | null,
): Promise<{ dayNumber: number; netProfit: number }> {
  'use step';
  try {
    const day = await executeDaySummary(runId, dayNumber, { stubScenario });
    return { dayNumber, netProfit: day.netProfit };
  } catch (err) {
    rethrowForWorkflow(err);
  }
}

export async function finalizeRunStep(
  runId: string,
): Promise<{ runId: string; status: string }> {
  'use step';
  const finalRun = await finalizeRun(runId);
  return { runId: finalRun.id, status: finalRun.status };
}

export async function markRunFailedIfActiveStep(
  runId: string,
  errorMessage: string,
): Promise<void> {
  'use step';
  await markRunFailedIfActive(runId, 'workflow_failed', errorMessage);
}
