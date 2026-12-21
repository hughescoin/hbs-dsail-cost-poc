import type { RunMode } from '@/lib/domain/types';
import {
  finalizeRunStep,
  markRunFailedIfActiveStep,
  runNegotiationStep,
  setupDayStep,
  summarizeDayStep,
} from './steps';

export interface SimulationWorkflowInput {
  runId: string;
  mode: RunMode;
  totalDays: number;
  negotiationsPerDay: number;
  stubScenario: string | null;
}

/**
 * Pure Workflow 5 orchestrator (strict sandbox split — zero Node/DB/AI imports).
 * Full 6-day run = 6 * (1 setup + 10 sequential negotiations + 1 summary) + 1 finalize = 73 steps.
 */
export async function simulationWorkflow(input: SimulationWorkflowInput) {
  'use workflow';

  const daysToRun = input.mode === 'full' ? input.totalDays : 1;
  const negotiationsToRun =
    input.mode === 'single_negotiation' ? 1 : input.negotiationsPerDay;

  try {
    for (let day = 1; day <= daysToRun; day += 1) {
      await setupDayStep(input.runId, day, input.stubScenario);

      if (negotiationsToRun === 1) {
        await runNegotiationStep(input.runId, day, 1, input.stubScenario);
      } else {
        // Early & Peak service waves run concurrently across counter lanes;
        // Late Lunch / Closing (Slots 8–10) runs strictly sequentially for exact stockout & clearance fidelity.
        const waves: number[][] = [
          [1, 2, 3],
          [4, 5],
          [6, 7],
          [8],
          [9],
          [10],
        ];
        for (const wave of waves) {
          const validSlots = wave.filter((idx) => idx <= negotiationsToRun);
          if (validSlots.length === 1) {
            await runNegotiationStep(
              input.runId,
              day,
              validSlots[0],
              input.stubScenario,
            );
          } else if (validSlots.length > 1) {
            await Promise.all(
              validSlots.map((idx) =>
                runNegotiationStep(input.runId, day, idx, input.stubScenario),
              ),
            );
          }
        }
      }

      await summarizeDayStep(input.runId, day, input.stubScenario);
    }

    return await finalizeRunStep(input.runId);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await markRunFailedIfActiveStep(input.runId, message);
    throw err;
  }
}
