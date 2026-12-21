import { describe, expect, it } from 'vitest';
import {
  COMPETITORS,
  HOT_KITCHEN_PREP_CAP,
  MARKET_DAYS,
  MENU_CATALOG,
  getDayCustomerScenarios,
  getDayMarketSignal,
} from '@/lib/domain/catalog';
import { computeLineDiff } from '@/lib/domain/diff';
import {
  clampMorningPlan,
  computeAllowedCustomerTotal,
  computeBenchmarkMealIndex,
  computeDailyFinancials,
  computeDailyMarketShares,
  computeOfferWtp,
  computeOrderCogs,
  computeOrderListValue,
  computeRivalDefection,
  computeRunAggregates,
  formatCurrency,
  formatSignedCurrency,
  validateAndNormalizeVendorOffer,
} from '@/lib/domain/math';
import type {
  CompetitorMenuDecision,
  NegotiationRecord,
  PriceMap,
  RunDayRecord,
  StockMap,
} from '@/lib/domain/types';

const BASE_PRICES: PriceMap = {
  bao_set: 11.5,
  chili_noodles: 12.5,
  scallion_pancake: 5.5,
  yuzu_tea: 4.5,
};

describe('6-Day Deterministic Customer Schedule', () => {
  it('defines 6 days with 10 customers each (60 total)', () => {
    expect(MARKET_DAYS).toHaveLength(6);
    for (const day of MARKET_DAYS) {
      const slots = getDayCustomerScenarios(day.dayNumber);
      expect(slots).toHaveLength(10);
      expect(slots[0].slotWindow).toBe('early');
      expect(slots[3].slotWindow).toBe('peak');
      expect(slots[9].slotWindow).toBe('late');
    }
  });

  it('scales hot-kitchen demand monotonically with trafficMultiplier (M2)', () => {
    const hotDemandByDay = MARKET_DAYS.map((day) => {
      const slots = getDayCustomerScenarios(day.dayNumber);
      const hotUnits = slots.reduce(
        (sum, s) =>
          sum +
          s.desiredBasket
            .filter((b) => MENU_CATALOG[b.itemId].isHotKitchen)
            .reduce((acc, b) => acc + b.qty, 0),
        0,
      );
      return { day: day.dayNumber, mult: day.trafficMultiplier, hotUnits };
    });

    const day2 = hotDemandByDay.find((d) => d.day === 2)!; // 0.70x
    const day1 = hotDemandByDay.find((d) => d.day === 1)!; // 1.00x
    const day5 = hotDemandByDay.find((d) => d.day === 5)!; // 1.20x
    const day6 = hotDemandByDay.find((d) => d.day === 6)!; // 1.25x
    const day3 = hotDemandByDay.find((d) => d.day === 3)!; // 1.35x

    expect(day2.hotUnits).toBeLessThan(day1.hotUnits);
    expect(day1.hotUnits).toBeLessThan(day5.hotUnits);
    expect(day5.hotUnits).toBeLessThan(day6.hotUnits);
    expect(day6.hotUnits).toBeLessThan(day3.hotUnits);
    expect(day3.hotUnits).toBeGreaterThan(HOT_KITCHEN_PREP_CAP);
  });
});

describe('Morning Pricing & Capacity Clamping', () => {
  it('enforces price bounds, cooler cap, and 34-unit hot-kitchen proportional scaling', () => {
    const result = clampMorningPlan(
      {
        bao_set: 2.0, // below min 6
        chili_noodles: 25.0, // above max 19
        scallion_pancake: 5.556,
        yuzu_tea: 4.5,
      },
      {
        bao_set: 16,
        chili_noodles: 14,
        scallion_pancake: 14, // hot sum = 44 > 34
        yuzu_tea: 25, // > 18
      },
    );

    expect(result.prices.bao_set).toBe(6.0);
    expect(result.prices.chili_noodles).toBe(19.0);
    expect(result.prices.scallion_pancake).toBe(5.56);
    expect(result.stock.yuzu_tea).toBe(18);
    expect(
      result.stock.bao_set + result.stock.chili_noodles + result.stock.scallion_pancake,
    ).toBe(HOT_KITCHEN_PREP_CAP);
    expect(result.warnings.length).toBeGreaterThanOrEqual(3);
  });
});

