import {
  classifyGatewayError,
  isBudgetReachedError,
  sanitizeErrorMessage,
} from '@/lib/ai/errors';
import { callStructuredAgent } from '@/lib/ai/gateway';
import {
  CompetitorOutputSchema,
  CustomerTurnSchema,
  DaySummarySchema,
  PricingOutputSchema,
  VendorTurnSchema,
} from '@/lib/ai/schemas';
import { getRepository } from '@/lib/db';
import {
  COMPETITORS,
  FIXED_DAILY_STALL_FEE,
  getDayCustomerScenarios,
  getDayMarketSignal,
} from '@/lib/domain/catalog';
import {
  clampCompetitorPrices,
  clampMorningPlan,
  computeAllowedCustomerTotal,
  computeDailyFinancials,
  computeDailyMarketShares,
  computeOfferWtp,
  computeOrderCogs,
  computeOrderListValue,
  computeOrderUnits,
  computeRivalDefection,
  getTotalRemainingUnits,
  hasSufficientStock,
  isStockoutAffected,
  normalizeOrderLines,
  round2,
  validateAndNormalizeVendorOffer,
} from '@/lib/domain/math';
import type {
  CompetitorMenuDecision,
  NegotiationOutcome,
  NegotiationRecord,
  OrderLine,
  RunDayRecord,
  SimulationRunRecord,
  WalkawayReason,
} from '@/lib/domain/types';
import {
  buildCompetitorPrompt,
  buildCustomerTurnPrompt,
  buildDaySummaryPrompt,
  buildPricingPrompt,
  buildVendorTurnPrompt,
} from './prompts';

export interface EngineOptions {
  stubScenario?: string | null;
}

function buildLiveSnapshot(run: SimulationRunRecord, day?: RunDayRecord | null) {
  return {
    status: run.status,
    currentDay: run.currentDay,
    currentNegotiation: run.currentNegotiation,
    totalRevenue: run.totalRevenue,
    totalNetProfit: run.totalNetProfit,
    totalUnitsSold: run.totalUnitsSold,
    avgDiscountPct: run.avgDiscountPct,
    dealsClosed: run.dealsClosed,
    totalModelCalls: run.totalModelCalls,
    remainingInventory: day?.remainingInventory ?? null,
    dayRevenue: day?.revenue ?? null,
    dayNetProfit: day?.netProfit ?? null,
  };
}

export async function recordBudgetReachedHalt(params: {
  runId: string;
  dayNumber: number;
  negotiationIndex: number | null;
  code: string;
  message: string;
}): Promise<void> {
  const repo = getRepository();
  const day = await repo.getRunDay(params.runId, params.dayNumber);
  if (day && day.status !== 'completed') {
    await repo.upsertRunDay({ ...day, status: 'halted' });
  }
  if (params.negotiationIndex !== null) {
    const negId = `${params.runId}-d${params.dayNumber}-n${params.negotiationIndex}`;
    const neg = await repo.getNegotiation(negId);
    if (neg && neg.outcome === 'in_progress') {
      await repo.upsertNegotiation({
        ...neg,
        outcome: 'halted',
        completedAt: new Date().toISOString(),
      });
    }
  }
  await repo.syncRunAggregates(params.runId);
  await repo.markRunTerminal({
    runId: params.runId,
    status: 'budget_reached',
    errorCode: params.code,
    errorMessage: sanitizeErrorMessage(params.message),
  });
  const updatedRun = await repo.getRun(params.runId);
  await repo.appendEvent({
    runId: params.runId,
    dayNumber: params.dayNumber,
    negotiationIndex: params.negotiationIndex,
    eventType: 'budget_reached',
    payload: {
      code: params.code,
      message: sanitizeErrorMessage(params.message),
      snapshot: updatedRun ? buildLiveSnapshot(updatedRun, day) : null,
    },
  });
}

export async function markRunFailedIfActive(
  runId: string,
  errorCode: string,
  errorMessage: string,
): Promise<void> {
  const repo = getRepository();
  const cleanMsg = sanitizeErrorMessage(errorMessage);
  const changed = await repo.markRunTerminal({
    runId,
    status: 'failed',
    errorCode,
    errorMessage: cleanMsg,
    onlyIfActive: true,
  });
  if (!changed) return;

  const days = await repo.listRunDays(runId);
  for (const d of days) {
    if (d.status !== 'completed' && d.status !== 'halted') {
      await repo.upsertRunDay({ ...d, status: 'halted' });
    }
  }
  const negs = await repo.listNegotiations(runId);
  for (const n of negs) {
    if (n.outcome === 'in_progress') {
      await repo.upsertNegotiation({
        ...n,
        outcome: 'halted',
        completedAt: new Date().toISOString(),
      });
    }
  }
  const run = await repo.syncRunAggregates(runId);
  await repo.appendEvent({
    runId,
    dayNumber: run.currentDay || null,
    negotiationIndex: run.currentNegotiation || null,
    eventType: 'run_failed',
    payload: {
      code: errorCode,
      message: cleanMsg,
      snapshot: buildLiveSnapshot(run),
    },
  });
}

/**
 * Step 1 of each day: Morning Pricing Agent + 2 Competitor Pricing Agents in parallel (Promise.allSettled).
 * Idempotent: returns immediately if day setup is already persisted.
 */
