import { callAgent } from '@/lib/agent-call';
import { ITEM_IDS, MENU, money, type StallId } from '@/lib/config';
import { closeBooks, dayRow, regularMemory, settle, summarizeConversations, walkups } from '@/lib/market';
import { summarizerBriefing, SYSTEM } from '@/lib/prompts';
import { summarizerSchema } from '@/lib/schemas';
import { applyDay } from '@/lib/record';
import { stepAttempt } from '@/lib/step-meta';
import { saveDay, saveRun } from '@/lib/storage';
import type { Books, DayFile, DayResultRow, MorningResult, Prices, RunRecord, Transcript, UsageByAgent, Yesterday } from '@/lib/types';
import { mergeUsage, totalUsage, usageFromCalls } from '@/lib/usage';

export type EveningInput = {
  runId: string;
  day: number;
  days: number;
  walkupScale: number;
  cashStart: number;
  morning: MorningResult;
  transcripts: Transcript[];
  record: RunRecord;
  save: boolean;
};

export type EveningResult = {
  row: DayResultRow;
  yesterday: Yesterday;
  cashEnd: number;
  regularMemory: string;
  usage: UsageByAgent; // the whole day: morning, conversations, evening
  record: RunRecord;
  stepAttempt: number;
};

function printDay(runId: string, day: number, books: Books, usage: UsageByAgent, m: MorningResult, transcripts: Transcript[]) {
  const y = books.you;
  const lines = [
    `\n[${runId}] Day ${day} closed`,
    `  Prices  ${ITEM_IDS.map((id) => `${id} ${money(m.pricing.prices[id])} (floor ${money(m.pricing.floors[id])}, stock ${m.pricing.stock[id]})`).join(' | ')}`,
    `  Rivals  discounter ${ITEM_IDS.map((id) => money(books.discounter.prices[id])).join('/')}  premium ${ITEM_IDS.map((id) => money(books.premium.prices[id])).join('/')}`,
    `  Window  ${transcripts.map((t) => `${t.customer.name}: ${t.outcome.kind === 'deal' ? `deal ${t.outcome.offer.quantity}×${t.outcome.offer.item}@${money(t.outcome.offer.unitPrice)}` : t.outcome.kind === 'walk' ? `walk→${t.outcome.to}` : t.outcome.kind}`).join('; ')}`,
    `  You     revenue ${money(y.revenue)}, units ${y.totalUnits} (haggled ${y.haggledUnits}, walk-ups ${y.walkupUnits}), avg discount ${(y.avgDiscount * 100).toFixed(1)}%, waste ${y.wasteUnits}, profit ${money(y.profit)}, cash ${money(y.cashEnd)}`,
    `  Rivals  discounter profit ${money(books.discounter.profit)} (${books.discounter.totalUnits} units), premium ${money(books.premium.profit)} (${books.premium.totalUnits} units)`,
  ];
  const t = totalUsage(usage);
  lines.push(`  Calls   ${t.calls} total; tokens in ${t.inputTokens}, out ${t.outputTokens}`);
  for (const [role, u] of Object.entries(usage)) {
    if (!u.calls) continue;
    lines.push(
      `    ${role.padEnd(12)} ${String(u.calls).padStart(3)} calls, ${(u.ms / u.calls / 1000).toFixed(1)}s/call, ${Math.round(u.inputTokens / u.calls)} in / ${Math.round(u.outputTokens / u.calls)} out per call`,
    );
  }
  const longest = Math.max(...transcripts.map((x) => x.ms));
  lines.push(`  Longest conversation ${(longest / 1000).toFixed(1)}s. Unit check: menu cost ${ITEM_IDS.map((id) => money(MENU[id].unitCost)).join('/')}`);
  console.log(lines.join('\n'));
}

