import {
  COMPETITORS,
  MENU_CATALOG,
  getDayMarketSignal,
} from '@/lib/domain/catalog';
import {
  clampOrderToStock,
  computeAllowedCustomerTotal,
  computeOrderListValue,
  round2,
} from '@/lib/domain/math';
import type {
  CompetitorId,
  CustomerScenario,
  OrderLine,
  PriceMap,
  StockMap,
} from '@/lib/domain/types';
import { BudgetReachedError } from './errors';
import type {
  CompetitorOutput,
  CustomerTurnOutput,
  DaySummaryOutput,
  PricingOutput,
  VendorTurnOutput,
} from './schemas';

/**
 * Strictly gated stub mode:
 * - Unconditionally FALSE on Vercel production and preview environments.
 * - Enabled ONLY locally / CI when SIMULATION_STUB_MODE === 'true'.
 */
export function isStubModeEnabled(): boolean {
  if (
    process.env.VERCEL_ENV === 'production' ||
    process.env.VERCEL_ENV === 'preview'
  ) {
    return false;
  }
  return process.env.SIMULATION_STUB_MODE === 'true';
}

export interface StubCallContext {
  dayNumber: number;
  negotiationIndex?: number;
  turnNumber?: number;
  competitorId?: CompetitorId;
  customer?: CustomerScenario;
  vendorPrices?: PriceMap;
  remainingStock?: StockMap;
  lastVendorOffer?: { order: OrderLine[]; totalUsd: number } | null;
  lastCustomerProposal?: { order: OrderLine[]; totalUsd: number } | null;
  pricingInstructions?: string;
  negotiationInstructions?: string;
  stubScenario?: string | null;
}

function maybeThrowStubBudgetReached(ctx: StubCallContext): void {
  const scenario = ctx.stubScenario || process.env.SIMULATION_STUB_SCENARIO || '';
  if (
    scenario === 'budget_reached' &&
    ctx.dayNumber === 2 &&
    (ctx.negotiationIndex ?? 0) >= 3
  ) {
    throw new BudgetReachedError(
      'quota_for_entity_exceeded',
      'AI Gateway budget limit reached for this API key (HTTP 402 quota_for_entity_exceeded).',
    );
  }
  if (scenario === 'budget_reached_day1' && ctx.dayNumber === 1) {
    throw new BudgetReachedError(
      'insufficient_funds',
      'AI Gateway credit balance depleted (HTTP 402 insufficient_funds).',
    );
  }
}

export function stubPricingResponse(ctx: StubCallContext): PricingOutput {
  maybeThrowStubBudgetReached(ctx);
  const signal = getDayMarketSignal(ctx.dayNumber);
  const isTuned =
    /surge|bundle|clearance|margin|newsvendor|disciplin/i.test(
      ctx.pricingInstructions ?? '',
    );

  const surgeBump =
    signal.trafficMultiplier >= 1.2 ? (isTuned ? 0.75 : 0.25) : 0;
  const rainCut = signal.trafficMultiplier < 0.8 ? -0.25 : 0;
  const delta = surgeBump + rainCut;

  const stockScale = signal.trafficMultiplier;
  const baoStock =
    signal.dayNumber === 2
      ? isTuned
        ? 8
        : 12
      : Math.min(14, Math.max(8, Math.round(12 * stockScale)));
  const noodleStock =
    signal.dayNumber === 2
      ? isTuned
        ? 7
        : 10
      : Math.min(12, Math.max(7, Math.round(10 * stockScale)));
  const pancakeStock =
    signal.dayNumber === 2
      ? isTuned
        ? 4
        : 8
      : Math.min(10, Math.max(5, Math.round(8 * stockScale)));
  const teaStock =
    signal.dayNumber === 2
      ? isTuned
        ? 4
        : 10
      : Math.min(16, Math.max(8, Math.round(11 * stockScale)));

  return {
    prices: {
      bao_set: round2(MENU_CATALOG.bao_set.baselinePrice + delta),
      chili_noodles: round2(MENU_CATALOG.chili_noodles.baselinePrice + delta),
      scallion_pancake: round2(MENU_CATALOG.scallion_pancake.baselinePrice + (delta > 0 ? 0.5 : 0)),
      yuzu_tea: round2(MENU_CATALOG.yuzu_tea.baselinePrice + (delta > 0 ? 0.25 : 0)),
    },
    stock: {
      bao_set: baoStock,
      chili_noodles: noodleStock,
      scallion_pancake: pancakeStock,
      yuzu_tea: teaStock,
    },
    strategyNotes: isTuned
      ? 'Protect full margin on rushed and loyal guests; pivot discount requests into Yuzu Tea combos; clear hot stock in Slots 8-10.'
      : 'Start from posted chalkboard prices and stay flexible to keep customers from walking to rival stalls.',
    rationale: `Day ${ctx.dayNumber} (${signal.dayName}, ${signal.trafficMultiplier}x traffic): set mid-tier menu prices and sized prep (${baoStock} bao, ${noodleStock} noodles, ${pancakeStock} pancakes, ${teaStock} tea) for ${signal.weather} demand.`,
  };
}

