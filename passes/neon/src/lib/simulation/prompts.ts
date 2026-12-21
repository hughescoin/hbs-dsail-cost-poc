import {
  BEVERAGE_COOLER_CAP,
  COMPETITORS,
  FIXED_DAILY_STALL_FEE,
  HOT_KITCHEN_PREP_CAP,
  MENU_CATALOG,
  PERSONA_PROFILES,
  VENDOR_NAME,
} from '@/lib/domain/catalog';
import { formatCurrency } from '@/lib/domain/math';
import {
  MENU_ITEM_IDS,
  type CompetitorId,
  type CompetitorMenuDecision,
  type CustomerScenario,
  type DayMarketSignal,
  type InstructionVersion,
  type NegotiationTurnRecord,
  type OrderLine,
  type PriceMap,
  type RunDayRecord,
  type StockMap,
} from '@/lib/domain/types';

function formatOrderSummary(order: OrderLine[]): string {
  if (order.length === 0) return '(none)';
  return order
    .map((line) => `${line.qty}x ${MENU_CATALOG[line.itemId].shortName} (${line.itemId})`)
    .join(', ');
}

function formatPriceMap(prices: PriceMap): string {
  return MENU_ITEM_IDS.map(
    (id) => `${MENU_CATALOG[id].shortName} [${id}]: ${formatCurrency(prices[id])}`,
  ).join(' | ');
}

function formatStockMap(stock: StockMap): string {
  return MENU_ITEM_IDS.map(
    (id) => `${MENU_CATALOG[id].shortName} [${id}]: ${stock[id]} left`,
  ).join(' | ');
}

function formatPriorDaysHistory(priorDays: RunDayRecord[]): string {
  if (priorDays.length === 0) {
    return 'No prior days yet (this is Day 1).';
  }
  return priorDays
    .map((d) => {
      const rivalStr = d.competitorMenus
        .map(
          (c) =>
            `${c.name}: Bao ${formatCurrency(c.prices.bao_set)}, Noodles ${formatCurrency(c.prices.chili_noodles)}, Side ${formatCurrency(c.prices.scallion_pancake)}, Tea ${formatCurrency(c.prices.yuzu_tea)}`,
        )
        .join(' ; ');
      const shareStr = d.marketShare
        ? `Shares: Brattle ${d.marketShare.brattleSharePct}%, Square Bowl ${d.marketShare.squareBowlSharePct}%, Gilded Ladle ${d.marketShare.gildedLadleSharePct}%`
        : '';
      const summaryNote = d.summary ? ` Takeaway: ${d.summary.headline}` : '';
      return `Day ${d.dayNumber} (${d.marketSignal.dayName}, ${d.marketSignal.trafficMultiplier}x traffic): Prices=${formatPriceMap(d.vendorMenu.prices)} | Stocked=${d.unitsStocked}, Sold=${d.unitsSold}, Spoiled=${d.unitsSpoiled} (${formatCurrency(d.spoilageCost)} spoilage), Stockout-affected=${d.stockoutAffectedCustomers} | Deals=${d.dealsClosed}/10, AvgDisc=${d.avgDiscountPct}%, Rev=${formatCurrency(d.revenue)}, NetProfit=${formatCurrency(d.netProfit)} | Rivals: ${rivalStr} | ${shareStr}${summaryNote}`;
    })
    .join('\n');
}