export async function executeDaySetup(
  runId: string,
  dayNumber: number,
  options?: EngineOptions,
): Promise<RunDayRecord> {
  const repo = getRepository();
  const existing = await repo.getRunDay(runId, dayNumber);
  if (existing && existing.status !== 'pending') {
    return existing;
  }

  const run = await repo.getRun(runId);
  if (!run) throw new Error(`Run ${runId} not found`);
  const instructions = await repo.getInstructionVersion(run.instructionVersionId);
  if (!instructions) throw new Error(`Instruction version ${run.instructionVersionId} not found`);

  await repo.updateRunProgress(runId, {
    status: 'running',
    currentDay: dayNumber,
    currentNegotiation: 0,
  });

  if (dayNumber === 1) {
    await repo.appendEvent({
      runId,
      dayNumber: 1,
      negotiationIndex: null,
      eventType: 'run_started',
      payload: {
        instructionVersionId: instructions.id,
        mode: run.mode,
        snapshot: buildLiveSnapshot({ ...run, status: 'running', currentDay: 1 }),
      },
    });
  }

  const signal = getDayMarketSignal(dayNumber);
  const allDays = await repo.listRunDays(runId);
  const priorDays = allDays.filter((d) => d.dayNumber < dayNumber && d.status === 'completed');

  const pricingPrompt = buildPricingPrompt({ instructions, signal, priorDays });
  const sqPrompt = buildCompetitorPrompt({
    competitorId: 'square_bowl',
    signal,
    priorDays,
  });
  const glPrompt = buildCompetitorPrompt({
    competitorId: 'gilded_ladle',
    signal,
    priorDays,
  });

  // Run all 3 morning pricing agents concurrently with Promise.allSettled so 402 is NEVER masked (C6)
  const settled = await Promise.allSettled([
    callStructuredAgent({
      runId,
      agentRole: 'pricing',
      schema: PricingOutputSchema,
      system: pricingPrompt.system,
      prompt: pricingPrompt.prompt,
      stubContext: {
        dayNumber,
        pricingInstructions: instructions.pricingInstructions,
        stubScenario: options?.stubScenario,
      },
    }),
    callStructuredAgent({
      runId,
      agentRole: 'competitor',
      schema: CompetitorOutputSchema,
      system: sqPrompt.system,
      prompt: sqPrompt.prompt,
      stubContext: {
        dayNumber,
        competitorId: 'square_bowl',
        stubScenario: options?.stubScenario,
      },
    }),
    callStructuredAgent({
      runId,
      agentRole: 'competitor',
      schema: CompetitorOutputSchema,
      system: glPrompt.system,
      prompt: glPrompt.prompt,
      stubContext: {
        dayNumber,
        competitorId: 'gilded_ladle',
        stubScenario: options?.stubScenario,
      },
    }),
  ]);

  // Check ALL rejections for 402 first
  const rejected = settled.filter(
    (r): r is PromiseRejectedResult => r.status === 'rejected',
  );
  if (rejected.length > 0) {
    const budgetRejection = rejected.find((r) => isBudgetReachedError(r.reason));
    if (budgetRejection) {
      const classified = classifyGatewayError(budgetRejection.reason);
      await recordBudgetReachedHalt({
        runId,
        dayNumber,
        negotiationIndex: null,
        code: classified.code,
        message: classified.message,
      });
      throw budgetRejection.reason;
    }
    throw rejected[0].reason;
  }

  const pricingRes = (settled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof callStructuredAgent<typeof PricingOutputSchema>>>>).value;
  const sqRes = (settled[1] as PromiseFulfilledResult<Awaited<ReturnType<typeof callStructuredAgent<typeof CompetitorOutputSchema>>>>).value;
  const glRes = (settled[2] as PromiseFulfilledResult<Awaited<ReturnType<typeof callStructuredAgent<typeof CompetitorOutputSchema>>>>).value;

  const now = new Date().toISOString();
  await Promise.all([
    repo.recordModelCallIdempotent({
      callKey: `${runId}:d${dayNumber}:setup:pricing`,
      runId,
      dayNumber,
      negotiationIndex: null,
      agentRole: 'pricing',
      inputTokens: pricingRes.inputTokens,
      outputTokens: pricingRes.outputTokens,
      reasoningTokens: pricingRes.reasoningTokens,
      cacheReadTokens: pricingRes.cacheReadTokens,
      latencyMs: pricingRes.latencyMs,
      generationId: pricingRes.generationId,
      createdAt: now,
    }),
    repo.recordModelCallIdempotent({
      callKey: `${runId}:d${dayNumber}:setup:comp:square_bowl`,
      runId,
      dayNumber,
      negotiationIndex: null,
      agentRole: 'competitor',
      inputTokens: sqRes.inputTokens,
      outputTokens: sqRes.outputTokens,
      reasoningTokens: sqRes.reasoningTokens,
      cacheReadTokens: sqRes.cacheReadTokens,
      latencyMs: sqRes.latencyMs,
      generationId: sqRes.generationId,
      createdAt: now,
    }),
    repo.recordModelCallIdempotent({
      callKey: `${runId}:d${dayNumber}:setup:comp:gilded_ladle`,
      runId,
      dayNumber,
      negotiationIndex: null,
      agentRole: 'competitor',
      inputTokens: glRes.inputTokens,
      outputTokens: glRes.outputTokens,
      reasoningTokens: glRes.reasoningTokens,
      cacheReadTokens: glRes.cacheReadTokens,
      latencyMs: glRes.latencyMs,
      generationId: glRes.generationId,
      createdAt: now,
    }),
  ]);

  const clampedVendor = clampMorningPlan(
    pricingRes.object.prices,
    pricingRes.object.stock,
  );
  const clampedSq = clampCompetitorPrices('square_bowl', sqRes.object.prices);
  const clampedGl = clampCompetitorPrices('gilded_ladle', glRes.object.prices);

  const competitorMenus: CompetitorMenuDecision[] = [
    {
      competitorId: 'square_bowl',
      name: COMPETITORS.square_bowl.name,
      prices: clampedSq.prices,
      dailyPromoTagline: sqRes.object.dailyPromoTagline,
      rationale: sqRes.object.rationale,
    },
    {
      competitorId: 'gilded_ladle',
      name: COMPETITORS.gilded_ladle.name,
      prices: clampedGl.prices,
      dailyPromoTagline: glRes.object.dailyPromoTagline,
      rationale: glRes.object.rationale,
    },
  ];

  const unitsStocked =
    clampedVendor.stock.bao_set +
    clampedVendor.stock.chili_noodles +
    clampedVendor.stock.scallion_pancake +
    clampedVendor.stock.yuzu_tea;

  const dayRecord: RunDayRecord = {
    runId,
    dayNumber,
    status: 'negotiating',
    marketSignal: signal,
    vendorMenu: {
      prices: clampedVendor.prices,
      stock: clampedVendor.stock,
      strategyNotes: pricingRes.object.strategyNotes,
      rationale: pricingRes.object.rationale,
    },
    competitorMenus,
    remainingInventory: { ...clampedVendor.stock },
    revenue: 0,
    listRevenue: 0,
    discountUsd: 0,
    avgDiscountPct: 0,
    soldCogs: 0,
    spoilageCost: 0,
    totalFoodCost: 0,
    fixedFee: FIXED_DAILY_STALL_FEE,
    grossProfit: 0,
    netProfit: 0,
    unitsStocked,
    unitsSold: 0,
    unitsSpoiled: unitsStocked,
    sellThroughPct: 0,
    dealsClosed: 0,
    walkaways: 0,
    soldOutCount: 0,
    stockoutAffectedCustomers: 0,
    closeRatePct: 0,
    marketShare: null,
    summary: null,
    warnings: [
      ...clampedVendor.warnings,
      ...clampedSq.warnings,
      ...clampedGl.warnings,
    ],
    modelCalls: 3,
    startedAt: now,
    completedAt: null,
  };

  await repo.upsertRunDay(dayRecord);
  const updatedRun = await repo.syncRunAggregates(runId);

  await repo.appendEvent({
    runId,
    dayNumber,
    negotiationIndex: null,
    eventType: 'day_setup_completed',
    payload: {
      dayNumber,
      marketSignal: signal,
      vendorMenu: dayRecord.vendorMenu,
      competitorMenus,
      warnings: dayRecord.warnings,
      snapshot: buildLiveSnapshot(updatedRun, dayRecord),
    },
  });

  return dayRecord;
}