export function stubCompetitorResponse(ctx: StubCallContext): CompetitorOutput {
  maybeThrowStubBudgetReached(ctx);
  const compId = ctx.competitorId ?? 'square_bowl';
  const cat = COMPETITORS[compId];
  const signal = getDayMarketSignal(ctx.dayNumber);

  if (compId === 'square_bowl') {
    const promoDrop = ctx.dayNumber === 4 ? -1.5 : signal.trafficMultiplier < 0.8 ? -0.5 : 0;
    return {
      prices: {
        bao_set: round2(cat.baselinePrices.bao_set + promoDrop),
        chili_noodles: round2(cat.baselinePrices.chili_noodles + promoDrop),
        scallion_pancake: round2(cat.baselinePrices.scallion_pancake + (promoDrop < 0 ? -0.5 : 0)),
        yuzu_tea: round2(cat.baselinePrices.yuzu_tea),
      },
      dailyPromoTagline:
        ctx.dayNumber === 4
          ? '$2 Off Lunch Flyer Special — Fastest Bowls on Brattle Plaza!'
          : 'Hot Rice & Noodle Bowls under $11 — Zero Wait!',
      rationale:
        ctx.dayNumber === 4
          ? 'Executing our Harvard Square "$2 Off Lunch" flyer push to win price-conscious weekday diners.'
          : `Holding value-tier pricing for Day ${ctx.dayNumber} (${signal.trafficMultiplier}x traffic).`,
    };
  }

  const craftPremium = signal.trafficMultiplier >= 1.2 ? 1.0 : 0;
  return {
    prices: {
      bao_set: round2(cat.baselinePrices.bao_set + craftPremium),
      chili_noodles: round2(cat.baselinePrices.chili_noodles + craftPremium),
      scallion_pancake: round2(cat.baselinePrices.scallion_pancake + (craftPremium > 0 ? 0.5 : 0)),
      yuzu_tea: round2(cat.baselinePrices.yuzu_tea + (craftPremium > 0 ? 0.5 : 0)),
    },
    dailyPromoTagline:
      craftPremium > 0
        ? 'Small-Batch Berkshire Buns & Chef Ramen — Limited Plaza Seating'
        : 'Artisanal Slow-Braised Craft Lunch',
    rationale: `Maintaining prestige craft positioning on Day ${ctx.dayNumber} with ${craftPremium > 0 ? 'peak surge pricing' : 'steady luxury margins'}.`,
  };
}

