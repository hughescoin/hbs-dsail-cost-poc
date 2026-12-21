// Pure run-record helpers. The workflow holds the record; steps update and save it.
import { MODEL_LABEL, PASS, round2, SIM } from './config';
import type { DayResultRow, RunRecord, RunStatus, SimInput, UsageByAgent } from './types';
import { emptyUsageByAgent, mergeUsage, totalUsage } from './usage';

export function computeTotals(rows: DayResultRow[]): RunRecord['totals'] {
  const units = rows.reduce((s, r) => s + r.units, 0);
  // Average discount across days, weighted by each day's units as a simple proxy.
  const disc = units ? rows.reduce((s, r) => s + r.avgDiscount * r.units, 0) / units : 0;
  return {
    revenue: round2(rows.reduce((s, r) => s + r.revenue, 0)),
    units,
    avgDiscount: Math.round(disc * 1000) / 1000,
    waste: rows.reduce((s, r) => s + r.waste, 0),
    profit: round2(rows.reduce((s, r) => s + r.profit, 0)),
    competitorProfit: {
      discounter: round2(rows.reduce((s, r) => s + r.competitorProfit.discounter, 0)),
      premium: round2(rows.reduce((s, r) => s + r.competitorProfit.premium, 0)),
    },
  };
}

export function newRecord(input: SimInput, workflowRunId?: string): RunRecord {
  return {
    id: input.runId,
    kind: 'app',
    createdAt: input.createdAt,
    status: 'running',
    env: input.env,
    pass: PASS,
    model: MODEL_LABEL,
    instructions: { seller: input.seller, buyer: input.buyer, walkupScale: input.walkupScale },
    instructionsVersion: input.instructionsVersion,
    instructionsHash: input.instructionsHash,
    settings: {
      days: input.days,
      customersPerDay: SIM.customersPerDay,
      maxTurns: SIM.maxTurns,
      seed: input.seed,
      walkupScale: input.walkupScale,
    },
    workflowRunId,
    daysDone: 0,
    results: [],
    totals: computeTotals([]),
    usage: emptyUsageByAgent(),
    modelCalls: 0,
    repairs: 0,
    overrides: 0,
    stepRetries: 0,
    errors: [],
  };
}

export function applyDay(
  r: RunRecord,
  day: { row: DayResultRow; usage: UsageByAgent; repairs: number; overrides: number; stepRetries: number; errors: string[] },
): RunRecord {
  const results = [...r.results.filter((x) => x.day !== day.row.day), day.row].sort((a, b) => a.day - b.day);
  const usage = mergeUsage(r.usage, day.usage);
  return {
    ...r,
    daysDone: results.length,
    results,
    totals: computeTotals(results),
    usage,
    modelCalls: totalUsage(usage).calls,
    repairs: r.repairs + day.repairs,
    overrides: r.overrides + day.overrides,
    stepRetries: r.stepRetries + day.stepRetries,
    errors: [...r.errors, ...day.errors],
  };
}

export function finalize(r: RunRecord, status: RunStatus, now: Date, message?: string): RunRecord {
  return {
    ...r,
    status,
    statusMessage: message,
    finishedAt: now.toISOString(),
    elapsedMs: now.getTime() - new Date(r.createdAt).getTime(),
    errors: message && status !== 'done' ? [...r.errors, message] : r.errors,
  };
}
