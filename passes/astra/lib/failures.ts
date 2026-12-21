import type { Run } from "./market";

// Store only a classification, never SDK exception bodies, headers or prompts.
export function failure(error: unknown) {
  const seen = new Set<unknown>();
  let timeout = false,
    status: number | undefined;
  const pending = [error];
  while (pending.length) {
    const item = pending.pop();
    if (!item || typeof item !== "object" || seen.has(item)) continue;
    seen.add(item);
    const e = item as {
      name?: string;
      statusCode?: number;
      status?: number;
      cause?: unknown;
      lastError?: unknown;
      errors?: unknown[];
    };
    const code = e.statusCode ?? e.status;
    if (code === 402) return "budget";
    if (typeof code === "number") status = code;
    if (
      code === 408 ||
      code === 504 ||
      e.name === "TimeoutError" ||
      e.name === "AbortError"
    )
      timeout = true;
    pending.push(e.cause, e.lastError);
    if (Array.isArray(e.errors)) pending.push(...e.errors);
  }
  return timeout ? "timeout" : status ? `HTTP ${status}` : "decision error";
}
export function recordFailure(r: Run, error: unknown, lastAttempt: boolean) {
  const why = failure(error);
  r.issues.push(
    `${new Date().toISOString()} · decision ${r.calls + 1} · ${why}`,
  );
  if (why === "budget" || lastAttempt || /^HTTP 4(?!08|29)/.test(why)) {
    r.status = why === "budget" ? "budget" : "failed";
    r.finished = Date.now();
  }
}
