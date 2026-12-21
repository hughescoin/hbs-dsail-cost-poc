import { BUDGET_MARKER } from '@/lib/agent-call';
import { money } from '@/lib/config';
import { finalize } from '@/lib/record';
import { saveRun } from '@/lib/storage';
import type { RunRecord } from '@/lib/types';
import { estimateCost, totalUsage } from '@/lib/usage';

function printRun(r: RunRecord) {
  const u = totalUsage(r.usage);
  console.log(
    [
      `\n[${r.id}] Run ${r.status} in ${((r.elapsedMs ?? 0) / 60000).toFixed(1)} min${r.statusMessage ? `: ${r.statusMessage}` : ''}`,
      '  Day  Revenue   Units  Avg disc  Waste  Profit    Discounter  Premium',
      ...r.results.map(
        (x) =>
          `  ${String(x.day).padEnd(4)} ${money(x.revenue).padEnd(9)} ${String(x.units).padEnd(6)} ${`${(x.avgDiscount * 100).toFixed(1)}%`.padEnd(9)} ${String(x.waste).padEnd(6)} ${money(x.profit).padEnd(9)} ${money(x.competitorProfit.discounter).padEnd(11)} ${money(x.competitorProfit.premium)}`,
      ),
      `  Total ${money(r.totals.revenue)}, ${r.totals.units} units, waste ${r.totals.waste}, SCORE ${money(r.totals.profit)} (discounter ${money(r.totals.competitorProfit.discounter)}, premium ${money(r.totals.competitorProfit.premium)})`,
      `  Calls ${u.calls} (repairs ${r.repairs}, overrides ${r.overrides}, step retries ${r.stepRetries}); tokens in ${u.inputTokens}, out ${u.outputTokens}; list-price estimate ${money(estimateCost(u))}`,
    ].join('\n'),
  );
}

/** Finish: final totals, status done. */
export async function finish(input: { record: RunRecord; save: boolean }): Promise<RunRecord> {
  'use step';
  const record = finalize(input.record, 'done', new Date());
  if (input.save) await saveRun(record);
  printRun(record);
  return record;
}

/** A run that stopped early: Gateway 402 is "stopped: budget reached", anything else is failed. */
export async function markStopped(input: { record: RunRecord; message: string; save: boolean }): Promise<RunRecord> {
  'use step';
  const budget = input.message.includes(BUDGET_MARKER);
  const record = finalize(input.record, budget ? 'stopped-budget' : 'failed', new Date(), input.message);
  if (input.save) await saveRun(record);
  printRun(record);
  return record;
}
