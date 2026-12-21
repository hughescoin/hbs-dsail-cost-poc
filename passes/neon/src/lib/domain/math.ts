import {
  BASE_BACKGROUND_WALKINS,
  BEVERAGE_COOLER_CAP,
  BRATTLE_LOGIT_ALPHA,
  COMPETITORS,
  FIXED_DAILY_STALL_FEE,
  HOT_KITCHEN_PREP_CAP,
  LOGIT_PRICE_SENSITIVITY,
  MENU_CATALOG,
  PERSONA_PROFILES,
} from './catalog';
import {
  HOT_KITCHEN_ITEM_IDS,
  MENU_ITEM_IDS,
  type CompetitorId,
  type CompetitorMenuDecision,
  type CustomerScenario,
  type DayMarketSignal,
  type MarketShareSnapshot,
  type MenuItemId,
  type NegotiationRecord,
  type OrderLine,
  type PriceMap,
  type RunDayRecord,
  type StockMap,
  type VendorAction,
} from './types';

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(value: number): string {
  const rounded = round2(value);
  const abs = Math.abs(rounded).toFixed(2);
  return rounded < 0 ? `-$${abs}` : `$${abs}`;
}

export function formatSignedCurrency(value: number): string {
  const rounded = round2(value);
  const abs = Math.abs(rounded).toFixed(2);
  if (rounded > 0) return `+$${abs}`;
  if (rounded < 0) return `-$${abs}`;
  return '$0.00';
}

export function formatPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '0.0%';
  return `${value.toFixed(digits)}%`;
}

export function clampPriceMap(
  raw: Partial<PriceMap>,
  bounds: Record<MenuItemId, { minPrice: number; maxPrice: number; baselinePrice: number }>,
  labelPrefix = 'Vendor',
): { prices: PriceMap; warnings: string[] } {
  const warnings: string[] = [];
  const prices = {} as PriceMap;
  for (const id of MENU_ITEM_IDS) {
    const spec = bounds[id];
    const candidate = Number(raw[id]);
    if (!Number.isFinite(candidate)) {
      prices[id] = spec.baselinePrice;
      warnings.push(`${labelPrefix} ${id} price missing; defaulted to ${formatCurrency(spec.baselinePrice)}.`);
      continue;
    }
    const rounded = round2(candidate);
    if (rounded < spec.minPrice) {
      prices[id] = spec.minPrice;
      warnings.push(`${labelPrefix} ${id} price ${formatCurrency(rounded)} clamped up to ${formatCurrency(spec.minPrice)}.`);
    } else if (rounded > spec.maxPrice) {
      prices[id] = spec.maxPrice;
      warnings.push(`${labelPrefix} ${id} price ${formatCurrency(rounded)} clamped down to ${formatCurrency(spec.maxPrice)}.`);
    } else {
      prices[id] = rounded;
    }
  }
  return { prices, warnings };
}

