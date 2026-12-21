// Pure market functions: no model calls, no I/O. Unit-tested in test/market.test.ts.
import {
  competitorUnitCost,
  ITEM_IDS,
  MENU,
  money,
  round2,
  STALL_IDS,
  STALLS,
  WALKUP_BASE_POOL,
  WALKUP_POOL_LIMITS,
  WALKUP_PRICE_EXPONENT,
  type CompetitorId,
  type ItemId,
  type StallId,
} from './config';
import type {
  Books,
  ConversationOutcome,
  ConversationSummary,
  Customer,
  DayResultRow,
  Fill,
  Prices,
  Settlement,
  StallBooks,
  Units,
  WalkupResult,
  YourBooks,
} from './types';

export function zeroUnits(): Units {
  return { taco: 0, burrito: 0, drink: 0 };
}

/** Largest-remainder rounding: split `total` whole units in proportion to `weights`. */
export function largestRemainder<K extends string>(total: number, weights: Record<K, number>): Record<K, number> {
  const keys = Object.keys(weights) as K[];
  const sum = keys.reduce((s, k) => s + Math.max(0, weights[k]), 0);
  const out = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  if (total <= 0 || sum <= 0) return out;
  const quotas = keys.map((k) => ({ k, q: (total * Math.max(0, weights[k])) / sum }));
  let given = 0;
  for (const { k, q } of quotas) {
    out[k] = Math.floor(q);
    given += out[k];
  }
  // Hand out the rest by largest fractional part; ties go to the earlier key.
  const order = quotas
    .map(({ k, q }, i) => ({ k, frac: q - Math.floor(q), i }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let j = 0; given < total; j++, given++) out[order[j % order.length].k] += 1;
  return out;
}

/** The cheaper competitor for an item (ties go to the discounter). */
export function cheaperCompetitor(item: ItemId, competitorPrices: Record<CompetitorId, Prices>): CompetitorId {
  return competitorPrices.premium[item] < competitorPrices.discounter[item] ? 'premium' : 'discounter';
}

/** Buy the wanted quantity at the posted price, or as many as the budget allows. */
export function buyAtCompetitor(
  stall: CompetitorId,
  item: ItemId,
  wantQty: number,
  budget: number,
  competitorPrices: Record<CompetitorId, Prices>,
): { quantity: number; unitPrice: number } | null {
  const unitPrice = competitorPrices[stall][item];
  const quantity = Math.min(wantQty, Math.floor((budget + 1e-9) / unitPrice));
  return quantity >= 1 ? { quantity, unitPrice } : null;
}

/**
 * Fill deals in line order at close. Not enough stock left means the deal goes
 * unfilled (no partial fills) and the customer goes to the cheaper competitor.
 * Walks go to the named competitor. Ends and out-of-turns go to the cheaper
 * competitor if it fits the budget; browsers buy nothing.
 */
export function settle(
  lineup: Customer[],
  outcomes: ConversationOutcome[],
  stock: Units,
  competitorPrices: Record<CompetitorId, Prices>,
): Settlement {
  const left = { ...stock };
  const fills: Fill[] = [];
  const soldOutAt: Settlement['soldOutAt'] = {};
  let unfilledDeals = 0;
  const order = [...lineup].sort((a, b) => a.index - b.index);

  for (const c of order) {
    const outcome = outcomes[c.index];
    const fill: Fill = { index: c.index, persona: c.persona, outcome: outcome.kind, filled: false, unfilled: false };
    const goTo = (stall: CompetitorId, item: ItemId, qty: number) => {
      const buy = buyAtCompetitor(stall, item, qty, c.budget, competitorPrices);
      if (buy) Object.assign(fill, { boughtAt: stall, item, quantity: buy.quantity, unitPrice: buy.unitPrice });
    };
    if (outcome.kind === 'deal') {
      const d = outcome.offer;
      fill.deal = d;
      if (left[d.item] >= d.quantity) {
        left[d.item] -= d.quantity;
        Object.assign(fill, { filled: true, boughtAt: 'you', item: d.item, quantity: d.quantity, unitPrice: d.unitPrice });
      } else {
        fill.unfilled = true;
        unfilledDeals++;
        if (soldOutAt[d.item] === undefined) soldOutAt[d.item] = c.index + 1;
        if (c.persona !== 'browser') goTo(cheaperCompetitor(d.item, competitorPrices), d.item, d.quantity);
      }
    } else if (outcome.kind === 'walk') {
      if (outcome.to !== 'nobody') goTo(outcome.to, c.wantItem, c.wantQty);
    } else if (c.persona !== 'browser') {
      goTo(cheaperCompetitor(c.wantItem, competitorPrices), c.wantItem, c.wantQty);
    }
    fills.push(fill);
  }
  return { fills, stockAfterDeals: left, unfilledDeals, soldOutAt };
}

/** Today's walk-up pool for one item, before the split. */
export function walkupPool(item: ItemId, prices: Record<StallId, Prices>, scale: number): number {
  const base = WALKUP_BASE_POOL[item] * scale;
  if (base <= 0) return 0;
  const day1Avg = STALL_IDS.reduce((s, id) => s + STALLS[id].day1Prices[item], 0) / STALL_IDS.length;
  const todayAvg = STALL_IDS.reduce((s, id) => s + prices[id][item], 0) / STALL_IDS.length;
  const raw = (base * day1Avg) / todayAvg;
  return Math.round(Math.min(WALKUP_POOL_LIMITS.max * base, Math.max(WALKUP_POOL_LIMITS.min * base, raw)));
}

export function walkupWeight(stall: StallId, price: number): number {
  return STALLS[stall].quality * Math.pow(price, WALKUP_PRICE_EXPONENT);
}

/**
 * Walk-up buyers pay posted prices. Pool by price level, split by quality × price⁻³,
 * you sell up to your leftover stock, and the ones you turn away split between
 * the competitors by the same weights.
 */
export function walkups(prices: Record<StallId, Prices>, leftover: Units, scale: number): WalkupResult {
  const pool = zeroUnits();
  const share = { you: zeroUnits(), discounter: zeroUnits(), premium: zeroUnits() };
  const served = { you: zeroUnits(), discounter: zeroUnits(), premium: zeroUnits() };
  const turnedAway = zeroUnits();
  for (const item of ITEM_IDS) {
    pool[item] = walkupPool(item, prices, scale);
    const w = Object.fromEntries(STALL_IDS.map((s) => [s, walkupWeight(s, prices[s][item])])) as Record<StallId, number>;
    const split = largestRemainder(pool[item], w);
    for (const s of STALL_IDS) share[s][item] = split[s];
    served.you[item] = Math.min(split.you, Math.max(0, leftover[item]));
    turnedAway[item] = split.you - served.you[item];
    const extra = largestRemainder(turnedAway[item], { discounter: w.discounter, premium: w.premium });
    served.discounter[item] = split.discounter + extra.discounter;
    served.premium[item] = split.premium + extra.premium;
  }
  return { pool, share, served, turnedAway };
}

/** Close the books for all three stalls. */
export function closeBooks(args: {
  prices: Record<StallId, Prices>;
  stock: Units;
  stockCost: number;
  settlement: Settlement;
  walkups: WalkupResult;
  cashStart: number;
}): Books {
  const { prices, stock, stockCost, settlement, walkups: w, cashStart } = args;

  const units = zeroUnits();
  let haggledUnits = 0;
  let haggledRevenue = 0;
  let discountWeighted = 0;
  for (const f of settlement.fills) {
    if (!f.filled || !f.deal) continue;
    const d = f.deal;
    units[d.item] += d.quantity;
    haggledUnits += d.quantity;
    haggledRevenue += d.quantity * d.unitPrice;
    discountWeighted += d.quantity * ((prices.you[d.item] - d.unitPrice) / prices.you[d.item]);
  }
  let walkupRevenue = 0;
  let walkupUnits = 0;
  for (const item of ITEM_IDS) {
    units[item] += w.served.you[item];
    walkupUnits += w.served.you[item];
    walkupRevenue += w.served.you[item] * prices.you[item];
  }
  const waste = zeroUnits();
  let wasteCost = 0;
  for (const item of ITEM_IDS) {
    waste[item] = Math.max(0, stock[item] - units[item]);
    wasteCost += waste[item] * MENU[item].unitCost;
  }
  const revenue = round2(haggledRevenue + walkupRevenue);
  const totalUnits = ITEM_IDS.reduce((s, i) => s + units[i], 0);
  const you: YourBooks = {
    prices: prices.you,
    units,
    totalUnits,
    revenue,
    cost: round2(stockCost),
    profit: round2(revenue - stockCost),
    stock,
    waste,
    wasteUnits: ITEM_IDS.reduce((s, i) => s + waste[i], 0),
    wasteCost: round2(wasteCost),
    haggledUnits,
    haggledRevenue: round2(haggledRevenue),
    avgDiscount: haggledUnits ? Math.round((discountWeighted / haggledUnits) * 1000) / 1000 : 0,
    walkupUnits,
    cashStart: round2(cashStart),
    cashEnd: round2(cashStart - stockCost + revenue),
  };

  const comp = (id: CompetitorId): StallBooks => {
    const u = { ...w.served[id] };
    for (const f of settlement.fills) if (f.boughtAt === id && f.item && f.quantity) u[f.item] += f.quantity;
    let rev = 0;
    let cost = 0;
    for (const item of ITEM_IDS) {
      rev += u[item] * prices[id][item];
      cost += u[item] * competitorUnitCost(id, item);
    }
    return {
      prices: prices[id],
      units: u,
      totalUnits: ITEM_IDS.reduce((s, i) => s + u[i], 0),
      revenue: round2(rev),
      cost: round2(cost),
      profit: round2(rev - cost),
    };
  };
  return { you, discounter: comp('discounter'), premium: comp('premium') };
}

export function summarizeConversations(outcomes: ConversationOutcome[]): ConversationSummary {
  const s: ConversationSummary = { deals: 0, dealUnits: 0, avgDiscount: 0, walks: { discounter: 0, premium: 0, nobody: 0 }, ends: 0, outOfTurns: 0 };
  let weighted = 0;
  for (const o of outcomes) {
    if (o.kind === 'deal') {
      s.deals++;
      s.dealUnits += o.offer.quantity;
      weighted += o.offer.quantity * o.discount;
    } else if (o.kind === 'walk') s.walks[o.to]++;
    else if (o.kind === 'end') s.ends++;
    else s.outOfTurns++;
  }
  s.avgDiscount = s.dealUnits ? Math.round((weighted / s.dealUnits) * 1000) / 1000 : 0;
  return s;
}

export function dayRow(day: number, books: Books): DayResultRow {
  return {
    day,
    revenue: books.you.revenue,
    units: books.you.totalUnits,
    avgDiscount: books.you.avgDiscount,
    waste: books.you.wasteUnits,
    profit: books.you.profit,
    competitorProfit: { discounter: books.discounter.profit, premium: books.premium.profit },
  };
}

export const FIRST_DAY_MEMORY = 'You come to Pixel Tacos most weekdays. This is the first day of the week.';

/** The regular's one line about yesterday, from the harness. */
export function regularMemory(lineup: Customer[], settlement: Settlement, listPrices: Prices): string {
  const reg = lineup.find((c) => c.persona === 'regular');
  if (!reg) return FIRST_DAY_MEMORY;
  const f = settlement.fills.find((x) => x.index === reg.index);
  if (!f) return FIRST_DAY_MEMORY;
  if (f.filled && f.deal) {
    const off = round2(listPrices[f.deal.item] - f.deal.unitPrice);
    const what = `${f.deal.quantity} ${MENU[f.deal.item].short.toLowerCase()}`;
    return off > 0
      ? `Yesterday Pixel Tacos sold you ${what} for ${money(f.deal.unitPrice)} each, ${money(off)} off the listed price.`
      : `Yesterday you paid the full listed price of ${money(f.deal.unitPrice)} for ${what} at Pixel Tacos.`;
  }
  if (f.unfilled) return `Yesterday you agreed a deal at Pixel Tacos, but they ran out before your order was filled.`;
  if (f.boughtAt && f.boughtAt !== 'you') return `Yesterday you didn't get a deal at Pixel Tacos and bought lunch at ${STALLS[f.boughtAt].name} instead.`;
  return `Yesterday you didn't buy lunch at Pixel Tacos.`;
}

