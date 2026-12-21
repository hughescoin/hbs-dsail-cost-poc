import { getWorkflowMetadata } from 'workflow';
import { SIM } from '@/lib/config';
import { FIRST_DAY_MEMORY } from '@/lib/market';
import type { ConvContext } from '@/lib/prompts';
import { newRecord } from '@/lib/record';
import type { RunRecord, SimInput, Yesterday } from '@/lib/types';
import { conversation } from './steps/conversation';
import { evening } from './steps/evening';
import { finish, markStopped } from './steps/finish';
import { morning } from './steps/morning';

/**
 * The run: for each day, a morning step, 10 conversation steps at once, and an
 * evening step, then a finish step. State lives here and goes to steps as plain
 * data; steps return their results, and nothing is read back from Blob.
 */
export async function simulation(input: SimInput) {
  'use workflow';
  const { runId, days, seed, save } = input;
  let record: RunRecord = newRecord(input, getWorkflowMetadata().workflowRunId);
  let cash: number = SIM.startingCash;
  let yesterday: Yesterday | null = null;
  let memory = FIRST_DAY_MEMORY;

  try {
    for (let day = 1; day <= days; day++) {
      const m = await morning({ runId, day, days, seed, sellerBox: input.seller, cash, yesterday, regularMemory: memory });
      const ctx: ConvContext = {
        day,
        days,
        sellerBox: input.seller,
        buyerBox: input.buyer,
        prices: m.pricing.prices,
        floors: m.pricing.floors,
        stock: m.pricing.stock,
        competitorPrices: { discounter: m.competitors.discounter.prices, premium: m.competitors.premium.prices },
      };
      const transcripts = await Promise.all(m.lineup.map((customer) => conversation({ runId, ctx, customer, save })));
      const e = await evening({ runId, day, days, walkupScale: input.walkupScale, cashStart: cash, morning: m, transcripts, record, save });
      record = e.record;
      cash = e.cashEnd;
      yesterday = e.yesterday;
      memory = e.regularMemory;
    }
    record = await finish({ record, save });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    record = await markStopped({ record, message, save });
  }
  return { id: record.id, status: record.status, daysDone: record.daysDone, totals: record.totals, modelCalls: record.modelCalls };
}