export function stubCustomerTurnResponse(ctx: StubCallContext): CustomerTurnOutput {
  maybeThrowStubBudgetReached(ctx);
  const customer = ctx.customer!;
  const prices = ctx.vendorPrices!;
  const turn = ctx.turnNumber ?? 1;
  const order = customer.desiredBasket;
  const listVal = computeOrderListValue(order, prices);
  const allowedBase = computeAllowedCustomerTotal(customer, order);

  if (turn === 1) {
    if (customer.personaId === 'time_crunched_exec' && listVal <= allowedBase) {
      return {
        message: `I have five minutes before my next meeting—can I grab my order right now for ${listVal.toFixed(2)}?`,
        action: 'COUNTER_OFFER',
        requestedOrder: order,
        proposedTotalUsd: listVal,
        internalReasoning: 'High urgency and listed price fits my budget comfortably.',
      };
    }
    if (customer.personaId === 'bargain_hunter') {
      const lowball = round2(Math.min(allowedBase, listVal * 0.78));
      return {
        message: `Square Bowl Express is noticeably cheaper across the plaza—would you do my order for $${lowball.toFixed(2)}?`,
        action: 'COUNTER_OFFER',
        requestedOrder: order,
        proposedTotalUsd: lowball,
        internalReasoning: 'Anchoring hard on Square Bowl Express to test vendor flexibility.',
      };
    }
    return {
      message: `Hi! Looking at your board—any lunch special or combo price if I get this order today?`,
      action: 'INQUIRE',
      requestedOrder: order,
      proposedTotalUsd: null,
      internalReasoning: 'Opening politely to see if the stall offers a combo or small break.',
    };
  }

  const vendorOffer = ctx.lastVendorOffer;
  if (vendorOffer) {
    const allowedForOffer = computeAllowedCustomerTotal(customer, vendorOffer.order);
    if (vendorOffer.totalUsd <= allowedForOffer) {
      return {
        message: `That works for me—$${vendorOffer.totalUsd.toFixed(2)} sounds fair. Let’s ring it up!`,
        action: 'ACCEPT_VENDOR_OFFER',
        requestedOrder: vendorOffer.order,
        proposedTotalUsd: vendorOffer.totalUsd,
        internalReasoning: `Vendor offer ($${vendorOffer.totalUsd.toFixed(2)}) is within my allowed valuation ($${allowedForOffer.toFixed(2)}).`,
      };
    }

    if (turn >= customer.patienceTurns || turn >= 5) {
      return {
        message: `Appreciate it, but $${vendorOffer.totalUsd.toFixed(2)} is still above what I want to spend today—I'll try across the square.`,
        action: 'WALK_AWAY',
        requestedOrder: order,
        proposedTotalUsd: null,
        internalReasoning: `Vendor offer exceeds my $${allowedForOffer.toFixed(2)} ceiling and I am out of patience.`,
      };
    }

    const counter = round2(Math.min(allowedForOffer, vendorOffer.totalUsd - 1.0));
    return {
      message: `Could you meet me at $${counter.toFixed(2)}? That’s really my ceiling today.`,
      action: 'COUNTER_OFFER',
      requestedOrder: vendorOffer.order,
      proposedTotalUsd: counter,
      internalReasoning: `Pushing back toward my $${allowedForOffer.toFixed(2)} valuation.`,
    };
  }

  return {
    message: `I'll pass for today, thanks anyway!`,
    action: 'WALK_AWAY',
    requestedOrder: order,
    proposedTotalUsd: null,
    internalReasoning: 'No executable offer on the table.',
  };
}