/**
 * Step 2..11 of each day: Execute one sequential customer negotiation (up to 5 turns per side).
 * Resume-safe & idempotent (C3): skips completed negotiations and resumes from any persisted turn on retry.
 */
export async function executeNegotiation(
  runId: string,
  dayNumber: number,
  negotiationIndex: number,
  options?: EngineOptions,
): Promise<NegotiationRecord> {
  const repo = getRepository();
  const negId = `${runId}-d${dayNumber}-n${negotiationIndex}`;
  const existingNeg = await repo.getNegotiation(negId);
  if (existingNeg && existingNeg.outcome !== 'in_progress') {
    return existingNeg;
  }

  const [run, day] = await Promise.all([
    repo.getRun(runId),
    repo.getRunDay(runId, dayNumber),
  ]);
  if (!run) throw new Error(`Run ${runId} not found`);
  if (!day) throw new Error(`Day ${dayNumber} not initialized for run ${runId}`);
  const instructions = await repo.getInstructionVersion(run.instructionVersionId);
  if (!instructions) throw new Error(`Instruction version ${run.instructionVersionId} not found`);

  const scenarios = getDayCustomerScenarios(dayNumber);
  const customer = scenarios[negotiationIndex - 1];
  if (!customer) {
    throw new Error(`No customer scenario for Day ${dayNumber} slot ${negotiationIndex}`);
  }

  await repo.updateRunProgress(runId, {
    status: 'running',
    currentDay: dayNumber,
    currentNegotiation: negotiationIndex,
  });

  const remainingStock = { ...day.remainingInventory };
  const stockoutAffected = isStockoutAffected(customer.desiredBasket, remainingStock);
  const desiredWtp = computeOfferWtp(customer, customer.desiredBasket);
  const startedAt = existingNeg?.startedAt ?? new Date().toISOString();

  const negRecord: NegotiationRecord = existingNeg ?? {
    id: negId,
    runId,
    dayNumber,
    negotiationIndex,
    slotWindow: customer.slotWindow,
    customerPersonaId: customer.personaId,
    customerName: customer.customerName,
    arrivalContext: customer.arrivalContext,
    desiredBasket: customer.desiredBasket,
    customerItemWtp: customer.itemWtp,
    customerMaxBudget: customer.maxBudgetUsd,
    customerDesiredWtp: desiredWtp,
    acceptedOrder: [],
    listValue: computeOrderListValue(customer.desiredBasket, day.vendorMenu.prices),
    finalTotal: null,
    discountUsd: 0,
    discountPct: 0,
    unitsSold: 0,
    soldCogs: 0,
    profitContribution: 0,
    outcome: 'in_progress',
    walkawayReason: null,
    defectedTo: null,
    stockoutAffected,
    turnsCount: 0,
    guardrailNotes: [],
    startedAt,
    completedAt: null,
  };

  if (!existingNeg) {
    await repo.upsertNegotiation(negRecord);
    await repo.appendEvent({
      runId,
      dayNumber,
      negotiationIndex,
      eventType: 'negotiation_started',
      payload: {
        negotiationId: negId,
        negotiationIndex,
        slotWindow: customer.slotWindow,
        customerPersonaId: customer.personaId,
        customerName: customer.customerName,
        arrivalContext: customer.arrivalContext,
        desiredBasket: customer.desiredBasket,
        stockoutAffected,
        snapshot: buildLiveSnapshot(
          { ...run, currentDay: dayNumber, currentNegotiation: negotiationIndex },
          day,
        ),
      },
    });
  }

  // Immediate sold_out if entire stall inventory is 0
  if (getTotalRemainingUnits(remainingStock) === 0) {
    const defection = computeRivalDefection(customer, day.competitorMenus);
    const settled: NegotiationRecord = {
      ...negRecord,
      outcome: 'sold_out',
      walkawayReason: 'STOCKOUT',
      defectedTo: defection.defectedTo,
      stockoutAffected: true,
      guardrailNotes: ['Entire stall inventory exhausted before customer arrival.'],
      completedAt: new Date().toISOString(),
    };
    return commitNegotiationOutcome(runId, day, settled);
  }

  // Load any persisted turns (C3: resume-safe after transient step retry!)
  const turns = await repo.listTurnsForNegotiation(negId);
  const guardrailNotes = [...negRecord.guardrailNotes];

  let lastVendorOffer: { order: OrderLine[]; totalUsd: number } | null = null;
  let lastCustomerProposal: { order: OrderLine[]; totalUsd: number } | null = null;
  let lastCustomerOrder: OrderLine[] = customer.desiredBasket;

  for (const t of turns) {
    if (t.speaker === 'seller' && t.proposedOrder.length > 0 && t.proposedTotal !== null) {
      lastVendorOffer = { order: t.proposedOrder, totalUsd: t.proposedTotal };
    }
    if (t.speaker === 'customer' && t.proposedOrder.length > 0) {
      lastCustomerOrder = t.proposedOrder;
      if (t.proposedTotal !== null && t.proposedTotal > 0) {
        lastCustomerProposal = { order: t.proposedOrder, totalUsd: t.proposedTotal };
      }
    }
  }

  let outcome: NegotiationOutcome = 'in_progress';
  let walkawayReason: WalkawayReason | null = null;
  let acceptedOrder: OrderLine[] = [];
  let finalTotal: number | null = null;
  let turnsCount = turns.reduce((m, t) => Math.max(m, t.turnNumber), 0);

  const maxTurns = run.maxTurnsPerNegotiation;

  for (let turn = 1; turn <= maxTurns && outcome === 'in_progress'; turn += 1) {
    turnsCount = turn;

    // --- CUSTOMER TURN ---
    let customerTurn = turns.find(
      (t) => t.turnNumber === turn && t.speaker === 'customer',
    );

    if (!customerTurn) {
      const custPrompt = buildCustomerTurnPrompt({
        instructions,
        signal: day.marketSignal,
        customer,
        vendorPrices: day.vendorMenu.prices,
        remainingStock,
        competitorMenus: day.competitorMenus,
        turns,
        turnNumber: turn,
        lastVendorOffer,
      });

      let custRes;
      try {
        custRes = await callStructuredAgent({
          runId,
          agentRole: 'customer',
          schema: CustomerTurnSchema,
          system: custPrompt.system,
          prompt: custPrompt.prompt,
          stubContext: {
            dayNumber,
            negotiationIndex,
            turnNumber: turn,
            customer,
            vendorPrices: day.vendorMenu.prices,
            remainingStock,
            lastVendorOffer,
            stubScenario: options?.stubScenario,
          },
        });
      } catch (err) {
        if (isBudgetReachedError(err)) {
          const c = classifyGatewayError(err);
          await recordBudgetReachedHalt({
            runId,
            dayNumber,
            negotiationIndex,
            code: c.code,
            message: c.message,
          });
        }
        throw err;
      }

      const now = new Date().toISOString();
      await repo.recordModelCallIdempotent({
        callKey: `${runId}:d${dayNumber}:n${negotiationIndex}:t${turn}:customer`,
        runId,
        dayNumber,
        negotiationIndex,
        agentRole: 'customer',
        inputTokens: custRes.inputTokens,
        outputTokens: custRes.outputTokens,
        reasoningTokens: custRes.reasoningTokens,
        cacheReadTokens: custRes.cacheReadTokens,
        latencyMs: custRes.latencyMs,
        generationId: custRes.generationId,
        createdAt: now,
      });

      let action = custRes.object.action;
      let reqOrder = normalizeOrderLines(custRes.object.requestedOrder);
      if (reqOrder.length === 0) {
        reqOrder = lastCustomerOrder;
      }
      let proposedTotal = custRes.object.proposedTotalUsd;

      // C2: On Turn 1, coerce premature ACCEPT_VENDOR_OFFER to COUNTER_OFFER at list price
      if (turn === 1 && action === 'ACCEPT_VENDOR_OFFER') {
        const listVal = computeOrderListValue(reqOrder, day.vendorMenu.prices);
        action = 'COUNTER_OFFER';
        proposedTotal = listVal;
        guardrailNotes.push('Turn 1 customer ACCEPT coerced to COUNTER_OFFER at list price.');
      }

      // C1: Enforce customer budget ceiling on COUNTER_OFFER too!
      if (action === 'COUNTER_OFFER') {
        const allowed = computeAllowedCustomerTotal(customer, reqOrder);
        if (proposedTotal === null || !Number.isFinite(proposedTotal) || proposedTotal <= 0) {
          proposedTotal = round2(Math.min(allowed, computeOrderListValue(reqOrder, day.vendorMenu.prices)));
        } else if (allowed > 0 && proposedTotal > allowed) {
          guardrailNotes.push(
            `Turn ${turn} customer counter-offer ($${proposedTotal.toFixed(2)}) exceeded private budget ceiling ($${allowed.toFixed(2)}); clamped.`,
          );
          proposedTotal = allowed;
        } else {
          proposedTotal = round2(proposedTotal);
        }
      }

      // C1: Enforce customer budget rationality on ACCEPT_VENDOR_OFFER
      if (action === 'ACCEPT_VENDOR_OFFER') {
        if (!lastVendorOffer) {
          action = 'WALK_AWAY';
          proposedTotal = null;
          guardrailNotes.push(`Turn ${turn} customer tried to accept with no active vendor offer; converted to WALK_AWAY.`);
        } else {
          const allowed = computeAllowedCustomerTotal(customer, lastVendorOffer.order);
          if (lastVendorOffer.totalUsd > allowed) {
            action = 'WALK_AWAY';
            proposedTotal = null;
            guardrailNotes.push(
              `Turn ${turn} customer accepted $${lastVendorOffer.totalUsd.toFixed(2)} above private ceiling $${allowed.toFixed(2)}; guardrail overrode to WALK_AWAY.`,
            );
          } else {
            // Price-lock: copy exact vendor offer
            reqOrder = lastVendorOffer.order;
            proposedTotal = lastVendorOffer.totalUsd;
          }
        }
      }

      // Turn 5 rule: INQUIRE is not valid on final turn
      if (turn === maxTurns && action === 'INQUIRE') {
        action = 'WALK_AWAY';
        proposedTotal = null;
        guardrailNotes.push('Turn 5 customer INQUIRE converted to WALK_AWAY.');
      }

      customerTurn = {
        negotiationId: negId,
        runId,
        dayNumber,
        turnNumber: turn,
        speaker: 'customer',
        action,
        tacticTag: null,
        proposedOrder: reqOrder,
        proposedTotal,
        message: custRes.object.message,
        internalReasoning: custRes.object.internalReasoning,
        inputTokens: custRes.inputTokens,
        outputTokens: custRes.outputTokens,
        reasoningTokens: custRes.reasoningTokens,
        cacheReadTokens: custRes.cacheReadTokens,
        latencyMs: custRes.latencyMs,
        generationId: custRes.generationId,
        createdAt: now,
      };

      await repo.saveTurnIdempotent(customerTurn);
      turns.push(customerTurn);
      const liveRun = await repo.syncRunAggregates(runId);
      await repo.appendEvent({
        runId,
        dayNumber,
        negotiationIndex,
        eventType: 'turn_completed',
        payload: {
          negotiationId: negId,
          turn: customerTurn,
          snapshot: buildLiveSnapshot(liveRun, day),
        },
      });
    }

    if (customerTurn.proposedOrder.length > 0) {
      lastCustomerOrder = customerTurn.proposedOrder;
      if (
        customerTurn.action === 'COUNTER_OFFER' &&
        customerTurn.proposedTotal !== null &&
        customerTurn.proposedTotal > 0
      ) {
        lastCustomerProposal = {
          order: customerTurn.proposedOrder,
          totalUsd: customerTurn.proposedTotal,
        };
      }
    }

    if (customerTurn.action === 'ACCEPT_VENDOR_OFFER' && lastVendorOffer) {
      outcome = 'deal';
      acceptedOrder = lastVendorOffer.order;
      finalTotal = lastVendorOffer.totalUsd;
      break;
    }

    if (customerTurn.action === 'WALK_AWAY') {
      outcome = 'walkaway';
      walkawayReason = stockoutAffected
        ? 'STOCKOUT'
        : turn >= customer.patienceTurns
          ? 'PATIENCE_EXCEEDED'
          : 'PRICE_TOO_HIGH';
      break;
    }

    // --- VENDOR TURN ---
    let vendorTurn = turns.find(
      (t) => t.turnNumber === turn && t.speaker === 'seller',
    );

    if (!vendorTurn) {
      const invokeVendor = async (repairFeedback?: string, attemptKey = 'v1') => {
        const vPrompt = buildVendorTurnPrompt({
          instructions,
          signal: day.marketSignal,
          negotiationIndex,
          slotWindow: customer.slotWindow,
          vendorPrices: day.vendorMenu.prices,
          remainingStock,
          competitorMenus: day.competitorMenus,
          strategyNotes: day.vendorMenu.strategyNotes,
          turns,
          turnNumber: turn,
          lastCustomerProposal,
          repairFeedback,
        });

        let vRes;
        try {
          vRes = await callStructuredAgent({
            runId,
            agentRole: 'negotiation',
            schema: VendorTurnSchema,
            system: vPrompt.system,
            prompt: vPrompt.prompt,
            stubContext: {
              dayNumber,
              negotiationIndex,
              turnNumber: turn,
              customer,
              vendorPrices: day.vendorMenu.prices,
              remainingStock,
              lastCustomerProposal,
              negotiationInstructions: instructions.negotiationInstructions,
              stubScenario: options?.stubScenario,
            },
          });
        } catch (err) {
          if (isBudgetReachedError(err)) {
            const c = classifyGatewayError(err);
            await recordBudgetReachedHalt({
              runId,
              dayNumber,
              negotiationIndex,
              code: c.code,
              message: c.message,
            });
          }
          throw err;
        }

        await repo.recordModelCallIdempotent({
          callKey: `${runId}:d${dayNumber}:n${negotiationIndex}:t${turn}:seller:${attemptKey}`,
          runId,
          dayNumber,
          negotiationIndex,
          agentRole: 'negotiation',
          inputTokens: vRes.inputTokens,
          outputTokens: vRes.outputTokens,
          reasoningTokens: vRes.reasoningTokens,
          cacheReadTokens: vRes.cacheReadTokens,
          latencyMs: vRes.latencyMs,
          generationId: vRes.generationId,
          createdAt: new Date().toISOString(),
        });

        return vRes;
      };

      let vRes = await invokeVendor(undefined, 'v1');
      let vAction = vRes.object.action;
      let vOrder = normalizeOrderLines(vRes.object.proposedOrder);
      let vTotal = vRes.object.proposedTotalUsd;

      // C2: Stock violation repair retry (1 attempt) for OFFER or ACCEPT_CUSTOMER_PROPOSAL
      const violatesStockOnAccept =
        vAction === 'ACCEPT_CUSTOMER_PROPOSAL' &&
        (!lastCustomerProposal ||
          !hasSufficientStock(lastCustomerProposal.order, remainingStock));
      const violatesStockOnOffer =
        (vAction === 'OFFER' || vAction === 'HOLD_PRICE') &&
        vOrder.length > 0 &&
        !hasSufficientStock(vOrder, remainingStock);

      if (violatesStockOnAccept || violatesStockOnOffer) {
        const stockText = `bao_set=${remainingStock.bao_set}, chili_noodles=${remainingStock.chili_noodles}, scallion_pancake=${remainingStock.scallion_pancake}, yuzu_tea=${remainingStock.yuzu_tea}`;
        vRes = await invokeVendor(
          `Your previous ${vAction} exceeded live remaining stock (${stockText}). Propose an order strictly within available stock (or substitute available items), or WALK_AWAY.`,
          'v2',
        );
        vAction = vRes.object.action;
        vOrder = normalizeOrderLines(vRes.object.proposedOrder);
        vTotal = vRes.object.proposedTotalUsd;
      }

      // Normalize final vendor action & offer
      let stockoutForced = false;
      if (vAction === 'ACCEPT_CUSTOMER_PROPOSAL') {
        if (
          lastCustomerProposal &&
          hasSufficientStock(lastCustomerProposal.order, remainingStock) &&
          lastCustomerProposal.totalUsd > 0
        ) {
          vOrder = lastCustomerProposal.order;
          vTotal = Math.min(
            round2(lastCustomerProposal.totalUsd),
            computeOrderListValue(lastCustomerProposal.order, day.vendorMenu.prices),
          );
        } else {
          // Still cannot fulfill customer proposal after repair
          const normalized = validateAndNormalizeVendorOffer({
            action: 'OFFER',
            rawOrder: lastCustomerProposal?.order ?? vOrder,
            rawTotalUsd: lastCustomerProposal?.totalUsd ?? vTotal,
            fallbackCustomerOrder: lastCustomerOrder,
            remainingStock,
            vendorPrices: day.vendorMenu.prices,
          });
          guardrailNotes.push(...normalized.notes);
          if (normalized.stockoutWalkaway || turn === maxTurns) {
            vAction = 'WALK_AWAY';
            vOrder = [];
            vTotal = null;
            stockoutForced = normalized.stockoutWalkaway;
          } else {
            vAction = 'OFFER';
            vOrder = normalized.order;
            vTotal = normalized.totalUsd;
          }
        }
      } else if (vAction === 'OFFER' || vAction === 'HOLD_PRICE') {
        if (turn === maxTurns) {
          vAction = 'WALK_AWAY';
          vOrder = [];
          vTotal = null;
          guardrailNotes.push(
            'Turn 5 vendor did not accept or walk away; ended as TURN_LIMIT_EXPIRED.',
          );
        } else {
          const normalized = validateAndNormalizeVendorOffer({
            action: vAction,
            rawOrder: vOrder,
            rawTotalUsd: vTotal,
            fallbackCustomerOrder: lastCustomerOrder,
            remainingStock,
            vendorPrices: day.vendorMenu.prices,
          });
          guardrailNotes.push(...normalized.notes);
          if (normalized.stockoutWalkaway) {
            vAction = 'WALK_AWAY';
            vOrder = [];
            vTotal = null;
            stockoutForced = true;
          } else {
            vOrder = normalized.order;
            vTotal = normalized.totalUsd;
          }
        }
      } else {
        vOrder = [];
        vTotal = null;
      }

      const now = new Date().toISOString();
      vendorTurn = {
        negotiationId: negId,
        runId,
        dayNumber,
        turnNumber: turn,
        speaker: 'seller',
        action: vAction,
        tacticTag: vRes.object.tacticTag,
        proposedOrder: vOrder,
        proposedTotal: vTotal,
        message: vRes.object.message,
        internalReasoning: vRes.object.internalReasoning,
        inputTokens: vRes.inputTokens,
        outputTokens: vRes.outputTokens,
        reasoningTokens: vRes.reasoningTokens,
        cacheReadTokens: vRes.cacheReadTokens,
        latencyMs: vRes.latencyMs,
        generationId: vRes.generationId,
        createdAt: now,
      };

      await repo.saveTurnIdempotent(vendorTurn);
      turns.push(vendorTurn);
      const liveRun = await repo.syncRunAggregates(runId);
      await repo.appendEvent({
        runId,
        dayNumber,
        negotiationIndex,
        eventType: 'turn_completed',
        payload: {
          negotiationId: negId,
          turn: vendorTurn,
          snapshot: buildLiveSnapshot(liveRun, day),
        },
      });

      if (stockoutForced) {
        outcome = 'walkaway';
        walkawayReason = 'STOCKOUT';
        break;
      }
    }

    if (vendorTurn.action === 'ACCEPT_CUSTOMER_PROPOSAL' && vendorTurn.proposedTotal !== null) {
      outcome = 'deal';
      acceptedOrder = vendorTurn.proposedOrder;
      finalTotal = vendorTurn.proposedTotal;
      break;
    }

    if (vendorTurn.action === 'WALK_AWAY') {
      outcome = 'walkaway';
      walkawayReason =
        turn === maxTurns && guardrailNotes.some((n) => n.includes('TURN_LIMIT_EXPIRED'))
          ? 'TURN_LIMIT_EXPIRED'
          : stockoutAffected
            ? 'STOCKOUT'
            : 'VENDOR_WALKED';
      break;
    }

    if (vendorTurn.proposedOrder.length > 0 && vendorTurn.proposedTotal !== null) {
      lastVendorOffer = {
        order: vendorTurn.proposedOrder,
        totalUsd: vendorTurn.proposedTotal,
      };
    }
  }

  if (outcome === 'in_progress') {
    outcome = 'walkaway';
    walkawayReason = 'TURN_LIMIT_EXPIRED';
  }

  const now = new Date().toISOString();
  let settled: NegotiationRecord;
  if (outcome === 'deal' && finalTotal !== null && acceptedOrder.length > 0) {
    const listVal = computeOrderListValue(acceptedOrder, day.vendorMenu.prices);
    const discountUsd = round2(Math.max(0, listVal - finalTotal));
    const discountPct = listVal > 0 ? round2((discountUsd / listVal) * 100) : 0;
    const soldCogs = computeOrderCogs(acceptedOrder);
    const profitContribution = round2(finalTotal - soldCogs);
    if (profitContribution < 0) {
      guardrailNotes.push(
        `Below-COGS settlement warning: closed at $${finalTotal.toFixed(2)} against $${soldCogs.toFixed(2)} unit COGS (${profitContribution.toFixed(2)} contribution).`,
      );
    }
    settled = {
      ...negRecord,
      acceptedOrder,
      listValue: listVal,
      finalTotal: round2(finalTotal),
      discountUsd,
      discountPct,
      unitsSold: computeOrderUnits(acceptedOrder),
      soldCogs,
      profitContribution,
      outcome: 'deal',
      walkawayReason: null,
      defectedTo: null,
      turnsCount,
      guardrailNotes,
      completedAt: now,
    };
  } else {
    const defection = computeRivalDefection(customer, day.competitorMenus);
    settled = {
      ...negRecord,
      acceptedOrder: [],
      finalTotal: null,
      discountUsd: 0,
      discountPct: 0,
      unitsSold: 0,
      soldCogs: 0,
      profitContribution: 0,
      outcome,
      walkawayReason: walkawayReason ?? 'PRICE_TOO_HIGH',
      defectedTo: defection.defectedTo,
      turnsCount,
      guardrailNotes,
      completedAt: now,
    };
  }

  return commitNegotiationOutcome(runId, day, settled);
}

