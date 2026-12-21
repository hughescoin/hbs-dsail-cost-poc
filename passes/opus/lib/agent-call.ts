import { generateText, NoObjectGeneratedError, NoOutputGeneratedError, Output } from 'ai';
import { FatalError } from 'workflow';
import type { z } from 'zod';
import { MODELS, PASS, type AgentRole } from './config';
import type { CallLog } from './types';

// Marker strings the workflow uses to tell a budget stop from other failures.
export const BUDGET_MARKER = 'BUDGET_REACHED';
export const FATAL_MARKER = 'MODEL_CALL_FAILED';

export function gatewayEnv(): string {
  return process.env.VERCEL_ENV ?? 'development';
}

export function gatewayOptions(runId: string, role: AgentRole) {
  return {
    gateway: {
      zeroDataRetention: true,
      user: `student-${PASS}`,
      tags: ['hbs-poc', `pass-${PASS}`, `run-${runId}`, `agent-${role}`, `env-${gatewayEnv()}`],
    },
  };
}

function statusOf(err: unknown): number | undefined {
  let x: unknown = err;
  for (let i = 0; i < 6 && x && typeof x === 'object'; i++) {
    const o = x as { statusCode?: unknown; status?: unknown; lastError?: unknown; cause?: unknown };
    if (typeof o.statusCode === 'number') return o.statusCode;
    if (typeof o.status === 'number') return o.status;
    x = o.lastError ?? o.cause;
  }
  return undefined;
}

function shortMessage(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err);
  return m.length > 300 ? `${m.slice(0, 300)}…` : m;
}

export type CallResult<T> = { output: T | null; log: CallLog; schemaError?: string };

/**
 * One agent call: one generateText with structured output.
 * - Schema mismatch: returns output null with schemaError, so the harness can repair.
 * - Gateway 402: FatalError (run stops on "budget reached").
 * - Other 4xx (not 408/429): FatalError (run fails with the message).
 * - 429, 5xx, network: the AI SDK retries; if that still fails, a plain Error, so the
 *   Workflow step is retried.
 */
export async function callAgent<S extends z.ZodType>(args: {
  runId: string;
  role: AgentRole;
  system: string;
  prompt: string;
  schema: S;
  repair?: boolean;
}): Promise<CallResult<z.infer<S>>> {
  const { runId, role, system, prompt, schema, repair = false } = args;
  const t0 = Date.now();
  const log: CallLog = {
    role,
    ms: 0,
    inputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    repair,
    ok: false,
  };
  try {
    const result = await generateText({
      model: MODELS[role],
      system,
      prompt,
      output: Output.object({ schema }),
      providerOptions: gatewayOptions(runId, role),
    });
    const u = result.usage;
    log.inputTokens = u.inputTokens ?? 0;
    log.outputTokens = u.outputTokens ?? 0;
    log.reasoningTokens = u.outputTokenDetails?.reasoningTokens ?? 0;
    log.cacheReadTokens = u.inputTokenDetails?.cacheReadTokens ?? 0;
    log.cacheWriteTokens = u.inputTokenDetails?.cacheWriteTokens ?? 0;
    log.ms = Date.now() - t0;
    const output = result.output as z.infer<S>;
    log.ok = true;
    return { output, log };
  } catch (err) {
    log.ms = Date.now() - t0;
    if (NoObjectGeneratedError.isInstance(err) || NoOutputGeneratedError.isInstance(err)) {
      const u = (err as NoObjectGeneratedError).usage;
      if (u) {
        log.inputTokens = u.inputTokens ?? 0;
        log.outputTokens = u.outputTokens ?? 0;
        log.reasoningTokens = u.outputTokenDetails?.reasoningTokens ?? 0;
        log.cacheReadTokens = u.inputTokenDetails?.cacheReadTokens ?? 0;
        log.cacheWriteTokens = u.inputTokenDetails?.cacheWriteTokens ?? 0;
      }
      log.error = 'schema';
      return { output: null, log, schemaError: `The reply did not match the required format (${shortMessage(err)}).` };
    }
    const status = statusOf(err);
    if (status === 402) {
      throw new FatalError(`${BUDGET_MARKER}: AI Gateway returned 402 (budget reached) on a ${role} call. ${shortMessage(err)}`);
    }
    if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
      throw new FatalError(`${FATAL_MARKER} ${status}: ${role} call. ${shortMessage(err)}`);
    }
    throw new Error(`${role} call failed${status ? ` (${status})` : ''}: ${shortMessage(err)}`);
  }
}