describe('C1: Combo-Aware Anti-Stuffing Customer WTP Guardrail', () => {
  const day1 = getDayCustomerScenarios(1);
  const regular = day1[0]; // Maya Chen: wants 1x bao_set + 1x yuzu_tea
  const bargain = day1[4]; // Kevin Park: wants 1x chili_noodles, tight wallet

  it('allows profitable combo upsells for regulars within wallet ceiling', () => {
    const baseWtp = computeOfferWtp(regular, regular.desiredBasket);
    const comboOrder = [
      ...regular.desiredBasket,
      { itemId: 'scallion_pancake' as const, qty: 1 },
    ];
    const comboWtp = computeOfferWtp(regular, comboOrder);
    expect(comboWtp).toBeGreaterThan(baseWtp);
    const allowedCombo = computeAllowedCustomerTotal(regular, comboOrder);
    expect(allowedCombo).toBeGreaterThan(baseWtp);
  });

  it('blocks order stuffing (extra mains or 10x drinks yield $0 marginal WTP)', () => {
    const comboOne = computeOfferWtp(regular, [
      ...regular.desiredBasket,
      { itemId: 'scallion_pancake', qty: 1 },
    ]);
    const stuffed = computeOfferWtp(regular, [
      ...regular.desiredBasket,
      { itemId: 'scallion_pancake', qty: 8 },
      { itemId: 'bao_set', qty: 5 },
    ]);
    expect(stuffed).toBe(comboOne);
  });

  it('values 1-for-1 main substitution when preferred main is out of stock', () => {
    const subWtp = computeOfferWtp(bargain, [{ itemId: 'bao_set', qty: 1 }]);
    expect(subWtp).toBeGreaterThan(0);
    // Bargain hunter still cannot exceed tight maxBudgetUsd via expensive add-ons
    const allowed = computeAllowedCustomerTotal(bargain, [
      { itemId: 'chili_noodles', qty: 1 },
      { itemId: 'scallion_pancake', qty: 1 },
      { itemId: 'yuzu_tea', qty: 1 },
    ]);
    expect(allowed).toBeLessThanOrEqual(bargain.maxBudgetUsd);
  });

  it('returns 0 for empty orders', () => {
    expect(computeOfferWtp(regular, [])).toBe(0);
    expect(computeAllowedCustomerTotal(regular, [])).toBe(0);
  });
});

describe('C2: Stock Clamping, Pro-Rata Scaling & HOLD_PRICE Normalization', () => {
  const stock: StockMap = {
    bao_set: 1,
    chili_noodles: 2,
    scallion_pancake: 0,
    yuzu_tea: 4,
  };

  it('clamps oversold vendor OFFER and scales proposedTotalUsd proportionally', () => {
    // 2x bao_set list = $23.00; vendor offered $20.00; only 1 bao_set remains -> list $11.50, scaled $10.00
    const res = validateAndNormalizeVendorOffer({
      action: 'OFFER',
      rawOrder: [{ itemId: 'bao_set', qty: 2 }],
      rawTotalUsd: 20.0,
      fallbackCustomerOrder: [{ itemId: 'bao_set', qty: 2 }],
      remainingStock: stock,
      vendorPrices: BASE_PRICES,
    });

    expect(res.stockoutWalkaway).toBe(false);
    expect(res.order).toEqual([{ itemId: 'bao_set', qty: 1 }]);
    expect(res.totalUsd).toBe(10.0);
    expect(res.notes.length).toBeGreaterThan(0);
  });

  it('caps vendor OFFER at 1.00x listValue (never above chalkboard price)', () => {
    const res = validateAndNormalizeVendorOffer({
      action: 'OFFER',
      rawOrder: [{ itemId: 'bao_set', qty: 1 }],
      rawTotalUsd: 14.0,
      fallbackCustomerOrder: [{ itemId: 'bao_set', qty: 1 }],
      remainingStock: stock,
      vendorPrices: BASE_PRICES,
    });
    expect(res.totalUsd).toBe(11.5);
  });

  it('canonicalizes HOLD_PRICE with empty proposedOrder to customer order at list price', () => {
    const res = validateAndNormalizeVendorOffer({
      action: 'HOLD_PRICE',
      rawOrder: [],
      rawTotalUsd: null,
      fallbackCustomerOrder: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      remainingStock: stock,
      vendorPrices: BASE_PRICES,
    });
    expect(res.order).toEqual([
      { itemId: 'chili_noodles', qty: 1 },
      { itemId: 'yuzu_tea', qty: 1 },
    ]);
    expect(res.totalUsd).toBe(17.0);
  });

  it('converts completely out-of-stock offer into stockoutWalkaway', () => {
    const res = validateAndNormalizeVendorOffer({
      action: 'OFFER',
      rawOrder: [{ itemId: 'scallion_pancake', qty: 2 }],
      rawTotalUsd: 10.0,
      fallbackCustomerOrder: [{ itemId: 'scallion_pancake', qty: 2 }],
      remainingStock: stock,
      vendorPrices: BASE_PRICES,
    });
    expect(res.stockoutWalkaway).toBe(true);
    expect(res.order).toEqual([]);
    expect(res.totalUsd).toBeNull();
  });
});

