'use client';

import { Fragment, useState } from 'react';
import { STALLS } from '@/lib/config';
import { minutes, money, pct, STATUS_LABEL, STATUS_TAG, when } from '@/lib/format';
import type { RunRecord } from '@/lib/types';
import { totalUsage } from '@/lib/usage';
import { DayDetails } from './day-details';
import { Sprite } from './sprite';

export type RunViewData = RunRecord & { workflowStatus?: string };

function Road({ daysDone, days, moving }: { daysDone: number; days: number; moving: boolean }) {
  // The truck sits at the day it's on: day 1 at the start, past day 6 at the end.
  const pos = Math.min(daysDone, days) / days;
  return (
    <div className="road" role="img" aria-label={`Day ${Math.min(daysDone + (moving ? 1 : 0), days)} of ${days}`}>
      <div className="road-marks" aria-hidden>
        {Array.from({ length: days }, (_, i) => (
          <span key={i} className={`road-mark ${i < daysDone ? 'done' : ''}`}>
            day {i + 1}
          </span>
        ))}
      </div>
      <div className={`road-truck ${moving ? 'moving' : ''}`} style={{ left: `calc(${pos * 100}% - ${pos * 108}px)` }}>
        <Sprite name="truckYou" scale={3} />
      </div>
    </div>
  );
}

function Rivals({ discounter, premium, label }: { discounter: number; premium: number; label: string }) {
  return (
    <span className="rivals-line">
      {label}:
      <span className="inline-sprite">
        <Sprite name="truckDiscounter" scale={0.5} />
      </span>
      {STALLS.discounter.name} {money(discounter)} ·
      <span className="inline-sprite">
        <Sprite name="truckPremium" scale={0.5} />
      </span>
      {STALLS.premium.name} {money(premium)}
    </span>
  );
}

function BudgetScreen({ message }: { message?: string }) {
  return (
    <div className="panel budget" role="alert">
      <Sprite name="truckYou" scale={4} />
      <h2>Budget reached</h2>
      <p style={{ maxWidth: 560, margin: '0 auto' }}>
        AI Gateway stopped this run because the spending limit for this app was reached (HTTP 402). The days that finished are saved below.
        Ask your instructor to raise the limit before you run again.
      </p>
      {message && (
        <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
          {message}
        </p>
      )}
    </div>
  );
}

export function RunView({ run }: { run: RunViewData }) {
  const [openDay, setOpenDay] = useState<number | null>(null);
  const days = run.settings.days;
  const running = run.status === 'running';
  const calls = totalUsage(run.usage).calls;
  const rows = run.results;

  return (
    <div className="panel">
      <div className="run-head">
        <div>
          <div className="run-meta">
            <span className={`tag ${STATUS_TAG[run.status]}`}>{STATUS_LABEL[run.status]}</span>
            <span className="tag">instructions {run.instructionsVersion}</span>
            <span className="tag">walk-ups {run.settings.walkupScale}×</span>
            <span className="tag">{run.model}</span>
          </div>
          <div className="stats muted" style={{ marginTop: 8 }}>
            <span>Started {when(run.createdAt)}</span>
            <span>
              {calls} AI calls{run.repairs ? `, ${run.repairs} repairs` : ''}
              {run.overrides ? `, ${run.overrides} overrides` : ''}
            </span>
            {run.stepRetries > 0 && <span>{run.stepRetries} step retries</span>}
            {run.elapsedMs ? <span>took {minutes(run.elapsedMs)}</span> : null}
          </div>
        </div>
        <div className="score">
          <div className="score-label">Total profit (score)</div>
          <div className={`score-value ${run.totals.profit < 0 ? 'neg' : ''}`}>{run.daysDone ? money(run.totals.profit) : '—'}</div>
          <div className="muted" style={{ fontSize: 13 }}>
            {run.daysDone} of {days} days
          </div>
        </div>
      </div>

      {running && (
        <>
          <Road daysDone={run.daysDone} days={days} moving />
          <p className="muted" style={{ margin: 0, fontSize: 14 }} role="status">
            Day {Math.min(run.daysDone + 1, days)} of {days} is running: morning prices, then 10 customers haggling at once. This page checks every 5 seconds.
          </p>
        </>
      )}
      {run.status === 'stopped-budget' && (
        <div style={{ marginTop: 16 }}>
          <BudgetScreen message={run.statusMessage} />
        </div>
      )}
      {run.status === 'failed' && (
        <div className="notice error" role="alert">
          This run failed{run.daysDone ? ` after ${run.daysDone} day${run.daysDone > 1 ? 's' : ''}` : ''}. {run.statusMessage}
        </div>
      )}

      <div className="table-scroll">
        <table className="results">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" className="num">
                Revenue
              </th>
              <th scope="col" className="num">
                Units
              </th>
              <th scope="col" className="num">
                Avg discount
              </th>
              <th scope="col" className="num">
                Waste
              </th>
              <th scope="col" className="num">
                Profit
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
              const r = rows.find((x) => x.day === d);
              if (!r) {
                const now = running && d === run.daysDone + 1;
                return (
                  <tr key={d} className="pending">
                    <td className="num">Day {d}</td>
                    <td colSpan={5}>{now ? 'running…' : running ? 'waiting' : '—'}</td>
                  </tr>
                );
              }
              const open = openDay === d;
              return (
                <Fragment key={d}>
                  <tr className="day-row" onClick={() => setOpenDay(open ? null : d)}>
                    <td>
                      <button className="day-toggle" aria-expanded={open} aria-controls={`day-${d}`}>
                        <span className="caret">{open ? '▾' : '▸'}</span>Day {d}
                      </button>
                    </td>
                    <td className="num">{money(r.revenue)}</td>
                    <td className="num">{r.units}</td>
                    <td className="num">{pct(r.avgDiscount, 1)}</td>
                    <td className="num">{r.waste}</td>
                    <td className="num">{money(r.profit)}</td>
                  </tr>
                  <tr className="rivals">
                    <td colSpan={6}>
                      <Rivals discounter={r.competitorProfit.discounter} premium={r.competitorProfit.premium} label="Rivals' profit" />
                    </td>
                  </tr>
                </Fragment>
              );
            })}
            <tr className="total">
              <td>
                <span className="inline-sprite">
                  <Sprite name="truckYou" scale={1} label="Pixel Tacos" />
                </span>{' '}
                Total
              </td>
              <td className="num">{money(run.totals.revenue)}</td>
              <td className="num">{run.totals.units}</td>
              <td className="num">{pct(run.totals.avgDiscount, 1)}</td>
              <td className="num">{run.totals.waste}</td>
              <td className="num">{money(run.totals.profit)}</td>
            </tr>
            <tr className="rivals">
              <td colSpan={6}>
                <Rivals discounter={run.totals.competitorProfit.discounter} premium={run.totals.competitorProfit.premium} label="Rivals' total" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
        Units and waste count meals. Average discount is on haggled sales. Click a day for its report, prices and transcripts.
      </p>

      {openDay !== null && <DayDetails key={`${run.id}-${openDay}`} runId={run.id} day={openDay} />}
    </div>
  );
}