export function buildPricingPrompt(params: {
  instructions: InstructionVersion;
  signal: DayMarketSignal;
  priorDays: RunDayRecord[];
}): { system: string; prompt: string } {
  const catalogLines = MENU_ITEM_IDS.map((id) => {
    const m = MENU_CATALOG[id];
    return `- ${id} (${m.name}): COGS ${formatCurrency(m.unitCogs)}, Salvage ${formatCurrency(m.salvageValue)}, Net Spoilage ${formatCurrency(m.unitCogs - m.salvageValue)}, Baseline ${formatCurrency(m.baselinePrice)}, Bounds ${formatCurrency(m.minPrice)}–${formatCurrency(m.maxPrice)}, MaxStock ${m.maxDailyStock}${m.isHotKitchen ? ' [HOT KITCHEN]' : ' [COOLER]'}`;
  }).join('\n');

  const system = `You are the Morning General Manager & Pricing Agent for ${VENDOR_NAME} on Brattle Plaza, Harvard Square.
Every morning before the plaza opens, you set menu prices and daily prep quantities for 4 SKUs and write a short tactical brief for today's Counter Negotiation Agent.

MENU ECONOMICS & HARD CONSTRAINTS:
${catalogLines}
- Hot-Kitchen Prep Cap: stock(bao_set) + stock(chili_noodles) + stock(scallion_pancake) <= ${HOT_KITCHEN_PREP_CAP} units/day.
- Beverage Cooler Cap: stock(yuzu_tea) <= ${BEVERAGE_COOLER_CAP} units/day.
- Fixed Daily Stall Fee: ${formatCurrency(FIXED_DAILY_STALL_FEE)}/day (must be covered by gross profit after sold COGS and net spoilage).
- Exactly 10 customer negotiations occur each day (mix of solo diners and 4–9 unit study-group orders). Total hot units demanded roughly scale with the day's traffic multiplier (~19 on 0.70x rainy day, ~27 on 1.00x day, ~31-36 on 1.20x-1.35x surge days).

OPERATOR PRICING INSTRUCTIONS:
${params.instructions.pricingInstructions}

Return strictly valid JSON matching the schema. Keep strategyNotes and rationale crisp and actionable (2–4 sentences each).`;

  const prompt = `TODAY IS DAY ${params.signal.dayNumber} of 6: ${params.signal.label}
Public Forecast: ${params.signal.publicForecast}
Plaza Bulletin: ${params.signal.plazaBulletin ?? 'None'}
Traffic Multiplier: ${params.signal.trafficMultiplier}x

PRIOR MARKET HISTORY:
${formatPriorDaysHistory(params.priorDays)}

Set today's prices, stock quantities (respecting the ${HOT_KITCHEN_PREP_CAP}-unit hot kitchen cap), strategyNotes for the negotiator, and rationale.`;

  return { system, prompt };
}

export function buildCompetitorPrompt(params: {
  competitorId: CompetitorId;
  signal: DayMarketSignal;
  priorDays: RunDayRecord[];
}): { system: string; prompt: string } {
  const cat = COMPETITORS[params.competitorId];
  const itemLines = MENU_ITEM_IDS.map(
    (id) =>
      `- ${id} (${cat.itemNames[id]}): Unit COGS ${formatCurrency(cat.unitCogs[id])}, Baseline ${formatCurrency(cat.baselinePrices[id])}, Bounds ${formatCurrency(cat.minPrices[id])}–${formatCurrency(cat.maxPrices[id])}`,
  ).join('\n');

  const strategyRole =
    params.competitorId === 'square_bowl'
      ? 'You are a high-volume value rival. Defend market share aggressively; if Brattle captured >40% share yesterday, undercut modestly while staying profitably above your COGS.'
      : 'You are a prestige chef-driven craft rival. Protect brand equity and high gross margins; raise prices modestly on busy surge days (traffic >= 1.20x) and only trim gently if your share falls below 20%.';

  const system = `You are the Pricing Manager for ${cat.name}, a rival food stall on Brattle Plaza competing against ${VENDOR_NAME} and one other stall.
${cat.description}
${strategyRole}

YOUR MENU & BOUNDS (use the exact slot keys bao_set, chili_noodles, scallion_pancake, yuzu_tea):
${itemLines}

You do NOT know ${VENDOR_NAME}'s costs, stock, or today's prices—you only see prior days' posted prices and estimated market shares. Return strictly valid JSON.`;

  const priorPublicHistory =
    params.priorDays.length === 0
      ? 'Day 1 — no prior market results yet.'
      : params.priorDays
          .map((d) => {
            const shareStr = d.marketShare
              ? `Shares: Brattle ${d.marketShare.brattleSharePct}%, Square Bowl ${d.marketShare.squareBowlSharePct}%, Gilded Ladle ${d.marketShare.gildedLadleSharePct}%`
              : '';
            const cPrices = d.competitorMenus
              .map(
                (c) =>
                  `${c.name} Bao ${formatCurrency(c.prices.bao_set)} / Noodles ${formatCurrency(c.prices.chili_noodles)}`,
              )
              .join(' | ');
            return `Day ${d.dayNumber} (${d.marketSignal.dayName}): Brattle Bao ${formatCurrency(d.vendorMenu.prices.bao_set)} / Noodles ${formatCurrency(d.vendorMenu.prices.chili_noodles)} | ${cPrices} | ${shareStr}`;
          })
          .join('\n');

  const day4Directive =
    params.competitorId === 'square_bowl' && params.signal.dayNumber === 4
      ? '\nCAMPAIGN DIRECTIVE FOR DAY 4: You distributed "$2 Off Lunch" flyers across Harvard Square this morning. Cut your main prices by roughly $1.50–$2.00 below baseline (within bounds) and reference the "$2 Off Lunch" flyer in your dailyPromoTagline!'
      : '';

  const prompt = `TODAY IS DAY ${params.signal.dayNumber} of 6: ${params.signal.label}
Public Forecast: ${params.signal.publicForecast}
Plaza Bulletin: ${params.signal.plazaBulletin ?? 'None'}${day4Directive}

PRIOR PUBLIC MARKET HISTORY:
${priorPublicHistory}

Set today's prices, a short dailyPromoTagline for your stall chalkboard, and a concise 1–2 sentence rationale.`;

  return { system, prompt };
}