export function clampMorningPlan(
  rawPrices: Partial<PriceMap>,
  rawStock: Partial<StockMap>,
): { prices: PriceMap; stock: StockMap; warnings: string[] } {
  const priceResult = clampPriceMap(rawPrices, MENU_CATALOG, 'Brattle');
  const warnings = [...priceResult.warnings];
  const stock = {} as StockMap;

  for (const id of MENU_ITEM_IDS) {
    const spec = MENU_CATALOG[id];
    const rawVal = Number(rawStock[id]);
    if (!Number.isFinite(rawVal)) {
      stock[id] = Math.min(8, spec.maxDailyStock);
      warnings.push(`Brattle ${id} stock missing; defaulted to ${stock[id]}.`);
      continue;
    }
    const intVal = Math.round(rawVal);
    if (intVal < 0) {
      stock[id] = 0;
      warnings.push(`Brattle ${id} stock ${intVal} clamped to 0.`);
    } else if (intVal > spec.maxDailyStock) {
      stock[id] = spec.maxDailyStock;
      warnings.push(`Brattle ${id} stock ${intVal} clamped to max ${spec.maxDailyStock}.`);
    } else {
      stock[id] = intVal;
    }
  }

  // Enforce beverage cooler cap
  if (stock.yuzu_tea > BEVERAGE_COOLER_CAP) {
    warnings.push(`Brattle yuzu_tea stock ${stock.yuzu_tea} exceeded cooler cap ${BEVERAGE_COOLER_CAP}; clamped.`);
    stock.yuzu_tea = BEVERAGE_COOLER_CAP;
  }

  // Enforce 34-unit hot kitchen cap using proportional largest-remainder integer rounding
  const hotSum = HOT_KITCHEN_ITEM_IDS.reduce((s, id) => s + stock[id], 0);
  if (hotSum > HOT_KITCHEN_PREP_CAP) {
    const exact = HOT_KITCHEN_ITEM_IDS.map((id) => {
      const scaled = (stock[id] * HOT_KITCHEN_PREP_CAP) / hotSum;
      const floored = Math.floor(scaled);
      return { id, floored, remainder: scaled - floored };
    });
    let remaining = HOT_KITCHEN_PREP_CAP - exact.reduce((s, x) => s + x.floored, 0);
    const byRemainder = [...exact].sort((a, b) => b.remainder - a.remainder);
    for (const item of exact) {
      stock[item.id] = item.floored;
    }
    for (const item of byRemainder) {
      if (remaining <= 0) break;
      if (stock[item.id] < MENU_CATALOG[item.id].maxDailyStock) {
        stock[item.id] += 1;
        remaining -= 1;
      }
    }
    warnings.push(
      `Hot-kitchen prep total (${hotSum}) exceeded ${HOT_KITCHEN_PREP_CAP}-unit cap; proportionally scaled to ${HOT_KITCHEN_PREP_CAP}.`,
    );
  }

  return { prices: priceResult.prices, stock, warnings };
}

export function clampCompetitorPrices(
  competitorId: CompetitorId,
  rawPrices: Partial<PriceMap>,
): { prices: PriceMap; warnings: string[] } {
  const cat = COMPETITORS[competitorId];
  const bounds = {} as Record<
    MenuItemId,
    { minPrice: number; maxPrice: number; baselinePrice: number }
  >;
  for (const id of MENU_ITEM_IDS) {
    bounds[id] = {
      minPrice: cat.minPrices[id],
      maxPrice: cat.maxPrices[id],
      baselinePrice: cat.baselinePrices[id],
    };
  }
  return clampPriceMap(rawPrices, bounds, cat.name);
}

export function normalizeOrderLines(lines: OrderLine[] | undefined | null): OrderLine[] {
  if (!Array.isArray(lines)) return [];
  const merged = new Map<MenuItemId, number>();
  for (const line of lines) {
    if (!line || !MENU_ITEM_IDS.includes(line.itemId)) continue;
    const qty = Math.floor(Number(line.qty));
    if (!Number.isFinite(qty) || qty <= 0) continue;
    merged.set(line.itemId, (merged.get(line.itemId) ?? 0) + qty);
  }
  return MENU_ITEM_IDS.filter((id) => (merged.get(id) ?? 0) > 0).map((id) => ({
    itemId: id,
    qty: merged.get(id)!,
  }));
}

export function computeOrderListValue(order: OrderLine[], prices: PriceMap): number {
  return round2(order.reduce((sum, line) => sum + prices[line.itemId] * line.qty, 0));
}

export function computeOrderCogs(order: OrderLine[]): number {
  return round2(
    order.reduce((sum, line) => sum + MENU_CATALOG[line.itemId].unitCogs * line.qty, 0),
  );
}

export function computeOrderUnits(order: OrderLine[]): number {
  return order.reduce((sum, line) => sum + line.qty, 0);
}

export function computeBenchmarkMealIndex(prices: PriceMap): number {
  return round2(0.5 * prices.bao_set + 0.5 * prices.chili_noodles + prices.yuzu_tea);
}

export function hasSufficientStock(order: OrderLine[], remainingStock: StockMap): boolean {
  const normalized = normalizeOrderLines(order);
  if (normalized.length === 0) return false;
  return normalized.every((line) => line.qty <= (remainingStock[line.itemId] ?? 0));
}

export function isStockoutAffected(desiredBasket: OrderLine[], remainingStock: StockMap): boolean {
  return desiredBasket.some((line) => (remainingStock[line.itemId] ?? 0) < line.qty);
}

