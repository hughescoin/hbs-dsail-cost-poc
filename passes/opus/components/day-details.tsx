'use client';

import { useEffect, useState } from 'react';
import { ITEM_IDS, MENU, PERSONAS, STALLS } from '@/lib/config';
import { money } from '@/lib/format';
import type { DayFile, Fill, Transcript } from '@/lib/types';
import { ITEM_SPRITE, PERSONA_SPRITE, Sprite } from './sprite';
import { TranscriptView } from './transcript';

type DayData = { day: DayFile; transcripts: Transcript[] };

const cache = new Map<string, DayData>();

function outcomeLabel(t: Transcript, fill?: Fill): { text: string; tag: string } {
  const o = t.outcome;
  if (o.kind === 'deal') {
    if (fill?.unfilled) return { text: `Deal, not filled (sold out)`, tag: 'red' };
    return { text: `Deal ${o.offer.quantity} × ${MENU[o.offer.item].short} at ${money(o.offer.unitPrice)}`, tag: 'sage' };
  }
  if (o.kind === 'walk') return { text: o.to === 'nobody' ? 'Walked, bought nothing' : `Walked to ${STALLS[o.to].name}`, tag: 'orange' };
  if (o.kind === 'end') return { text: 'Seller ended', tag: 'pink' };
  return { text: 'Out of turns', tag: 'pink' };
}

export function DayDetails({ runId, day }: { runId: string; day: number }) {
  const key = `${runId}-${day}`;
  const [data, setData] = useState<DayData | null>(cache.get(key) ?? null);
  const [error, setError] = useState('');
  const [openConv, setOpenConv] = useState<number | null>(null);

  useEffect(() => {
    if (cache.has(key)) return;
    let live = true;
    fetch(`/api/runs/${runId}/days/${day}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Could not load day ${day}.`);
        return r.json() as Promise<DayData>;
      })
      .then((d) => {
        cache.set(key, d);
        if (live) setData(d);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [key, runId, day]);

  if (error) return <div className="notice error">{error}</div>;
  if (!data) return <div className="day-details muted">Loading day {day}…</div>;

  const { day: f, transcripts } = data;
  const you = f.books.you;
  const unfilled = f.settlement.fills.filter((x) => x.unfilled);
  const turned = ITEM_IDS.filter((id) => f.walkups.turnedAway[id] > 0);

  return (
    <div className="day-details" id={`day-${day}`}>
      <h3 style={{ fontSize: 22 }}>Day {day}</h3>
      <div className="day-grid">
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <h4>Evening report</h4>
          <p className="report" style={{ margin: 0 }}>
            {f.report}
          </p>
        </div>

        <div className="card">
          <h4>Your prices and stock</h4>
          <table className="mini">
            <thead>
              <tr>
                <th>Item</th>
                <th>Price</th>
                <th>Floor</th>
                <th>Stock</th>
                <th>Sold</th>
                <th>Waste</th>
              </tr>
            </thead>
            <tbody>
              {ITEM_IDS.map((id) => (
                <tr key={id}>
                  <td style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Sprite name={ITEM_SPRITE[id]} scale={1} />
                    {MENU[id].short}
                  </td>
                  <td className="num">{money(f.pricing.prices[id])}</td>
                  <td className="num">{money(f.pricing.floors[id])}</td>
                  <td className="num">{f.pricing.stock[id]}</td>
                  <td className="num">{you.units[id]}</td>
                  <td className="num">{you.waste[id]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
            <strong>Pricing note:</strong> {f.pricing.note}
            {f.pricing.source !== 'agent' && <span className="tag pink" style={{ marginLeft: 6 }}>{f.pricing.source}</span>}
          </p>
          <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
            Cash {money(f.cashStart)} → {money(you.cashEnd)}. Stock cost {money(you.cost)}.
          </p>
        </div>

        <div className="card">
          <h4>Rivals&apos; posted prices</h4>
          <table className="mini">
            <thead>
              <tr>
                <th>Item</th>
                <th>{STALLS.discounter.name}</th>
                <th>{STALLS.premium.name}</th>
              </tr>
            </thead>
            <tbody>
              {ITEM_IDS.map((id) => (
                <tr key={id}>
                  <td>{MENU[id].short}</td>
                  <td className="num">{money(f.competitors.discounter.prices[id])}</td>
                  <td className="num">{money(f.competitors.premium.prices[id])}</td>
                </tr>
              ))}
              <tr>
                <td>Profit</td>
                <td className="num">{money(f.books.discounter.profit)}</td>
                <td className="num">{money(f.books.premium.profit)}</td>
              </tr>
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
            {STALLS.discounter.name}: {f.competitors.discounter.note}
            <br />
            {STALLS.premium.name}: {f.competitors.premium.note}
          </p>
        </div>

        <div className="card">
          <h4>Settlement</h4>
          <table className="mini">
            <thead>
              <tr>
                <th>Item</th>
                <th>Haggled</th>
                <th>Walk-ups</th>
                <th>Turned away</th>
              </tr>
            </thead>
            <tbody>
              {ITEM_IDS.map((id) => (
                <tr key={id}>
                  <td>{MENU[id].short}</td>
                  <td className="num">{you.units[id] - f.walkups.served.you[id]}</td>
                  <td className="num">{f.walkups.served.you[id]}</td>
                  <td className="num">{f.walkups.turnedAway[id]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
            {unfilled.length
              ? `Unfilled deals (sold out): ${unfilled.map((u) => `customer ${u.index + 1}`).join(', ')}.`
              : 'Every agreed deal was filled.'}{' '}
            {turned.length
              ? `Walk-ups turned away: ${turned.map((id) => `${f.walkups.turnedAway[id]} ${MENU[id].short.toLowerCase()}`).join(', ')}.`
              : 'No walk-ups turned away.'}
          </p>
        </div>
      </div>

      <h4 style={{ margin: '16px 0 0', fontSize: 18 }}>The lunch line ({transcripts.length} customers, in line order)</h4>
      <div className="conv-list">
        {transcripts.map((t) => {
          const fill = f.settlement.fills.find((x) => x.index === t.index);
          const o = outcomeLabel(t, fill);
          const open = openConv === t.index;
          return (
            <div key={t.index}>
              <button className="conv-head" aria-expanded={open} onClick={() => setOpenConv(open ? null : t.index)}>
                <span className="caret">{open ? '▾' : '▸'}</span>
                <Sprite name={PERSONA_SPRITE[t.customer.persona]} scale={1} />
                <span className="who">
                  {t.index + 1}. {t.customer.name}
                </span>
                <span className="muted" style={{ fontSize: 13 }}>
                  {PERSONAS[t.customer.persona].label} · budget {money(t.customer.budget)} · {t.turns.length} messages
                </span>
                <span className="spacer" />
                <span className={`tag ${o.tag}`}>{o.text}</span>
              </button>
              {open && <TranscriptView t={t} fill={fill} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
