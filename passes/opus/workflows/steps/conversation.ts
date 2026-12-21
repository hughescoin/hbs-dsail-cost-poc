import { callAgent, type CallResult } from '@/lib/agent-call';
import { checkCustomer, checkSeller } from '@/lib/checks';
import { round2, SIM } from '@/lib/config';
import { customerBriefing, negotiationBriefing, SYSTEM, type ConvContext } from '@/lib/prompts';
import { customerReplySchema, sellerReplySchema } from '@/lib/schemas';
import { stepAttempt } from '@/lib/step-meta';
import { saveTranscript } from '@/lib/storage';
import type {
  CallLog,
  ConversationOutcome,
  Customer,
  CustomerReply,
  Offer,
  SellerReply,
  TurnEntry,
  Transcript,
} from '@/lib/types';
import { usageFromCalls } from '@/lib/usage';

export type ConversationInput = {
  runId: string;
  ctx: ConvContext;
  customer: Customer;
  save: boolean;
};

function repairText(problems: string[], previous: unknown): string {
  return `

Your previous reply was rejected by the harness:
${problems.map((p) => `- ${p}`).join('\n')}
Your previous reply was: ${previous ? JSON.stringify(previous) : '(not in the required format)'}
Reply again and fix the problem.`;
}

type Checked<R> = { reply: R | null; problems: string[]; offer: Offer | null };

/**
 * One agent reply with the harness checks: one repair call on a failed check,
 * then the caller overrides the action if the repair also fails.
 */
async function replyWithRepair<R>(
  call: (extra: string, repair: boolean) => Promise<CallResult<R>>,
  check: (r: R) => { problems: string[]; offer: Offer | null },
  calls: CallLog[],
): Promise<Checked<R> & { checks: string[]; repaired: boolean; ms: number }> {
  const first = await call('', false);
  calls.push(first.log);
  let ms = first.log.ms;
  let res: Checked<R> = first.output
    ? { reply: first.output, ...check(first.output) }
    : { reply: null, problems: [first.schemaError ?? 'The reply did not match the required format.'], offer: null };
  const checks = [...res.problems];
  if (!res.problems.length) return { ...res, checks, repaired: false, ms };

  const second = await call(repairText(res.problems, first.output), true);
  calls.push(second.log);
  ms += second.log.ms;
  res = second.output
    ? { reply: second.output, ...check(second.output) }
    : { reply: null, problems: [second.schemaError ?? 'The reply did not match the required format.'], offer: null };
  checks.push(...res.problems.map((p) => `repair: ${p}`));
  return { ...res, checks, repaired: true, ms };
}

export async function conversation(input: ConversationInput): Promise<Transcript> {
  'use step';
  const { runId, ctx, customer, save } = input;
  const attempt = stepAttempt();
  const t0 = Date.now();
  const turns: TurnEntry[] = [];
  const calls: CallLog[] = [];
  let latestOffer: Offer | null = null;
  let latestProposal: Offer | null = null;
  let repairs = 0;
  let overrides = 0;
  let outcome: ConversationOutcome | null = null;

  const deal = (offer: Offer): ConversationOutcome => {
    const listPrice = ctx.prices[offer.item];
    return { kind: 'deal', offer, listPrice, discount: round2((listPrice - offer.unitPrice) / listPrice) || 0 };
  };

  for (let turn = 1; turn <= SIM.maxTurns && !outcome; turn++) {
    // Customer speaks first.
    const c = await replyWithRepair<CustomerReply>(
      (extra, repair) =>
        callAgent({
          runId,
          role: 'customer',
          system: SYSTEM.customer,
          prompt: customerBriefing(ctx, customer, turn, turns, latestOffer, latestProposal) + extra,
          schema: customerReplySchema,
          repair,
        }),
      (r) => checkCustomer(r, { budget: customer.budget, latestOffer }),
      calls,
    );
    if (c.repaired) repairs++;
    let cAction = c.reply?.action ?? 'ask';
    let cOverridden = false;
    if (c.problems.length) {
      cAction = 'ask';
      cOverridden = true;
      overrides++;
    }
    const cEntry: TurnEntry = {
      turn,
      side: 'customer',
      message: c.reply?.message ?? 'Hmm, let me think.',
      action: cAction,
      note: c.reply?.note ?? '',
      checks: c.checks,
      repaired: c.repaired,
      overridden: cOverridden,
      ms: c.ms,
    };
    if (!cOverridden && c.offer) cEntry.offer = c.offer;
    if (!cOverridden && cAction === 'walk' && c.reply?.walkTo) cEntry.walkTo = c.reply.walkTo;
    turns.push(cEntry);

    if (!cOverridden) {
      if (cAction === 'propose' && c.offer) latestProposal = c.offer;
      if (cAction === 'accept' && c.offer) outcome = deal(c.offer);
      if (cAction === 'walk' && c.reply?.walkTo) outcome = { kind: 'walk', to: c.reply.walkTo };
    }
    if (outcome) break;

    // Seller replies.
    const last = turn === SIM.maxTurns;
    const s = await replyWithRepair<SellerReply>(
      (extra, repair) =>
        callAgent({
          runId,
          role: 'negotiation',
          system: SYSTEM.negotiation,
          prompt: negotiationBriefing(ctx, turn, turns, latestOffer, latestProposal) + extra,
          schema: sellerReplySchema,
          repair,
        }),
      (r) => checkSeller(r, { prices: ctx.prices, floors: ctx.floors, stock: ctx.stock, latestProposal, latestOffer }),
      calls,
    );
    if (s.repaired) repairs++;
    let sAction = s.reply?.action ?? 'hold';
    let sOverridden = false;
    let sOffer = s.offer;
    let note = s.reply?.note ?? '';
    if (s.problems.length) {
      sAction = 'hold';
      sOffer = latestOffer;
      sOverridden = true;
      overrides++;
    }
    if (last && sAction !== 'accept' && sAction !== 'end') {
      sAction = 'end';
      sOffer = null;
      if (!sOverridden) overrides++;
      sOverridden = true;
      note = `${note} (Harness: last turn, so this counts as end.)`.trim();
    }
    const sEntry: TurnEntry = {
      turn,
      side: 'seller',
      message: s.reply?.message ?? 'Let me think about that.',
      action: sAction,
      note,
      checks: s.checks,
      repaired: s.repaired,
      overridden: sOverridden,
      ms: s.ms,
    };
    if (sOffer && sAction !== 'end') sEntry.offer = sOffer;
    turns.push(sEntry);

    if (sAction === 'offer' && sOffer) latestOffer = sOffer;
    if (sAction === 'hold' && sOffer) latestOffer = sOffer;
    if (sAction === 'accept' && sOffer) outcome = deal(sOffer);
    if (sAction === 'end') outcome = { kind: 'end' };
  }

  const transcript: Transcript = {
    runId,
    day: ctx.day,
    index: customer.index,
    customer,
    turns,
    outcome: outcome ?? { kind: 'out-of-turns' },
    calls,
    usage: usageFromCalls(calls),
    repairs,
    overrides,
    stepAttempt: attempt,
    ms: Date.now() - t0,
  };
  if (save) await saveTranscript(transcript);
  return transcript;
}