export function getTotalRemainingUnits(remainingStock: StockMap): number {
  return MENU_ITEM_IDS.reduce((sum, id) => sum + Math.max(0, remainingStock[id] ?? 0), 0);
}

export function clampOrderToStock(
  order: OrderLine[],
  remainingStock: StockMap,
): { clampedOrder: OrderLine[]; wasClamped: boolean } {
  const normalized = normalizeOrderLines(order);
  let wasClamped = false;
  const clamped: OrderLine[] = [];
  for (const line of normalized) {
    const avail = Math.max(0, Math.floor(remainingStock[line.itemId] ?? 0));
    if (avail < line.qty) {
      wasClamped = true;
    }
    const q = Math.min(line.qty, avail);
    if (q > 0) {
      clamped.push({ itemId: line.itemId, qty: q });
    }
  }
  return { clampedOrder: clamped, wasClamped };
}

/**
 * C1 Guardrail: Combo-aware, anti-stuffing customer WTP calculator.
 * - Desired items are valued up to desiredQty at private itemWtp.
 * - Unrequested sides/drinks (scallion_pancake, yuzu_tea) are valued up to +1 add-on unit
 *   at private itemWtp (enabling profitable combo upsells!).
 * - Unrequested mains are valued ONLY as 1-for-1 substitutions for missing desired mains,
 *   capped at the customer's total original main count (preventing order stuffing).
 */
export function computeOfferWtp(customer: CustomerScenario, rawOrder: OrderLine[]): number {
  const order = normalizeOrderLines(rawOrder);
  if (order.length === 0) return 0;

  const desiredByItem: Record<MenuItemId, number> = {
    bao_set: 0,
    chili_noodles: 0,
    scallion_pancake: 0,
    yuzu_tea: 0,
  };
  for (const line of customer.desiredBasket) {
    desiredByItem[line.itemId] += line.qty;
  }

  const desiredTotalMains = desiredByItem.bao_set + desiredByItem.chili_noodles;
  const offerByItem: Record<MenuItemId, number> = {
    bao_set: 0,
    chili_noodles: 0,
    scallion_pancake: 0,
    yuzu_tea: 0,
  };
  for (const line of order) {
    offerByItem[line.itemId] += line.qty;
  }

  let totalWtp = 0;

  // Value desired mains first, then allow 1-for-1 main substitution up to desiredTotalMains
  const directBao = Math.min(offerByItem.bao_set, desiredByItem.bao_set);
  const directNoodles = Math.min(offerByItem.chili_noodles, desiredByItem.chili_noodles);
  totalWtp += directBao * customer.itemWtp.bao_set;
  totalWtp += directNoodles * customer.itemWtp.chili_noodles;

  let remainingMainSlots = Math.max(0, desiredTotalMains - (directBao + directNoodles));
  const extraBao = Math.max(0, offerByItem.bao_set - directBao);
  const extraNoodles = Math.max(0, offerByItem.chili_noodles - directNoodles);

  if (remainingMainSlots > 0 && extraBao > 0) {
    const subBao = Math.min(extraBao, remainingMainSlots);
    // Slight 5% substitution discount compared to first-choice main
    totalWtp += subBao * customer.itemWtp.bao_set * 0.95;
    remainingMainSlots -= subBao;
  }
  if (remainingMainSlots > 0 && extraNoodles > 0) {
    const subNoodles = Math.min(extraNoodles, remainingMainSlots);
    totalWtp += subNoodles * customer.itemWtp.chili_noodles * 0.95;
    remainingMainSlots -= subNoodles;
  }

  // Value sides and beverages: desired qty + up to 1 combo add-on unit each
  for (const addonId of ['scallion_pancake', 'yuzu_tea'] as const) {
    const desiredQty = desiredByItem[addonId];
    const offeredQty = offerByItem[addonId];
    const directQty = Math.min(offeredQty, desiredQty);
    const addonQty = Math.min(Math.max(0, offeredQty - directQty), 1);
    totalWtp += directQty * customer.itemWtp[addonId];
    // Combo add-on valued at 90% of itemWtp (still attractive when bundled!)
    totalWtp += addonQty * customer.itemWtp[addonId] * 0.9;
  }

  return round2(totalWtp);
}