async function commitNegotiationOutcome(
  runId: string,
  day: RunDayRecord,
  settled: NegotiationRecord,
): Promise<NegotiationRecord> {
  const repo = getRepository();
  const latestDay = (await repo.getRunDay(runId, day.dayNumber)) ?? day;
  const dayNegs = await repo.listNegotiations(runId, { day: latestDay.dayNumber }, false);
  const merged = [
    ...dayNegs.filter((n) => n.id !== settled.id),
    settled,
  ].sort((a, b) => a.negotiationIndex - b.negotiationIndex);

  const fin = computeDailyFinancials(latestDay.vendorMenu.stock, merged);
  const updatedDay: RunDayRecord = {
    ...latestDay,
    ...fin,
    modelCalls: latestDay.modelCalls,
  };

  const updatedRun = await repo.settleNegotiationAndSyncDay(settled, updatedDay);

  await repo.appendEvent({
    runId,
    dayNumber: latestDay.dayNumber,
    negotiationIndex: settled.negotiationIndex,
    eventType: 'negotiation_completed',
    payload: {
      negotiation: settled,
      snapshot: buildLiveSnapshot(updatedRun, updatedDay),
    },
  });

  return settled;
}

/**
 * Step 12 of each day: Compute final daily P&L, 3-vendor market shares, and run Daily Summarizer Agent.
 */