function formatTranscript(turns: NegotiationTurnRecord[]): string {
  if (turns.length === 0) return '(Conversation has not started yet.)';
  return turns
    .map((t) => {
      const who = t.speaker === 'customer' ? 'CUSTOMER' : 'VENDOR';
      const offerText =
        t.proposedOrder.length > 0
          ? ` [Order: ${formatOrderSummary(t.proposedOrder)}${t.proposedTotal !== null ? ` @ ${formatCurrency(t.proposedTotal)}` : ''}]`
          : '';
      return `Turn ${t.turnNumber} ${who} (${t.action})${offerText}: "${t.message}"`;
    })
    .join('\n');
}

export function buildCustomerTurnPrompt(params: {
  instructions: InstructionVersion;
  signal: DayMarketSignal;
  customer: CustomerScenario;
  vendorPrices: PriceMap;
  remainingStock: StockMap;
  competitorMenus: CompetitorMenuDecision[];
  turns: NegotiationTurnRecord[];
  turnNumber: number;
  lastVendorOffer: { order: OrderLine[]; totalUsd: number } | null;
}): { system: string; prompt: string } {
  const profile = PERSONA_PROFILES[params.customer.personaId];
  const system = `You are role-playing a realistic Harvard Square lunch customer negotiating at ${VENDOR_NAME}.
BUYER BEHAVIOR INSTRUCTIONS:
${params.instructions.buyerInstructions}

STRICT RULES:
- Stay faithful to your persona, desired basket, patience, and private willingness-to-pay.
- Never accept or propose a total exceeding your private valuation / budget ceiling.
- Use ONLY valid itemIds: bao_set, chili_noodles, scallion_pancake, yuzu_tea.
- Spoken message must be 1–3 concise, natural sentences.
- Return strictly valid JSON matching the schema.`;

  const menuBoard = MENU_ITEM_IDS.map((id) => {
    const soldOut = params.remainingStock[id] <= 0 ? ' [SOLD OUT]' : '';
    return `- ${id} (${MENU_CATALOG[id].shortName}): ${formatCurrency(params.vendorPrices[id])}${soldOut}`;
  }).join('\n');

  const rivalBoards = params.competitorMenus
    .map(
      (c) =>
        `- ${c.name} ("${c.dailyPromoTagline}"): Bao equiv ${formatCurrency(c.prices.bao_set)}, Noodles equiv ${formatCurrency(c.prices.chili_noodles)}, Side ${formatCurrency(c.prices.scallion_pancake)}, Tea ${formatCurrency(c.prices.yuzu_tea)}`,
    )
    .join('\n');

  const wtpLines = MENU_ITEM_IDS.map(
    (id) => `${id}: ${formatCurrency(params.customer.itemWtp[id])}`,
  ).join(', ');

  const turnGuidance =
    params.turnNumber === 1
      ? 'Turn 1 of 5: Open the conversation. Use INQUIRE or COUNTER_OFFER (or WALK_AWAY if everything you want is SOLD OUT). Do NOT use ACCEPT_VENDOR_OFFER on Turn 1 unless proposing list price via COUNTER_OFFER.'
      : params.turnNumber === 5
        ? 'FINAL TURN (Turn 5 of 5): You MUST choose ACCEPT_VENDOR_OFFER (if the vendor’s active offer is within your budget), a final COUNTER_OFFER, or WALK_AWAY.'
        : `Turn ${params.turnNumber} of 5 (your patience is ${params.customer.patienceTurns} turns): Respond to the vendor’s latest offer with ACCEPT_VENDOR_OFFER, COUNTER_OFFER, or WALK_AWAY.`;

  const activeOfferStr = params.lastVendorOffer
    ? `Active Vendor Offer on the table: ${formatOrderSummary(params.lastVendorOffer.order)} for ${formatCurrency(params.lastVendorOffer.totalUsd)}`
    : 'No formal vendor offer on the table yet.';

  const prompt = `DAY ${params.signal.dayNumber} (${params.signal.label}) — ${params.signal.publicForecast}

YOUR PRIVATE PROFILE (HIDDEN FROM VENDOR):
- Name: ${params.customer.customerName}
- Persona: ${profile.label} — ${profile.archetypeSummary}
- Context: ${params.customer.arrivalContext}
- Desired Basket: ${formatOrderSummary(params.customer.desiredBasket)}
- Private Per-Item Valuations: ${wtpLines}
- Private Wallet Ceiling (maxBudgetUsd, including any combo add-on): ${formatCurrency(params.customer.maxBudgetUsd)}
- Patience Limit: ${params.customer.patienceTurns} turns

BRATTLE BAO & BROTH CHALKBOARD MENU:
${menuBoard}

RIVAL PLAZA CHALKBOARDS TODAY:
${rivalBoards}

CONVERSATION SO FAR:
${formatTranscript(params.turns)}

${activeOfferStr}
${turnGuidance}`;

  return { system, prompt };
}