export function computeAllowedCustomerTotal(
  customer: CustomerScenario,
  rawOrder: OrderLine[],
): number {
  const offerWtp = computeOfferWtp(customer, rawOrder);
  if (offerWtp <= 0) return 0;
  const profile = PERSONA_PROFILES[customer.personaId];
  return round2(Math.min(offerWtp, customer.maxBudgetUsd) + profile.impulseToleranceUsd);
}

export interface NormalizedVendorOfferResult {
  order: OrderLine[];
  totalUsd: number | null;
  stockoutWalkaway: boolean;
  notes: string[];
}

/**
 * C2 Guardrail: Canonicalizes vendor OFFER / HOLD_PRICE against live stock and list price cap (<= 1.00 * listValue).
 */
export function validateAndNormalizeVendorOffer(params: {
  action: VendorAction;
  rawOrder: OrderLine[];
  rawTotalUsd: number | null;
  fallbackCustomerOrder: OrderLine[];
  remainingStock: StockMap;
  vendorPrices: PriceMap;
}): NormalizedVendorOfferResult {
  const notes: string[] = [];
  const {
    action,
    rawOrder,
    rawTotalUsd,
    fallbackCustomerOrder,
    remainingStock,
    vendorPrices,
  } = params;

  if (action === 'WALK_AWAY') {
    return { order: [], totalUsd: null, stockoutWalkaway: false, notes };
  }

  let baseOrder = normalizeOrderLines(rawOrder);
  if (baseOrder.length === 0) {
    baseOrder = normalizeOrderLines(fallbackCustomerOrder);
    if (baseOrder.length > 0 && action === 'HOLD_PRICE') {
      notes.push('HOLD_PRICE defaulted to customer requested order.');
    }
  }

  const originalListValue = computeOrderListValue(baseOrder, vendorPrices);
  const { clampedOrder, wasClamped } = clampOrderToStock(baseOrder, remainingStock);

  if (clampedOrder.length === 0) {
    notes.push('All proposed items are out of stock; converted to STOCKOUT walkaway.');
    return { order: [], totalUsd: null, stockoutWalkaway: true, notes };
  }

  const clampedListValue = computeOrderListValue(clampedOrder, vendorPrices);

  if (action === 'HOLD_PRICE') {
    if (wasClamped) {
      notes.push(`HOLD_PRICE order clamped to available stock (${formatCurrency(clampedListValue)} list).`);
    }
    return {
      order: clampedOrder,
      totalUsd: clampedListValue,
      stockoutWalkaway: false,
      notes,
    };
  }

  // OFFER or ACCEPT_CUSTOMER_PROPOSAL
  let candidateTotal =
    rawTotalUsd !== null && Number.isFinite(rawTotalUsd) && rawTotalUsd > 0
      ? round2(rawTotalUsd)
      : clampedListValue;

  if (wasClamped && originalListValue > 0) {
    const scaled = round2((candidateTotal * clampedListValue) / originalListValue);
    notes.push(
      `Vendor order exceeded remaining stock; clamped and scaled total from ${formatCurrency(candidateTotal)} to ${formatCurrency(scaled)}.`,
    );
    candidateTotal = scaled;
  }

  if (candidateTotal > clampedListValue) {
    notes.push(
      `Vendor price ${formatCurrency(candidateTotal)} exceeded list value ${formatCurrency(clampedListValue)}; capped at list price.`,
    );
    candidateTotal = clampedListValue;
  }

  if (candidateTotal <= 0) {
    candidateTotal = clampedListValue;
    notes.push(`Non-positive vendor total reset to list value ${formatCurrency(clampedListValue)}.`);
  }

  return {
    order: clampedOrder,
    totalUsd: candidateTotal,
    stockoutWalkaway: false,
    notes,
  };
}

export function computeRemainingInventoryFromDeals(
  openingStock: StockMap,
  completedDeals: Array<{ acceptedOrder: OrderLine[] }>,
): StockMap {
  const remaining: StockMap = { ...openingStock };
  for (const deal of completedDeals) {
    for (const line of deal.acceptedOrder) {
      remaining[line.itemId] = Math.max(0, remaining[line.itemId] - line.qty);
    }
  }
  return remaining;
}

