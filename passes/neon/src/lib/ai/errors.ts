import { APICallError, RetryError } from 'ai';

export class MissingGatewayKeyError extends Error {
  readonly code = 'missing_gateway_key';
  constructor(message = 'AI_GATEWAY_API_KEY is not configured.') {
    super(message);
    this.name = 'MissingGatewayKeyError';
  }
}

export class BudgetReachedError extends Error {
  readonly statusCode = 402;
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'BudgetReachedError';
    this.code = code;
  }
}

export type GatewayErrorKind = 'budget_reached' | 'auth' | 'retryable' | 'fatal';

export interface ClassifiedGatewayError {
  kind: GatewayErrorKind;
  statusCode: number | null;
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

const SECRET_PATTERNS = [
  /Bearer\s+[A-Za-z0-9._\-+/=]+/gi,
  /Authorization:\s*[^\s,;]+/gi,
  /\b(?:vck|sk|gsk|ai|vercel)_[A-Za-z0-9_\-]{8,}\b/g,
  /api[_-]?key["']?\s*[:=]\s*["']?[A-Za-z0-9._\-]{8,}/gi,
];

export function sanitizeErrorMessage(err: unknown): string {
  let raw = 'Unexpected simulation error';
  if (typeof err === 'string') {
    raw = err;
  } else if (err instanceof Error) {
    raw = err.message || err.name;
  } else if (err && typeof err === 'object' && 'message' in err) {
    raw = String((err as { message?: unknown }).message ?? raw);
  }

  let cleaned = raw;
  for (const pattern of SECRET_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[REDACTED]');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  if (cleaned.length > 480) {
    return `${cleaned.slice(0, 477)}...`;
  }
  return cleaned || 'Unexpected simulation error';
}

function collectErrorChain(err: unknown, maxDepth = 5): unknown[] {
  const seen = new Set<unknown>();
  const chain: unknown[] = [];
  const queue: Array<{ item: unknown; depth: number }> = [{ item: err, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (!current.item || current.depth > maxDepth || seen.has(current.item)) continue;
    seen.add(current.item);
    chain.push(current.item);

    if (typeof current.item === 'object') {
      const obj = current.item as Record<string, unknown>;
      if (obj.lastError) queue.push({ item: obj.lastError, depth: current.depth + 1 });
      if (obj.cause) queue.push({ item: obj.cause, depth: current.depth + 1 });
      if (Array.isArray(obj.errors)) {
        for (const sub of obj.errors) {
          queue.push({ item: sub, depth: current.depth + 1 });
        }
      }
    }
  }

  return chain;
}

function extractRetryAfter(headers: Record<string, string> | undefined): number | undefined {
  if (!headers) return undefined;
  const raw = headers['retry-after'] ?? headers['Retry-After'];
  if (!raw) return undefined;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed > 0) return Math.min(parsed, 120);
  return undefined;
}

export function classifyGatewayError(err: unknown): ClassifiedGatewayError {
  const chain = collectErrorChain(err);

  // Pass 1: Always detect HTTP 402 / Budget Reached first (never masked by wrappers)
  for (const item of chain) {
    if (item instanceof BudgetReachedError) {
      return {
        kind: 'budget_reached',
        statusCode: 402,
        code: item.code,
        message: sanitizeErrorMessage(item.message),
      };
    }

    if (APICallError.isInstance(item)) {
      const body = item.responseBody ?? '';
      if (
        item.statusCode === 402 ||
        /quota_for_entity_exceeded|insufficient_funds/i.test(body) ||
        /quota_for_entity_exceeded|insufficient_funds/i.test(item.message)
      ) {
        const code = /insufficient_funds/i.test(`${body} ${item.message}`)
          ? 'insufficient_funds'
          : 'quota_for_entity_exceeded';
        return {
          kind: 'budget_reached',
          statusCode: 402,
          code,
          message:
            code === 'insufficient_funds'
              ? 'AI Gateway credit balance depleted (HTTP 402 insufficient_funds).'
              : 'AI Gateway budget limit reached for this API key (HTTP 402 quota_for_entity_exceeded).',
        };
      }
    }

    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const status =
        typeof rec.statusCode === 'number'
          ? rec.statusCode
          : typeof rec.status === 'number'
            ? rec.status
            : null;
      const msg = typeof rec.message === 'string' ? rec.message : '';
      const body = typeof rec.responseBody === 'string' ? rec.responseBody : '';
      if (
        status === 402 ||
        /quota_for_entity_exceeded|insufficient_funds/i.test(`${msg} ${body}`)
      ) {
        const code = /insufficient_funds/i.test(`${msg} ${body}`)
          ? 'insufficient_funds'
          : 'quota_for_entity_exceeded';
        return {
          kind: 'budget_reached',
          statusCode: 402,
          code,
          message:
            code === 'insufficient_funds'
              ? 'AI Gateway credit balance depleted (HTTP 402 insufficient_funds).'
              : 'AI Gateway budget limit reached for this API key (HTTP 402 quota_for_entity_exceeded).',
        };
      }
    }
  }

  // Pass 2: Auth failures (401/403 or missing key) -> Fatal, zero retries
  for (const item of chain) {
    if (item instanceof MissingGatewayKeyError) {
      return {
        kind: 'auth',
        statusCode: 401,
        code: item.code,
        message: sanitizeErrorMessage(item.message),
      };
    }
    if (APICallError.isInstance(item) && (item.statusCode === 401 || item.statusCode === 403)) {
      return {
        kind: 'auth',
        statusCode: item.statusCode,
        code: 'gateway_auth_error',
        message: `AI Gateway rejected authentication (HTTP ${item.statusCode}). Verify AI_GATEWAY_API_KEY.`,
      };
    }
  }

  // Pass 3: Transient 429 / 5xx / timeout / RetryError -> Retryable
  for (const item of chain) {
    if (APICallError.isInstance(item)) {
      const s = item.statusCode ?? 0;
      if (s === 429 || s >= 500 || s === 408) {
        return {
          kind: 'retryable',
          statusCode: s,
          code: s === 429 ? 'rate_limited' : `upstream_${s}`,
          message: sanitizeErrorMessage(item.message),
          retryAfterSeconds: extractRetryAfter(item.responseHeaders),
        };
      }
    }
    if (RetryError.isInstance(item)) {
      return {
        kind: 'retryable',
        statusCode: null,
        code: 'retry_exhausted',
        message: sanitizeErrorMessage(item.message),
      };
    }
    if (item instanceof Error && /timeout|aborted|ECONNRESET|ETIMEDOUT|fetch failed/i.test(item.message)) {
      return {
        kind: 'retryable',
        statusCode: null,
        code: 'network_timeout',
        message: sanitizeErrorMessage(item.message),
      };
    }
  }

  return {
    kind: 'fatal',
    statusCode: null,
    code: 'simulation_error',
    message: sanitizeErrorMessage(err),
  };
}

export function isBudgetReachedError(err: unknown): boolean {
  return classifyGatewayError(err).kind === 'budget_reached';
}