/** Evening: fill deals in line order, walk-ups, books, summarizer. */
export async function evening(input: EveningInput): Promise<EveningResult> {
  'use step';
  const attempt = stepAttempt();
  const { runId, day, morning: m, transcripts } = input;
  const ordered = [...transcripts].sort((a, b) => a.index - b.index);
  const outcomes = ordered.map((t) => t.outcome);
  const competitorPrices = { discounter: m.competitors.discounter.prices, premium: m.competitors.premium.prices };
  const prices: Record<StallId, Prices> = { you: m.pricing.prices, ...competitorPrices };

  const settlement = settle(m.lineup, outcomes, m.pricing.stock, competitorPrices);
  const w = walkups(prices, settlement.stockAfterDeals, input.walkupScale);
  const books = closeBooks({ prices, stock: m.pricing.stock, stockCost: m.stockCost, settlement, walkups: w, cashStart: input.cashStart });
  const convSummary = summarizeConversations(outcomes);
  const row = dayRow(day, books);

  // Summarizer: one call, up to 150 words on what customers said and why sales were lost.
  const sum = await callAgent({
    runId,
    role: 'summarizer',
    system: SYSTEM.summarizer,
    prompt: summarizerBriefing({ day, days: input.days, books, settlement, walkups: w, transcripts: ordered }),
    schema: summarizerSchema,
  });
  const report = sum.output?.report?.trim() || '(The summarizer reply did not match the format; no report today.)';
  const usage = mergeUsage(m.usage, ...ordered.map((t) => t.usage), usageFromCalls([sum.log]));

  printDay(runId, day, books, usage, m, ordered);
  console.log(`  Report  ${report.replace(/\n+/g, ' ')}`);

  // Every retry, repair, override and fallback goes in the run record.
  const errors: string[] = [];
  if (m.stepAttempt > 1) errors.push(`Day ${day} morning: step retried (attempt ${m.stepAttempt}).`);
  if (m.pricing.source !== 'agent') errors.push(`Day ${day} pricing: ${m.pricing.source}. ${m.pricing.checks.join(' ')}`.trim());
  for (const [id, c] of Object.entries(m.competitors)) {
    if (c.source !== 'agent') errors.push(`Day ${day} ${id}: ${c.source}. ${c.checks.join(' ')}`.trim());
  }
  for (const t of ordered) {
    if (t.stepAttempt > 1) errors.push(`Day ${day} conversation ${t.index + 1}: step retried (attempt ${t.stepAttempt}).`);
    if (t.overrides) errors.push(`Day ${day} conversation ${t.index + 1}: ${t.overrides} action(s) overridden by the harness.`);
  }
  if (!sum.output) errors.push(`Day ${day} summarizer: reply did not match the format.`);
  if (attempt > 1) errors.push(`Day ${day} evening: step retried (attempt ${attempt}).`);
  const allCalls = [...m.calls, ...ordered.flatMap((t) => t.calls), sum.log];
  const stepRetries = m.stepAttempt - 1 + ordered.reduce((s, t) => s + t.stepAttempt - 1, 0) + attempt - 1;
  const overrides =
    ordered.reduce((s, t) => s + t.overrides, 0) +
    (m.pricing.source === 'fallback' ? 1 : 0) +
    Object.values(m.competitors).filter((c) => c.source === 'fallback').length;
  const record = applyDay(input.record, {
    row,
    usage,
    repairs: allCalls.filter((c) => c.repair).length,
    overrides,
    stepRetries,
    errors,
  });

  if (input.save) {
    const dayFile: DayFile = {
      runId,
      day,
      cashStart: input.cashStart,
      briefings: m.briefings,
      pricing: m.pricing,
      competitors: m.competitors,
      lineup: m.lineup,
      conversations: ordered.map((t) => ({ index: t.index, persona: t.customer.persona, outcome: t.outcome, turns: t.turns.length })),
      settlement,
      walkups: w,
      books,
      convSummary,
      report,
      row,
    };
    await Promise.all([saveDay(dayFile), saveRun(record)]);
  }

  return {
    row,
    yesterday: { day, books, settlement, walkups: w, convSummary, report, pricing: m.pricing, competitorPrices },
    cashEnd: books.you.cashEnd,
    regularMemory: regularMemory(m.lineup, settlement, m.pricing.prices),
    usage,
    record,
    stepAttempt: attempt,
  };
}
