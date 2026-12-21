import { AGENT_ROLES, LIST_PRICE_PER_MTOK } from './config';
import type { CallLog, Usage, UsageByAgent } from './types';

export function emptyUsage(): Usage {
  return { calls: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, ms: 0 };
}

export function emptyUsageByAgent(): UsageByAgent {
  return Object.fromEntries(AGENT_ROLES.map((r) => [r, emptyUsage()])) as UsageByAgent;
}

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    calls: a.calls + b.calls,
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    reasoningTokens: a.reasoningTokens + b.reasoningTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
    ms: a.ms + b.ms,
  };
}

export function mergeUsage(...all: UsageByAgent[]): UsageByAgent {
  const out = emptyUsageByAgent();
  for (const u of all) for (const r of AGENT_ROLES) out[r] = addUsage(out[r], u[r]);
  return out;
}

export function totalUsage(u: UsageByAgent): Usage {
  return AGENT_ROLES.reduce((acc, r) => addUsage(acc, u[r]), emptyUsage());
}

export function usageFromCalls(calls: CallLog[]): UsageByAgent {
  const out = emptyUsageByAgent();
  for (const c of calls) {
    const u = out[c.role];
    u.calls += 1;
    u.inputTokens += c.inputTokens;
    u.outputTokens += c.outputTokens;
    u.reasoningTokens += c.reasoningTokens;
    u.cacheReadTokens += c.cacheReadTokens;
    u.cacheWriteTokens += c.cacheWriteTokens;
    u.ms += c.ms;
  }
  return out;
}

/** List-price estimate. The ledger uses the Gateway report, not this. */
export function estimateCost(u: Usage): number {
  return (u.inputTokens * LIST_PRICE_PER_MTOK.input + u.outputTokens * LIST_PRICE_PER_MTOK.output) / 1_000_000;
}
