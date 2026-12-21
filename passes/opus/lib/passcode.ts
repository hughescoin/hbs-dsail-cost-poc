import { createHash, timingSafeEqual } from 'node:crypto';

// Starting a run can require a passcode; viewing stays open (spec decision 6).
// RUN_PASSCODE_REQUIRED=true turns the check on. If it's on and RUN_PASSCODE is
// missing, every run is blocked.

export function passcodeRequired(): boolean {
  return process.env.RUN_PASSCODE_REQUIRED === 'true';
}

function same(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export type PasscodeCheck = { ok: true } | { ok: false; status: number; error: string };

export function checkPasscode(given: unknown): PasscodeCheck {
  if (!passcodeRequired()) return { ok: true };
  const expected = process.env.RUN_PASSCODE;
  if (!expected) return { ok: false, status: 503, error: 'Runs are blocked: a passcode is required but none is set on the server.' };
  if (typeof given !== 'string' || !given || !same(given, expected)) {
    return { ok: false, status: 401, error: 'Wrong passcode. The run was not started.' };
  }
  return { ok: true };
}
