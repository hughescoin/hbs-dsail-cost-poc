import { callAgent } from '@/lib/agent-call';
import { checkCompetitor, checkPricing, fitStockToCash, type PricingPlan } from '@/lib/checks';
import {
  COMPETITOR_IDS,
  DEFAULT_FLOOR_FRACTION,
  ITEM_IDS,
  MENU,
  round2,
  STALLS,
  type CompetitorId,
} from '@/lib/config';
import { buildLineup } from '@/lib/lineup';
import { competitorBriefing, pricingBriefing, SYSTEM } from '@/lib/prompts';
import { competitorSchema, pricingSchema } from '@/lib/schemas';
import type { CallLog, CompetitorDecision, MorningResult, Prices, PricingDecision, Units, Yesterday } from '@/lib/types';
import { usageFromCalls } from '@/lib/usage';
import { stepAttempt } from '@/lib/step-meta';

export type MorningInput = {
  runId: string;
  day: number;
  days: number;
  seed: number;
  sellerBox: string;
  cash: number;
  yesterday: Yesterday | null;
  regularMemory: string;
};

function repairText(problems: string[], previous: unknown): string {
  return `

Your previous reply was rejected by the harness:
${problems.map((p) => `- ${p}`).join('\n')}
Your previous reply was: ${previous ? JSON.stringify(previous) : '(not in the required format)'}
Reply again and fix the problem.`;
}

function normalizePlan(p: PricingPlan): PricingPlan {
  const out = {} as PricingPlan;
  for (const id of ITEM_IDS) {
    const x = p[id];
    out[id] = { price: round2(x.price), stock: x.stock, floor: round2(x.floor) };
  }
  return out;
}

function planToDecision(plan: PricingPlan, note: string, source: PricingDecision['source'], checks: string[]): PricingDecision {
  const prices = {} as Prices;
  const floors = {} as Prices;
  const stock = {} as Units;
  for (const id of ITEM_IDS) {
    prices[id] = plan[id].price;
    floors[id] = plan[id].floor;
    stock[id] = Math.round(plan[id].stock);
  }
  return { prices, floors, stock, note, source, checks };
}

function fallbackPricing(y: Yesterday | null, cash: number, checks: string[]): PricingDecision {
  const prices = {} as Prices;
  const floors = {} as Prices;
  let stock = {} as Units;
  for (const id of ITEM_IDS) {
    prices[id] = y ? y.pricing.prices[id] : MENU[id].usualPrice;
    floors[id] = y ? y.pricing.floors[id] : round2(MENU[id].usualPrice * DEFAULT_FLOOR_FRACTION);
    stock[id] = y ? y.pricing.stock[id] : MENU[id].usualStock;
  }
  stock = fitStockToCash(stock, cash);
  return {
    prices,
    floors,
    stock,
    note: `Harness fallback: ${y ? "yesterday's" : 'the usual'} prices, floors and stock, scaled to fit cash.`,
    source: 'fallback',
    checks,
  };
}

async function decidePricing(input: MorningInput, briefing: string, calls: CallLog[]): Promise<PricingDecision> {
  const ask = (extra: string, repair: boolean) =>
    callAgent({ runId: input.runId, role: 'pricing', system: SYSTEM.pricing, prompt: briefing + extra, schema: pricingSchema, repair });
  const first = await ask('', false);
  calls.push(first.log);
  let plan = first.output ? normalizePlan(first.output) : null;
  let problems = plan ? checkPricing(plan, input.cash) : [first.schemaError ?? 'The reply did not match the required format.'];
  if (plan && !problems.length) return planToDecision(plan, first.output!.note, 'agent', []);
  const checks = [...problems];

  const second = await ask(repairText(problems, first.output), true);
  calls.push(second.log);
  plan = second.output ? normalizePlan(second.output) : null;
  problems = plan ? checkPricing(plan, input.cash) : [second.schemaError ?? 'The reply did not match the required format.'];
  checks.push(...problems.map((p) => `repair: ${p}`));
  if (plan && !problems.length) return planToDecision(plan, second.output!.note, 'repaired', checks);
  return fallbackPricing(input.yesterday, input.cash, checks);
}

async function decideCompetitor(input: MorningInput, id: CompetitorId, briefing: string, calls: CallLog[]): Promise<CompetitorDecision> {
  const ask = (extra: string, repair: boolean) =>
    callAgent({ runId: input.runId, role: 'competitor', system: SYSTEM.competitor(id), prompt: briefing + extra, schema: competitorSchema, repair });
  const toPrices = (o: { taco: number; burrito: number; drink: number }): Prices => ({
    taco: round2(o.taco),
    burrito: round2(o.burrito),
    drink: round2(o.drink),
  });
  const first = await ask('', false);
  calls.push(first.log);
  let problems = first.output ? checkCompetitor(toPrices(first.output)) : [first.schemaError ?? 'The reply did not match the required format.'];
  if (first.output && !problems.length) return { prices: toPrices(first.output), note: first.output.note, source: 'agent', checks: [] };
  const checks = [...problems];

  const second = await ask(repairText(problems, first.output), true);
  calls.push(second.log);
  problems = second.output ? checkCompetitor(toPrices(second.output)) : [second.schemaError ?? 'The reply did not match the required format.'];
  checks.push(...problems.map((p) => `repair: ${p}`));
  if (second.output && !problems.length) return { prices: toPrices(second.output), note: second.output.note, source: 'repaired', checks };
  const prev = input.yesterday?.competitorPrices[id];
  return {
    prices: prev ?? { ...STALLS[id].day1Prices },
    note: `Harness fallback: ${prev ? "yesterday's" : 'usual day-1'} prices.`,
    source: 'fallback',
    checks,
  };
}

/** Morning: pricing and both competitors at once, checks, buy stock, build the lineup. */
export async function morning(input: MorningInput): Promise<MorningResult> {
  'use step';
  const attempt = stepAttempt();
  const { day, days, yesterday } = input;
  const briefings = {
    pricing: pricingBriefing({ sellerBox: input.sellerBox, day, days, cash: input.cash, yesterday }),
    competitors: {
      discounter: competitorBriefing('discounter', day, days, yesterday),
      premium: competitorBriefing('premium', day, days, yesterday),
    },
  };
  const pricingCalls: CallLog[] = [];
  const compCalls: Record<CompetitorId, CallLog[]> = { discounter: [], premium: [] };
  const [pricing, discounter, premium] = await Promise.all([
    decidePricing(input, briefings.pricing, pricingCalls),
    decideCompetitor(input, 'discounter', briefings.competitors.discounter, compCalls.discounter),
    decideCompetitor(input, 'premium', briefings.competitors.premium, compCalls.premium),
  ]);
  const stockCost = round2(ITEM_IDS.reduce((s, id) => s + pricing.stock[id] * MENU[id].unitCost, 0));
  const calls = [...pricingCalls, ...COMPETITOR_IDS.flatMap((c) => compCalls[c])];
  return {
    day,
    pricing,
    competitors: { discounter, premium },
    briefings,
    stockCost,
    lineup: buildLineup(input.seed, day, input.regularMemory),
    calls,
    usage: usageFromCalls(calls),
    stepAttempt: attempt,
  };
}