export function computeRivalDefection(
  customer: CustomerScenario,
  competitorMenus: CompetitorMenuDecision[],
): { defectedTo: CompetitorId | 'none'; rivalRevenue: number } {
  const profile = PERSONA_PROFILES[customer.personaId];
  const basketWtp = computeOfferWtp(customer, customer.desiredBasket);

  let bestRival: CompetitorId | 'none' = 'none';
  let bestUtility = -Infinity;
  let bestRevenue = 0;

  for (const rival of competitorMenus) {
    const rivalPrice = computeOrderListValue(customer.desiredBasket, rival.prices);
    const affinity = profile.brandAffinityVsRivals[rival.competitorId];
    const utility = basketWtp + affinity - rivalPrice;
    if (utility >= 0 && utility > bestUtility) {
      bestUtility = utility;
      bestRival = rival.competitorId;
      bestRevenue = rivalPrice;
    }
  }

  return { defectedTo: bestRival, rivalRevenue: round2(bestRevenue) };
}

export function computeDailyMarketShares(params: {
  signal: DayMarketSignal;
  vendorPrices: PriceMap;
  dailyAvgDiscountPct: number;
  competitorMenus: CompetitorMenuDecision[];
  negotiations: NegotiationRecord[];
}): MarketShareSnapshot {
  const { signal, vendorPrices, dailyAvgDiscountPct, competitorMenus, negotiations } = params;
  const squareBowl = competitorMenus.find((c) => c.competitorId === 'square_bowl');
  const gildedLadle = competitorMenus.find((c) => c.competitorId === 'gilded_ladle');

  const brattleBench = computeBenchmarkMealIndex(vendorPrices);
  const brattleRealized = round2(brattleBench * (1 - dailyAvgDiscountPct / 100));
  const sqBench = computeBenchmarkMealIndex(
    squareBowl?.prices ?? COMPETITORS.square_bowl.baselinePrices,
  );
  const glBench = computeBenchmarkMealIndex(
    gildedLadle?.prices ?? COMPETITORS.gilded_ladle.baselinePrices,
  );

  // 1. Direct negotiated revenue + walkaway defections
  let brattleRev = 0;
  let sqRev = 0;
  let glRev = 0;
  let defectionsToSquareBowl = 0;
  let defectionsToGildedLadle = 0;
  let defectionsNone = 0;

  for (const neg of negotiations) {
    if (neg.outcome === 'deal' && neg.finalTotal !== null) {
      brattleRev += neg.finalTotal;
    } else if (neg.outcome === 'walkaway' || neg.outcome === 'sold_out') {
      if (neg.defectedTo === 'square_bowl') {
        defectionsToSquareBowl += 1;
        sqRev += computeOrderListValue(
          neg.desiredBasket,
          squareBowl?.prices ?? COMPETITORS.square_bowl.baselinePrices,
        );
      } else if (neg.defectedTo === 'gilded_ladle') {
        defectionsToGildedLadle += 1;
        glRev += computeOrderListValue(
          neg.desiredBasket,
          gildedLadle?.prices ?? COMPETITORS.gilded_ladle.baselinePrices,
        );
      } else {
        defectionsNone += 1;
      }
    }
  }

  // 2. Background plaza walk-in demand (multinomial logit, affects share ONLY, never Brattle P&L)
  const walkInMeals = Math.round(BASE_BACKGROUND_WALKINS * signal.trafficMultiplier);
  const uBrattle = BRATTLE_LOGIT_ALPHA - LOGIT_PRICE_SENSITIVITY * brattleBench;
  const uSq = COMPETITORS.square_bowl.logitAlpha - LOGIT_PRICE_SENSITIVITY * sqBench;
  const uGl = COMPETITORS.gilded_ladle.logitAlpha - LOGIT_PRICE_SENSITIVITY * glBench;
  const maxU = Math.max(uBrattle, uSq, uGl);
  const expB = Math.exp(uBrattle - maxU);
  const expS = Math.exp(uSq - maxU);
  const expG = Math.exp(uGl - maxU);
  const denom = expB + expS + expG;

  brattleRev += walkInMeals * (expB / denom) * brattleBench;
  sqRev += walkInMeals * (expS / denom) * sqBench;
  glRev += walkInMeals * (expG / denom) * glBench;

  const totalPlazaRev = brattleRev + sqRev + glRev;
  if (totalPlazaRev <= 0) {
    return {
      brattleSharePct: 33.4,
      squareBowlSharePct: 33.3,
      gildedLadleSharePct: 33.3,
      brattleBenchmarkPrice: brattleBench,
      brattleRealizedPrice: brattleRealized,
      squareBowlBenchmarkPrice: sqBench,
      gildedLadleBenchmarkPrice: glBench,
      defectionsToSquareBowl,
      defectionsToGildedLadle,
      defectionsNone,
    };
  }

  const brattleSharePct = Math.round((brattleRev / totalPlazaRev) * 1000) / 10;
  const squareBowlSharePct = Math.round((sqRev / totalPlazaRev) * 1000) / 10;
  const gildedLadleSharePct = round2(100 - brattleSharePct - squareBowlSharePct);

  return {
    brattleSharePct,
    squareBowlSharePct,
    gildedLadleSharePct: Math.round(gildedLadleSharePct * 10) / 10,
    brattleBenchmarkPrice: brattleBench,
    brattleRealizedPrice: brattleRealized,
    squareBowlBenchmarkPrice: sqBench,
    gildedLadleBenchmarkPrice: glBench,
    defectionsToSquareBowl,
    defectionsToGildedLadle,
    defectionsNone,
  };
}