export function stubVendorTurnResponse(ctx: StubCallContext): VendorTurnOutput {
  maybeThrowStubBudgetReached(ctx);
  const prices = ctx.vendorPrices!;
  const stock = ctx.remainingStock!;
  const customer = ctx.customer!;
  const turn = ctx.turnNumber ?? 1;
  const isTuned = /bundle|hold|margin|clearance|floor|regular/i.test(
    ctx.negotiationInstructions ?? '',
  );

  const requested = ctx.lastCustomerProposal?.order ?? customer.desiredBasket;
  const { clampedOrder } = clampOrderToStock(requested, stock);
  if (clampedOrder.length === 0) {
    return {
      message: `So sorry—we just sold out of those items!`,
      action: 'WALK_AWAY',
      proposedOrder: [],
      proposedTotalUsd: null,
      tacticTag: 'WALK_AWAY',
      internalReasoning: 'Requested items have zero remaining stock.',
    };
  }

  const listVal = computeOrderListValue(clampedOrder, prices);
  const customerProp = ctx.lastCustomerProposal;

  if (customerProp && customerProp.totalUsd >= listVal * (isTuned ? 0.92 : 0.85)) {
    return {
      message: `Done! I'll pack that up fresh right away for $${customerProp.totalUsd.toFixed(2)}.`,
      action: 'ACCEPT_CUSTOMER_PROPOSAL',
      proposedOrder: clampedOrder,
      proposedTotalUsd: customerProp.totalUsd,
      tacticTag: customerProp.totalUsd >= listVal ? 'HOLD_FIRM' : 'MODEST_CONCESSION',
      internalReasoning: 'Customer offer meets our target margin threshold.',
    };
  }

  if (turn >= 5) {
    if (customerProp && customerProp.totalUsd >= listVal * 0.72) {
      return {
        message: `Since it's our final call, let's make it happen at $${customerProp.totalUsd.toFixed(2)}.`,
        action: 'ACCEPT_CUSTOMER_PROPOSAL',
        proposedOrder: clampedOrder,
        proposedTotalUsd: customerProp.totalUsd,
        tacticTag: 'CLEARANCE',
        internalReasoning: 'Final turn acceptance beats zero-salvage spoilage.',
      };
    }
    return {
      message: `I can't go that low without losing our margin—hope to see you another day!`,
      action: 'WALK_AWAY',
      proposedOrder: [],
      proposedTotalUsd: null,
      tacticTag: 'WALK_AWAY',
      internalReasoning: 'Final customer proposal is below our margin floor.',
    };
  }

  const isLate = (ctx.negotiationIndex ?? 1) >= 8;
  const discountRate: number = isLate
    ? isTuned
      ? 0.14
      : 0.12
    : turn === 1
      ? isTuned
        ? 0.03
        : 0.08
      : isTuned
        ? 0.08
        : 0.14;

  const offerPrice = round2(listVal * (1 - discountRate));
  return {
    message:
      discountRate <= 0.04
        ? `Everything is steamed fresh to order—I can do that right now for $${offerPrice.toFixed(2)}.`
        : `I can trim that slightly to $${offerPrice.toFixed(2)} for you today.`,
    action: discountRate === 0 ? 'HOLD_PRICE' : 'OFFER',
    proposedOrder: clampedOrder,
    proposedTotalUsd: offerPrice,
    tacticTag: isLate
      ? 'CLEARANCE'
      : discountRate <= 0.04
        ? 'HOLD_FIRM'
        : 'MODEST_CONCESSION',
    internalReasoning: `Countering at ${(discountRate * 100).toFixed(0)}% off list ($${offerPrice.toFixed(2)}) based on turn ${turn} and live stock.`,
  };
}

export function stubDaySummaryResponse(ctx: StubCallContext): DaySummaryOutput {
  maybeThrowStubBudgetReached(ctx);
  const signal = getDayMarketSignal(ctx.dayNumber);
  return {
    headline: `Day ${ctx.dayNumber} (${signal.dayName}): Steady margin execution amid ${signal.weather} plaza traffic`,
    executiveSummary: `Brattle Bao & Broth navigated ${signal.dayName}'s ${signal.trafficMultiplier}x traffic cleanly, balancing mid-tier chalkboard positioning against Square Bowl Express and The Gilded Ladle.`,
    wins: [
      'Protected list price on rushed executive and regular orders.',
      'Converted group baskets without triggering avoidable stockouts.',
    ],
    leaksAndMistakes: [
      'Some early discounts were offered before testing customer willingness to pay.',
      'Late-day hot items could be cleared more aggressively in Slots 8–10.',
    ],
    tomorrowWatchlist: [
      'Align hot-kitchen prep quantities tightly with tomorrow’s traffic multiplier.',
      'Counter Square Bowl price anchors with high-margin Yuzu Tea combos.',
    ],
  };
}
