import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { APICallError } from 'ai';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BudgetReachedError,
  MissingGatewayKeyError,
  classifyGatewayError,
  sanitizeErrorMessage,
} from '@/lib/ai/errors';
import { isStubModeEnabled } from '@/lib/ai/stub';
import { getRepository } from '@/lib/db';
import {
  advanceRunOneStep,
  executeDaySetup,
  executeNegotiation,
} from '@/lib/simulation/engine';

describe('Gateway Error Classifier & Secret Sanitization', () => {
  it('detects HTTP 402 APICallError and nested BudgetReachedError', () => {
    const err402 = new APICallError({
      message: 'Quota exceeded',
      url: 'https://ai-gateway.vercel.sh/v4/ai',
      requestBodyValues: {},
      statusCode: 402,
      responseBody: '{"error":{"type":"quota_for_entity_exceeded"}}',
      isRetryable: false,
    });
    const res = classifyGatewayError(err402);
    expect(res.kind).toBe('budget_reached');
    expect(res.statusCode).toBe(402);
    expect(res.code).toBe('quota_for_entity_exceeded');

    const wrapped = new Error('Wrapper error', {
      cause: new BudgetReachedError('insufficient_funds', 'Balance depleted'),
    });
    const res2 = classifyGatewayError(wrapped);
    expect(res2.kind).toBe('budget_reached');
    expect(res2.code).toBe('insufficient_funds');
  });

  it('classifies auth vs retryable errors accurately', () => {
    expect(classifyGatewayError(new MissingGatewayKeyError()).kind).toBe('auth');

    const err429 = new APICallError({
      message: 'Too many requests',
      url: 'https://ai-gateway.vercel.sh/v4/ai',
      requestBodyValues: {},
      statusCode: 429,
      responseHeaders: { 'retry-after': '12' },
      isRetryable: true,
    });
    const res429 = classifyGatewayError(err429);
    expect(res429.kind).toBe('retryable');
    expect(res429.retryAfterSeconds).toBe(12);
  });

  it('redacts Bearer tokens and API keys from persisted error messages', () => {
    const dirty =
      'Gateway failed with Authorization: Bearer vck_secretToken1234567890 and api_key=sk_live_abc123456789';
    const cleaned = sanitizeErrorMessage(dirty);
    expect(cleaned).not.toContain('vck_secretToken');
    expect(cleaned).not.toContain('sk_live_abc');
    expect(cleaned).toContain('[REDACTED]');
  });
});

describe('Stub Mode Vercel Guard', () => {
  const origEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...origEnv };
  });

  it('never enables stub mode on Vercel production or preview even if flag is set', () => {
    process.env.SIMULATION_STUB_MODE = 'true';
    process.env.VERCEL_ENV = 'production';
    expect(isStubModeEnabled()).toBe(false);

    process.env.VERCEL_ENV = 'preview';
    expect(isStubModeEnabled()).toBe(false);

    delete process.env.VERCEL_ENV;
    expect(isStubModeEnabled()).toBe(true);
  });
});

describe('End-to-End Stubbed Engine, Idempotency (C3) & HTTP 402 Halt', () => {
  const origEnv = { ...process.env };
  let tmpFile = '';

  beforeEach(async () => {
    tmpFile = path.join(
      os.tmpdir(),
      `hbs-neon-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`,
    );
    delete process.env.VERCEL_ENV;
    process.env.SIMULATION_STUB_MODE = 'true';
    process.env.SIMULATION_STORAGE = 'file';
    process.env.SIMULATION_FILE_PATH = tmpFile;
  });

  afterEach(async () => {
    process.env = { ...origEnv };
    await fs.rm(tmpFile, { force: true }).catch(() => {});
  });

  it(
    'completes a full 6-day run and preserves idempotency on duplicate step execution',
    { timeout: 60_000 },
    async () => {
    const repo = getRepository();
    const run = await repo.createRun({
      env: 'development',
      mode: 'full',
      isStub: true,
      instructionVersionId: 'v1',
      modelId: 'google/gemini-4-neon',
      totalDays: 6,
      negotiationsPerDay: 10,
      maxTurnsPerNegotiation: 5,
    });

    // Run all 73 steps through advanceRunOneStep
    let safety = 0;
    let done = false;
    while (!done && safety < 100) {
      const res = await advanceRunOneStep(run.id);
      done = res.done;
      safety += 1;
    }

    expect(done).toBe(true);
    const detail = await repo.getRunDetail(run.id);
    expect(detail).not.toBeNull();
    expect(detail!.run.status).toBe('completed');
    expect(detail!.days).toHaveLength(6);
    expect(detail!.negotiations).toHaveLength(60);
    expect(detail!.run.totalModelCalls).toBeGreaterThan(150);

    const callsBeforeReplay = detail!.run.totalModelCalls;
    const invBeforeReplay = { ...detail!.days[0].remainingInventory };

    // C3 Idempotency check: re-running completed setup & negotiation changes NOTHING
    await executeDaySetup(run.id, 1);
    await executeNegotiation(run.id, 1, 1);

    const afterDetail = await repo.getRunDetail(run.id);
    expect(afterDetail!.run.totalModelCalls).toBe(callsBeforeReplay);
    expect(afterDetail!.days[0].remainingInventory).toEqual(invBeforeReplay);
  });

  it('halts cleanly on HTTP 402 budget_reached while preserving Day 1 results', async () => {
    const repo = getRepository();
    const run = await repo.createRun({
      env: 'development',
      mode: 'full',
      isStub: true,
      instructionVersionId: 'v1',
      modelId: 'google/gemini-4-neon',
      totalDays: 6,
      negotiationsPerDay: 10,
      maxTurnsPerNegotiation: 5,
    });

    let caughtBudget = false;
    for (let i = 0; i < 30; i += 1) {
      try {
        const step = await advanceRunOneStep(run.id, {
          stubScenario: 'budget_reached',
        });
        if (step.done) break;
      } catch (err) {
        if (classifyGatewayError(err).kind === 'budget_reached') {
          caughtBudget = true;
          break;
        }
        throw err;
      }
    }

    expect(caughtBudget).toBe(true);
    const detail = await repo.getRunDetail(run.id);
    expect(detail!.run.status).toBe('budget_reached');
    expect(detail!.run.errorCode).toBe('quota_for_entity_exceeded');
    expect(detail!.days[0].status).toBe('completed');
    expect(detail!.days[1].status).toBe('halted');
  });
});