export interface DailyFinancials {
  remainingInventory: StockMap;
  revenue: number;
  listRevenue: number;
  discountUsd: number;
  avgDiscountPct: number;
  soldCogs: number;
  spoilageCost: number;
  totalFoodCost: number;
  fixedFee: number;
  grossProfit: number;
  netProfit: number;
  unitsStocked: number;
  unitsSold: number;
  unitsSpoiled: number;
  sellThroughPct: number;
  dealsClosed: number;
  walkaways: number;
  soldOutCount: number;
  stockoutAffectedCustomers: number;
  closeRatePct: number;
}

export function computeDailyFinancials(
  openingStock: StockMap,
  negotiations: NegotiationRecord[],
): DailyFinancials {
  const closedDeals = negotiations.filter((n) => n.outcome === 'deal');
  const remainingInventory = computeRemainingInventoryFromDeals(openingStock, closedDeals);

  let revenue = 0;
  let listRevenue = 0;
  let soldCogs = 0;
  let unitsSold = 0;

  for (const deal of closedDeals) {
    revenue += deal.finalTotal ?? 0;
    listRevenue += deal.listValue;
    soldCogs += deal.soldCogs;
    unitsSold += deal.unitsSold;
  }

  revenue = round2(revenue);
  listRevenue = round2(listRevenue);
  soldCogs = round2(soldCogs);

  const discountUsd = round2(Math.max(0, listRevenue - revenue));
  const avgDiscountPct = listRevenue > 0 ? round2((discountUsd / listRevenue) * 100) : 0;

  let unitsStocked = 0;
  let unitsSpoiled = 0;
  let spoilageCost = 0;

  for (const id of MENU_ITEM_IDS) {
    const stocked = openingStock[id] ?? 0;
    const unsold = remainingInventory[id] ?? 0;
    unitsStocked += stocked;
    unitsSpoiled += unsold;
    const spec = MENU_CATALOG[id];
    spoilageCost += unsold * (spec.unitCogs - spec.salvageValue);
  }
  spoilageCost = round2(spoilageCost);

  const totalFoodCost = round2(soldCogs + spoilageCost);
  const grossProfit = round2(revenue - totalFoodCost);
  const netProfit = round2(grossProfit - FIXED_DAILY_STALL_FEE);
  const sellThroughPct = unitsStocked > 0 ? round2((unitsSold / unitsStocked) * 100) : 0;

  const dealsClosed = closedDeals.length;
  const walkaways = negotiations.filter((n) => n.outcome === 'walkaway').length;
  const soldOutCount = negotiations.filter((n) => n.outcome === 'sold_out').length;
  const stockoutAffectedCustomers = negotiations.filter((n) => n.stockoutAffected).length;
  const attempted = negotiations.filter((n) => n.outcome !== 'in_progress').length;
  const closeRatePct = attempted > 0 ? round2((dealsClosed / attempted) * 100) : 0;

  return {
    remainingInventory,
    revenue,
    listRevenue,
    discountUsd,
    avgDiscountPct,
    soldCogs,
    spoilageCost,
    totalFoodCost,
    fixedFee: FIXED_DAILY_STALL_FEE,
    grossProfit,
    netProfit,
    unitsStocked,
    unitsSold,
    unitsSpoiled,
    sellThroughPct,
    dealsClosed,
    walkaways,
    soldOutCount,
    stockoutAffectedCustomers,
    closeRatePct,
  };
}