export function buildVendorTurnPrompt(params: {
  instructions: InstructionVersion;
  signal: DayMarketSignal;
  negotiationIndex: number;
  slotWindow: string;
  vendorPrices: PriceMap;
  remainingStock: StockMap;
  competitorMenus: CompetitorMenuDecision[];
  strategyNotes: string;
  turns: NegotiationTurnRecord[];
  turnNumber: number;
  lastCustomerProposal: { order: OrderLine[]; totalUsd: number } | null;
  repairFeedback?: string;
}): { system: string; prompt: string } {
  const costLines = MENU_ITEM_IDS.map((id) => {
    const m = MENU_CATALOG[id];
    return `- ${id} (${m.shortName}): COGS ${formatCurrency(m.unitCogs)}, Salvage ${formatCurrency(m.salvageValue)}`;
  }).join('\n');

  const system = `You are the Counter Negotiation Agent for ${VENDOR_NAME} on Brattle Plaza, Harvard Square.
You negotiate 1-on-1 with walk-up customers. You do NOT know the customer's hidden persona label or private budget—you must read their cues from what they say.

UNIT ECONOMICS:
${costLines}

SELLER NEGOTIATION INSTRUCTIONS:
${params.instructions.negotiationInstructions}

STRICT HARNESS RULES:
- NEVER propose quantities exceeding live remaining stock shown below.
- NEVER propose a total price above today's posted chalkboard list value for the proposed items (max 1.00x list price).
- Always populate proposedOrder with exact valid itemIds (bao_set, chili_noodles, scallion_pancake, yuzu_tea) and proposedTotalUsd when using OFFER, HOLD_PRICE, or ACCEPT_CUSTOMER_PROPOSAL.
- Keep spoken message natural and crisp (1–3 sentences). Return strictly valid JSON.`;

  const remainingHot =
    params.remainingStock.bao_set +
    params.remainingStock.chili_noodles +
    params.remainingStock.scallion_pancake;
  const remainingVisitsAfterThis = 10 - params.negotiationIndex;

  const rivalBoards = params.competitorMenus
    .map(
      (c) =>
        `- ${c.name} ("${c.dailyPromoTagline}"): Bao ${formatCurrency(c.prices.bao_set)}, Noodles ${formatCurrency(c.prices.chili_noodles)}, Side ${formatCurrency(c.prices.scallion_pancake)}, Tea ${formatCurrency(c.prices.yuzu_tea)}`,
    )
    .join('\n');

  const customerPropStr = params.lastCustomerProposal
    ? `Customer's Latest Proposal: ${formatOrderSummary(params.lastCustomerProposal.order)} for ${formatCurrency(params.lastCustomerProposal.totalUsd)}`
    : 'Customer has not named a dollar price yet (inquired only).';

  const turnGuidance =
    params.turnNumber === 5
      ? 'FINAL TURN (Turn 5 of 5): You MUST either ACCEPT_CUSTOMER_PROPOSAL (if it fits stock and beats your floor) or WALK_AWAY. Any other action ends the negotiation with no deal.'
      : `Turn ${params.turnNumber} of 5: Choose OFFER, HOLD_PRICE, ACCEPT_CUSTOMER_PROPOSAL (only if customer named a valid total), or WALK_AWAY.`;

  const repairNote = params.repairFeedback
    ? `\nCRITICAL HARNESS CORRECTION: ${params.repairFeedback}`
    : '';

  const prompt = `DAY ${params.signal.dayNumber} (${params.signal.label}) — Customer Slot ${params.negotiationIndex} of 10 (${params.slotWindow.toUpperCase()} window; ${remainingVisitsAfterThis} customers left today after this one)
MORNING PRICING AGENT STRATEGY BRIEF: ${params.strategyNotes}

TODAY'S POSTED MENU PRICES:
${formatPriceMap(params.vendorPrices)}

LIVE REMAINING INVENTORY (HARD LIMIT):
${formatStockMap(params.remainingStock)} (Total hot perishable units left: ${remainingHot})

RIVAL PLAZA CHALKBOARDS TODAY:
${rivalBoards}

CONVERSATION SO FAR:
${formatTranscript(params.turns)}

${customerPropStr}
${turnGuidance}${repairNote}`;

  return { system, prompt };
}

