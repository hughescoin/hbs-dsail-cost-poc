'use client';

import { money, STATUS_LABEL, STATUS_TAG, when } from '@/lib/format';
import type { RunStatus } from '@/lib/types';

export type RunSummary = {
  id: string;
  createdAt: string;
  version: string;
  status: RunStatus;
  profit: number;
  daysDone: number;
  days: number;
  walkupScale: number;
};

export function PastRuns({ runs, current, onOpen, loading }: { runs: RunSummary[]; current: string | null; onOpen: (id: string) => void; loading: boolean }) {
  if (loading) return <div className="panel empty">Loading…</div>;
  if (!runs.length) return <div className="panel empty muted">Runs you start show up here, so you can open and compare them.</div>;
  const best = Math.max(...runs.filter((r) => r.status === 'done').map((r) => r.profit), -Infinity);
  return (
    <div className="past">
      {runs.map((r) => (
        <button key={r.id} className="past-row" aria-current={r.id === current} onClick={() => onOpen(r.id)}>
          <span className="pid">{r.id}</span>
          <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="tag">{r.version}</span>
            <span className={`tag ${STATUS_TAG[r.status]}`}>{r.status === 'running' ? `Day ${Math.min(r.daysDone + 1, r.days)} of ${r.days}` : STATUS_LABEL[r.status]}</span>
            <span className="tag">walk-ups {r.walkupScale}×</span>
            {r.status === 'done' && r.profit === best && runs.length > 1 && <span className="tag yellow">best</span>}
          </span>
          <span className="pdate muted" style={{ fontSize: 14 }}>
            {when(r.createdAt)}
          </span>
          <span className="pprofit">{r.daysDone ? money(r.profit) : '—'}</span>
        </button>
      ))}
    </div>
  );
}