describe('M1 & M2: Daily Financial Accounting, Negative Profit & Market Share', () => {
  it('computes exact revenue, food cost (sold + spoilage), negative profit, and discount rate', () => {
    const openingStock: StockMap = {
      bao_set: 10,
      chili_noodles: 5,
      scallion_pancake: 5,
      yuzu_tea: 5,
    };

    const dealOrder = [
      { itemId: 'bao_set' as const, qty: 2 },
      { itemId: 'yuzu_tea' as const, qty: 2 },
    ];
    const listValue = computeOrderListValue(dealOrder, BASE_PRICES); // 23 + 9 = 32
    const soldCogs = computeOrderCogs(dealOrder); // 8.4 + 1.8 = 10.2
    const finalTotal = 28.8; // 10% discount ($3.20 off)

    const deal: NegotiationRecord = {
      id: 'test-d1-n1',
      runId: 'test',
      dayNumber: 1,
      negotiationIndex: 1,
      slotWindow: 'early',
      customerPersonaId: 'loyal_regular',
      customerName: 'Maya Chen',
      arrivalContext: 'Test',
      desiredBasket: dealOrder,
      customerItemWtp: BASE_PRICES,
      customerMaxBudget: 35,
      customerDesiredWtp: 32,
      acceptedOrder: dealOrder,
      listValue,
      finalTotal,
      discountUsd: 3.2,
      discountPct: 10,
      unitsSold: 4,
      soldCogs,
      profitContribution: 18.6,
      outcome: 'deal',
      walkawayReason: null,
      defectedTo: null,
      stockoutAffected: false,
      turnsCount: 2,
      guardrailNotes: [],
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };

    const fin = computeDailyFinancials(openingStock, [deal]);
    expect(fin.revenue).toBe(28.8);
    expect(fin.discountUsd).toBe(3.2);
    expect(fin.avgDiscountPct).toBe(10);
    expect(fin.soldCogs).toBe(10.2);
    // Unsold: 8 bao (8*4.2=33.6), 5 noodles (5*3.8=19.0), 5 pancakes (5*1.4=7.0), 3 tea (3*(0.9-0.5)=1.2) = 60.8
    expect(fin.spoilageCost).toBe(60.8);
    expect(fin.totalFoodCost).toBe(71.0);
    expect(fin.grossProfit).toBe(-42.2);
    expect(fin.netProfit).toBe(-87.2);
    expect(formatCurrency(fin.netProfit)).toBe('-$87.20');
  });

  it('computes 3-vendor market shares summing to 100% and realistic defections', () => {
    const signal = getDayMarketSignal(1);
    const competitors: CompetitorMenuDecision[] = [
      {
        competitorId: 'square_bowl',
        name: COMPETITORS.square_bowl.name,
        prices: COMPETITORS.square_bowl.baselinePrices,
        dailyPromoTagline: 'Fresh bowls daily',
        rationale: 'Baseline',
      },
      {
        competitorId: 'gilded_ladle',
        name: COMPETITORS.gilded_ladle.name,
        prices: COMPETITORS.gilded_ladle.baselinePrices,
        dailyPromoTagline: 'Craft steam buns',
        rationale: 'Baseline',
      },
    ];

    const shares = computeDailyMarketShares({
      signal,
      vendorPrices: BASE_PRICES,
      dailyAvgDiscountPct: 5,
      competitorMenus: competitors,
      negotiations: [],
    });

    const sum =
      shares.brattleSharePct + shares.squareBowlSharePct + shares.gildedLadleSharePct;
    expect(Math.abs(sum - 100)).toBeLessThan(0.2);
    expect(shares.brattleBenchmarkPrice).toBe(computeBenchmarkMealIndex(BASE_PRICES));
    expect(shares.brattleRealizedPrice).toBeLessThan(shares.brattleBenchmarkPrice);

    // A bargain hunter with low WTP can defect to cheaper Square Bowl
    const bargain = getDayCustomerScenarios(1)[4];
    const defection = computeRivalDefection(bargain, competitors);
    expect(['square_bowl', 'gilded_ladle', 'none']).toContain(defection.defectedTo);
  });

  it('aggregates multi-day totals from sums (not unweighted averages of percentages)', () => {
    const baseDay: RunDayRecord = {
      runId: 'r1',
      dayNumber: 1,
      status: 'completed',
      marketSignal: getDayMarketSignal(1),
      vendorMenu: {
        prices: BASE_PRICES,
        stock: { bao_set: 10, chili_noodles: 10, scallion_pancake: 5, yuzu_tea: 5 },
        strategyNotes: '',
        rationale: '',
      },
      competitorMenus: [],
      remainingInventory: { bao_set: 0, chili_noodles: 0, scallion_pancake: 0, yuzu_tea: 0 },
      revenue: 100,
      listRevenue: 100,
      discountUsd: 0,
      avgDiscountPct: 0,
      soldCogs: 30,
      spoilageCost: 0,
      totalFoodCost: 30,
      fixedFee: 45,
      grossProfit: 70,
      netProfit: 25,
      unitsStocked: 30,
      unitsSold: 30,
      unitsSpoiled: 0,
      sellThroughPct: 100,
      dealsClosed: 10,
      walkaways: 0,
      soldOutCount: 0,
      stockoutAffectedCustomers: 0,
      closeRatePct: 100,
      marketShare: null,
      summary: null,
      warnings: [],
      modelCalls: 60,
      startedAt: '',
      completedAt: '',
    };

    const day2: RunDayRecord = {
      ...baseDay,
      dayNumber: 2,
      revenue: 240,
      listRevenue: 300,
      discountUsd: 60,
      avgDiscountPct: 20,
      soldCogs: 90,
      totalFoodCost: 90,
      grossProfit: 150,
      netProfit: 105,
    };

    const agg = computeRunAggregates([baseDay, day2]);
    // True weighted avg discount: 60 / 400 = 15%, NOT (0 + 20)/2 = 10%
    expect(agg.avgDiscountPct).toBe(15);
    expect(agg.totalNetProfit).toBe(130);
    expect(agg.totalFixedFees).toBe(90);
  });
});

describe('Line-by-Line Instruction Diff', () => {
  it('identifies added, removed, and context lines accurately', () => {
    const a = 'Hold firm on list prices.\nOffer 10% off to regulars.\nKeep replies short.';
    const b = 'Hold firm on list prices.\nNever discount to regulars.\nPitch tea combos instead.\nKeep replies short.';
    const diff = computeLineDiff(a, b);
    expect(diff.filter((d) => d.type === 'context')).toHaveLength(2);
    expect(diff.filter((d) => d.type === 'removed').map((d) => d.text)).toEqual([
      'Offer 10% off to regulars.',
    ]);
    expect(diff.filter((d) => d.type === 'added').map((d) => d.text)).toEqual([
      'Never discount to regulars.',
      'Pitch tea combos instead.',
    ]);
  });

  it('formats signed positive, negative, and zero currency deltas consistently', () => {
    expect(formatSignedCurrency(46.94)).toBe('+$46.94');
    expect(formatSignedCurrency(-12.5)).toBe('-$12.50');
    expect(formatSignedCurrency(0)).toBe('$0.00');
  });
});