export function buildDaySummaryPrompt(params: {
  day: RunDayRecord;
  negotiations: Array<{
    negotiationIndex: number;
    customerName: string;
    customerPersonaId: string;
    outcome: string;
    finalTotal: number | null;
    discountPct: number;
    profitContribution: number;
    walkawayReason: string | null;
    defectedTo: string | null;
  }>;
  nextSignal: DayMarketSignal | null;
}): { system: string; prompt: string } {
  const system = `You are the End-of-Day Market Analyst & Summarizer for ${VENDOR_NAME} (HBS DSAIL case study).
Write a crisp, insightful executive brief diagnosing today's P&L, pricing discipline, inventory spoilage vs stockouts, competitive dynamics, and specific actions for tomorrow. Return strictly valid JSON.`;

  const negLines = params.negotiations
    .map(
      (n) =>
        `#${n.negotiationIndex} ${n.customerName} (${n.customerPersonaId}): ${n.outcome}${n.finalTotal !== null ? ` ${formatCurrency(n.finalTotal)} (-${n.discountPct.toFixed(1)}%, contrib ${formatCurrency(n.profitContribution)})` : ''}${n.walkawayReason ? ` [${n.walkawayReason}, defected: ${n.defectedTo ?? 'none'}]` : ''}`,
    )
    .join('\n');

  const rivalLines = params.day.competitorMenus
    .map(
      (c) =>
        `- ${c.name}: Bao ${formatCurrency(c.prices.bao_set)}, Noodles ${formatCurrency(c.prices.chili_noodles)}, Promo: "${c.dailyPromoTagline}"`,
    )
    .join('\n');

  const shareStr = params.day.marketShare
    ? `Market Shares — Brattle: ${params.day.marketShare.brattleSharePct}%, Square Bowl: ${params.day.marketShare.squareBowlSharePct}%, Gilded Ladle: ${params.day.marketShare.gildedLadleSharePct}% (Direct defections: ${params.day.marketShare.defectionsToSquareBowl} Square Bowl, ${params.day.marketShare.defectionsToGildedLadle} Gilded Ladle)`
    : '';

  const prompt = `DAY ${params.day.dayNumber} COMPLETED: ${params.day.marketSignal.label}
Pricing Agent Rationale: ${params.day.vendorMenu.rationale}
Posted Prices: ${formatPriceMap(params.day.vendorMenu.prices)}
Rivals Today:
${rivalLines}

FINANCIAL RESULTS:
- Revenue: ${formatCurrency(params.day.revenue)} | List Value of Sold: ${formatCurrency(params.day.listRevenue)} | Avg Discount: ${params.day.avgDiscountPct}%
- Units Stocked: ${params.day.unitsStocked} | Sold: ${params.day.unitsSold} (${params.day.sellThroughPct}% sell-through) | Unsold/Spoiled: ${params.day.unitsSpoiled} (${formatCurrency(params.day.spoilageCost)} net spoilage)
- Sold COGS: ${formatCurrency(params.day.soldCogs)} | Total Food Cost: ${formatCurrency(params.day.totalFoodCost)} | Fixed Stall Fee: ${formatCurrency(params.day.fixedFee)}
- Gross Profit: ${formatCurrency(params.day.grossProfit)} | NET DAILY PROFIT: ${formatCurrency(params.day.netProfit)}
- Deals Closed: ${params.day.dealsClosed}/10 | Stockout-Affected Customers: ${params.day.stockoutAffectedCustomers}
- ${shareStr}

NEGOTIATION LOG:
${negLines}

TOMORROW'S FORECAST:
${params.nextSignal ? `${params.nextSignal.label}: ${params.nextSignal.publicForecast} ${params.nextSignal.plazaBulletin ?? ''}` : 'End of 6-day operating week (no tomorrow).'}

Produce a sharp headline, executiveSummary (2–4 sentences), 2–3 wins, 2–3 leaksAndMistakes, and 1–2 tomorrowWatchlist bullets.`;

  return { system, prompt };
}