export async function executeDaySummary(
  runId: string,
  dayNumber: number,
  options?: EngineOptions,
): Promise<RunDayRecord> {
  const repo = getRepository();
  const day = await repo.getRunDay(runId, dayNumber);
  if (!day) throw new Error(`Day ${dayNumber} not found for run ${runId}`);
  if (day.status === 'completed' && day.summary) {
    return day;
  }

  const negotiations = await repo.listNegotiations(runId, { day: dayNumber }, false);
  const fin = computeDailyFinancials(day.vendorMenu.stock, negotiations);
  const marketShare = computeDailyMarketShares({
    signal: day.marketSignal,
    vendorPrices: day.vendorMenu.prices,
    dailyAvgDiscountPct: fin.avgDiscountPct,
    competitorMenus: day.competitorMenus,
    negotiations,
  });

  const preSummaryDay: RunDayRecord = {
    ...day,
    ...fin,
    status: 'summarizing',
    marketShare,
  };

  const nextSignal = dayNumber < 6 ? getDayMarketSignal(dayNumber + 1) : null;
  const sumPrompt = buildDaySummaryPrompt({
    day: preSummaryDay,
    negotiations,
    nextSignal,
  });

  let sumRes;
  try {
    sumRes = await callStructuredAgent({
      runId,
      agentRole: 'summarizer',
      schema: DaySummarySchema,
      system: sumPrompt.system,
      prompt: sumPrompt.prompt,
      stubContext: {
        dayNumber,
        stubScenario: options?.stubScenario,
      },
    });
  } catch (err) {
    if (isBudgetReachedError(err)) {
      const c = classifyGatewayError(err);
      await recordBudgetReachedHalt({
        runId,
        dayNumber,
        negotiationIndex: null,
        code: c.code,
        message: c.message,
      });
    }
    throw err;
  }

  const now = new Date().toISOString();
  await repo.recordModelCallIdempotent({
    callKey: `${runId}:d${dayNumber}:summary`,
    runId,
    dayNumber,
    negotiationIndex: null,
    agentRole: 'summarizer',
    inputTokens: sumRes.inputTokens,
    outputTokens: sumRes.outputTokens,
    reasoningTokens: sumRes.reasoningTokens,
    cacheReadTokens: sumRes.cacheReadTokens,
    latencyMs: sumRes.latencyMs,
    generationId: sumRes.generationId,
    createdAt: now,
  });

  const completedDay: RunDayRecord = {
    ...preSummaryDay,
    status: 'completed',
    summary: sumRes.object,
    completedAt: now,
  };

  await repo.upsertRunDay(completedDay);
  const updatedRun = await repo.syncRunAggregates(runId);

  await repo.appendEvent({
    runId,
    dayNumber,
    negotiationIndex: null,
    eventType: 'day_completed',
    payload: {
      day: completedDay,
      snapshot: buildLiveSnapshot(updatedRun, completedDay),
    },
  });

  return completedDay;
}

