import { describe, expect, it, vi } from 'vitest';
import { checkCustomer, checkPricing, checkSeller, fitStockToCash } from '@/lib/checks';
import { nextRunId } from '@/lib/storage';
import type { CustomerReply, SellerReply } from '@/lib/types';

const generateText = vi.fn();
vi.mock('ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('ai')>();
  return { ...actual, generateText: (...args: unknown[]) => generateText(...args) };
});

const { callAgent, BUDGET_MARKER, FATAL_MARKER } = await import('@/lib/agent-call');
const { sellerReplySchema } = await import('@/lib/schemas');

const ctx = {
  prices: { taco: 9, burrito: 11, drink: 3.5 },
  floors: { taco: 7.2, burrito: 8.8, drink: 2.8 },
  stock: { taco: 20, burrito: 12, drink: 25 },
  latestProposal: null,
  latestOffer: null,
};
const seller = (over: Partial<SellerReply>): SellerReply => ({ message: 'm', action: 'offer', item: 'taco', quantity: 1, unitPrice: 8, note: 'n', ...over });
const customer = (over: Partial<CustomerReply>): CustomerReply => ({ message: 'm', action: 'propose', item: 'taco', quantity: 1, unitPrice: 8, walkTo: null, note: 'n', ...over });

describe('seller checks', () => {
  it('passes a valid offer and rounds the price to cents', () => {
    expect(checkSeller(seller({ unitPrice: 8.004 }), ctx)).toEqual({ problems: [], offer: { item: 'taco', quantity: 1, unitPrice: 8 } });
  });
  it('fails an offer below the floor or above morning stock', () => {
    expect(checkSeller(seller({ unitPrice: 7 }), ctx).problems[0]).toMatch(/below today's floor/);
    expect(checkSeller(seller({ item: 'burrito', quantity: 13, unitPrice: 10 }), ctx).problems[0]).toMatch(/more than the morning stock/);
  });
  it('fails accept with nothing to accept, or a proposal under the floor', () => {
    expect(checkSeller(seller({ action: 'accept' }), ctx).problems[0]).toMatch(/no customer proposal/);
    const low = { ...ctx, latestProposal: { item: 'taco' as const, quantity: 1, unitPrice: 6 } };
    expect(checkSeller(seller({ action: 'accept' }), low).problems[0]).toMatch(/below today's floor/);
  });
  it('turns hold into a list-price offer for what the customer proposed', () => {
    const c = { ...ctx, latestProposal: { item: 'burrito' as const, quantity: 6, unitPrice: 9 } };
    expect(checkSeller(seller({ action: 'hold', item: null, quantity: null, unitPrice: null }), c).offer).toEqual({ item: 'burrito', quantity: 6, unitPrice: 11 });
  });
});

describe('customer checks', () => {
  it('fails a proposal or accept over budget', () => {
    expect(checkCustomer(customer({ quantity: 2 }), { budget: 10, latestOffer: null }).problems[0]).toMatch(/over your budget/);
    const offer = { item: 'burrito' as const, quantity: 7, unitPrice: 11 };
    expect(checkCustomer(customer({ action: 'accept' }), { budget: 75, latestOffer: offer }).problems[0]).toMatch(/over your budget/);
  });
  it('fails accept with no offer, and walk without a destination', () => {
    expect(checkCustomer(customer({ action: 'accept' }), { budget: 10, latestOffer: null }).problems[0]).toMatch(/no seller offer/);
    expect(checkCustomer(customer({ action: 'walk', walkTo: null }), { budget: 10, latestOffer: null }).problems[0]).toMatch(/walkTo/);
  });
});

describe('morning checks', () => {
  it('fails stock that costs more than the cash on hand and scales the fallback down', () => {
    const plan = { taco: { price: 9, stock: 40, floor: 7 }, burrito: { price: 11, stock: 20, floor: 9 }, drink: { price: 3.5, stock: 25, floor: 3 } };
    expect(checkPricing(plan, 100).join(' ')).toMatch(/more than the \$100.00 cash/);
    const fit = fitStockToCash({ taco: 40, burrito: 20, drink: 25 }, 100);
    expect(fit.taco * 2.5 + fit.burrito * 4.5 + fit.drink * 0.6).toBeLessThanOrEqual(100);
  });
});

describe('run ids', () => {
  it('continues from the highest id for the environment', () => {
    const ids = ['dev-1', 'dev-2', 'dev-10', '1', '2', 'preview-3'];
    expect(nextRunId(ids, 'development')).toBe('dev-11');
    expect(nextRunId(ids, 'production')).toBe('3');
    expect(nextRunId(ids, 'preview')).toBe('preview-4');
    expect(nextRunId([], 'production')).toBe('1');
  });
});

describe('model call errors', () => {
  const args = { runId: 'test', role: 'negotiation' as const, system: 's', prompt: 'p', schema: sellerReplySchema };

  it('turns a Gateway 402 into a FatalError marked budget reached', async () => {
    generateText.mockImplementation(async () => {
      throw Object.assign(new Error('Insufficient funds'), { statusCode: 402 });
    });
    const err = await callAgent(args).catch((e) => e);
    expect(err.name).toBe('FatalError');
    expect(err.message).toContain(BUDGET_MARKER);
  });
  it('fails the run on other 4xx errors, and lets 429 and 5xx retry', async () => {
    generateText.mockImplementation(async () => {
      throw Object.assign(new Error('bad'), { statusCode: 400 });
    });
    const e400 = await callAgent(args).catch((e) => e);
    expect(e400.name).toBe('FatalError');
    expect(e400.message).toContain(FATAL_MARKER);
    generateText.mockImplementation(async () => {
      throw Object.assign(new Error('slow down'), { lastError: { statusCode: 429 } });
    });
    const e429 = await callAgent(args).catch((e) => e);
    expect(e429.name).not.toBe('FatalError');
  });
  it('sends ZDR, the user and the tags on every call', async () => {
    generateText.mockResolvedValue({ output: seller({}), usage: { inputTokens: 10, outputTokens: 5, inputTokenDetails: {}, outputTokenDetails: {} } });
    const res = await callAgent(args);
    expect(res.log.ok).toBe(true);
    const opts = generateText.mock.lastCall?.[0];
    expect(opts.providerOptions.gateway).toEqual({
      zeroDataRetention: true,
      user: 'student-opus',
      tags: ['hbs-poc', 'pass-opus', 'run-test', 'agent-negotiation', 'env-development'],
    });
  });
});
