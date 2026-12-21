import type { RunStatus } from './types';

export { money } from './config';

export function pct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits)}%`;
}

export function when(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function minutes(ms: number | undefined): string {
  if (!ms) return '';
  const m = ms / 60000;
  return m < 1 ? `${Math.round(ms / 1000)} s` : `${m.toFixed(1)} min`;
}

export const STATUS_LABEL: Record<RunStatus, string> = {
  running: 'Running',
  done: 'Done',
  'stopped-budget': 'Stopped: budget reached',
  failed: 'Failed',
};

export const STATUS_TAG: Record<RunStatus, string> = {
  running: 'sky',
  done: 'sage',
  'stopped-budget': 'pink',
  failed: 'red',
};