export async function finalizeRun(runId: string): Promise<SimulationRunRecord> {
  const repo = getRepository();
  await repo.syncRunAggregates(runId);
  await repo.markRunTerminal({
    runId,
    status: 'completed',
    onlyIfActive: true,
  });
  const finalRun = (await repo.getRun(runId))!;
  await repo.appendEvent({
    runId,
    dayNumber: finalRun.currentDay || null,
    negotiationIndex: null,
    eventType: 'run_completed',
    payload: {
      snapshot: buildLiveSnapshot(finalRun),
    },
  });
  return finalRun;
}

/**
 * Fallback single-step runner used by POST /api/runs/[id]/advance.
 * Inspects current DB state and executes the next pending unit idempotently.
 */
export async function advanceRunOneStep(
  runId: string,
  options?: EngineOptions,
): Promise<{ done: boolean; action: string; run: SimulationRunRecord }> {
  const repo = getRepository();
  const run = await repo.getRun(runId);
  if (!run) throw new Error(`Run ${runId} not found`);
  if (run.status === 'completed' || run.status === 'budget_reached' || run.status === 'failed') {
    return { done: true, action: `already_${run.status}`, run };
  }

  const targetDays = run.mode === 'full' ? run.totalDays : 1;
  const targetNegs =
    run.mode === 'single_negotiation' ? 1 : run.negotiationsPerDay;

  for (let d = 1; d <= targetDays; d += 1) {
    const day = await repo.getRunDay(runId, d);
    if (!day || day.status === 'pending') {
      await executeDaySetup(runId, d, options);
      return { done: false, action: `day_${d}_setup`, run: (await repo.getRun(runId))! };
    }

    for (let n = 1; n <= targetNegs; n += 1) {
      const neg = await repo.getNegotiation(`${runId}-d${d}-n${n}`);
      if (!neg || neg.outcome === 'in_progress') {
        await executeNegotiation(runId, d, n, options);
        return {
          done: false,
          action: `day_${d}_neg_${n}`,
          run: (await repo.getRun(runId))!,
        };
      }
    }

    if (day.status !== 'completed') {
      await executeDaySummary(runId, d, options);
      return { done: false, action: `day_${d}_summary`, run: (await repo.getRun(runId))! };
    }
  }

  const finalRun = await finalizeRun(runId);
  return { done: true, action: 'finalized', run: finalRun };
}