export interface RunAggregates {
  totalRevenue: number;
  totalListRevenue: number;
  totalDiscountUsd: number;
  totalSoldCogs: number;
  totalSpoilageCost: number;
  totalFoodCost: number;
  totalFixedFees: number;
  totalGrossProfit: number;
  totalNetProfit: number;
  totalUnitsStocked: number;
  totalUnitsSold: number;
  totalUnitsSpoiled: number;
  sellThroughPct: number;
  avgDiscountPct: number;
  dealsClosed: number;
  walkaways: number;
  closeRatePct: number;
}

export function computeRunAggregates(days: RunDayRecord[]): RunAggregates {
  const countedDays = days.filter((d) => d.status === 'completed' || d.status === 'halted' || d.dealsClosed > 0 || d.walkaways > 0);
  let totalRevenue = 0;
  let totalListRevenue = 0;
  let totalSoldCogs = 0;
  let totalSpoilageCost = 0;
  let totalFixedFees = 0;
  let totalUnitsStocked = 0;
  let totalUnitsSold = 0;
  let totalUnitsSpoiled = 0;
  let dealsClosed = 0;
  let walkaways = 0;
  let soldOutCount = 0;

  for (const d of countedDays) {
    totalRevenue += d.revenue;
    totalListRevenue += d.listRevenue;
    totalSoldCogs += d.soldCogs;
    totalSpoilageCost += d.spoilageCost;
    // Charge fixed fee only for days that completed (or ran setup)
    totalFixedFees += d.status === 'completed' ? d.fixedFee : 0;
    totalUnitsStocked += d.unitsStocked;
    totalUnitsSold += d.unitsSold;
    totalUnitsSpoiled += d.unitsSpoiled;
    dealsClosed += d.dealsClosed;
    walkaways += d.walkaways;
    soldOutCount += d.soldOutCount;
  }

  totalRevenue = round2(totalRevenue);
  totalListRevenue = round2(totalListRevenue);
  totalSoldCogs = round2(totalSoldCogs);
  totalSpoilageCost = round2(totalSpoilageCost);
  totalFixedFees = round2(totalFixedFees);

  const totalDiscountUsd = round2(Math.max(0, totalListRevenue - totalRevenue));
  const avgDiscountPct =
    totalListRevenue > 0 ? round2((totalDiscountUsd / totalListRevenue) * 100) : 0;
  const totalFoodCost = round2(totalSoldCogs + totalSpoilageCost);
  const totalGrossProfit = round2(totalRevenue - totalFoodCost);
  const totalNetProfit = round2(totalGrossProfit - totalFixedFees);
  const sellThroughPct =
    totalUnitsStocked > 0 ? round2((totalUnitsSold / totalUnitsStocked) * 100) : 0;
  const totalAttempts = dealsClosed + walkaways + soldOutCount;
  const closeRatePct =
    totalAttempts > 0 ? round2((dealsClosed / totalAttempts) * 100) : 0;

  return {
    totalRevenue,
    totalListRevenue,
    totalDiscountUsd,
    totalSoldCogs,
    totalSpoilageCost,
    totalFoodCost,
    totalFixedFees,
    totalGrossProfit,
    totalNetProfit,
    totalUnitsStocked,
    totalUnitsSold,
    totalUnitsSpoiled,
    sellThroughPct,
    avgDiscountPct,
    dealsClosed,
    walkaways,
    closeRatePct,
  };
}
