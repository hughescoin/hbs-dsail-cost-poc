'use client';

import { useState, type ReactNode } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { BroadsheetCard } from '@/components/ui/primitives';

export interface ChartSeries {
  key: string;
  label: string;
  colorVar: string; // e.g. 'var(--chart-1)'
  dashArray?: string;
}

export interface ChartDatum {
  label: string;
  values: Record<string, number>;
  note?: string;
}

export function ChartCard({
  kicker,
  title,
  subtitle,
  series,
  data,
  formatValue,
  children,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  series: ChartSeries[];
  data: ChartDatum[];
  formatValue: (v: number) => string;
  children: ReactNode;
}) {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  return (
    <BroadsheetCard
      kicker={kicker}
      title={title}
      subtitle={subtitle}
      actions={
        <button
          type="button"
          onClick={() => setViewMode((m) => (m === 'chart' ? 'table' : 'chart'))}
          aria-pressed={viewMode === 'table'}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-2.5 py-1 font-mono-ledger text-[11px] font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-inset)]"
        >
          {viewMode === 'chart' ? (
            <>
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Table</span>
            </>
          ) : (
            <>
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chart</span>
            </>
          )}
        </button>
      }
    >
      {/* Legend for >= 2 series (text in ink tokens, never series colors) */}
      {series.length >= 2 && viewMode === 'chart' && (
        <div
          className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--color-ink-muted)]"
          aria-label="Chart legend"
        >
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <svg width="18" height="8" aria-hidden="true" className="shrink-0">
                <line
                  x1="1"
                  y1="4"
                  x2="17"
                  y2="4"
                  stroke={s.colorVar}
                  strokeWidth="2.5"
                  strokeDasharray={s.dashArray}
                  strokeLinecap="round"
                />
              </svg>
              <span>{s.label}</span>
            </span>
          ))}
        </div>
      )}

      {viewMode === 'chart' ? (
        children
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border-strong)] font-mono-ledger text-[11px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Period
                </th>
                {series.map((s) => (
                  <th
                    key={s.key}
                    scope="col"
                    className="py-2 px-2 text-right font-medium"
                  >
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {data.map((row) => (
                <tr key={row.label}>
                  <th
                    scope="row"
                    className="py-2 pr-3 font-medium text-[var(--color-ink)]"
                  >
                    {row.label}
                  </th>
                  {series.map((s) => (
                    <td
                      key={s.key}
                      className="num py-2 px-2 text-right font-mono-ledger text-[var(--color-ink)]"
                    >
                      {formatValue(row.values[s.key] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </BroadsheetCard>
  );
}

function niceBounds(values: number[], forceZeroMin = false): { min: number; max: number; ticks: number[] } {
  const finite = values.filter((v) => Number.isFinite(v));
  const rawMin = finite.length > 0 ? Math.min(...finite) : 0;
  const rawMax = finite.length > 0 ? Math.max(...finite) : 10;

  let min = forceZeroMin ? Math.min(0, rawMin) : rawMin;
  let max = Math.max(rawMax, forceZeroMin ? 1 : rawMin + 1);
  if (max === min) {
    max = min + 10;
  }

  const range = max - min;
  const roughStep = range / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep || 1)));
  const residual = roughStep / mag;
  const step =
    residual <= 1.2
      ? mag
      : residual <= 2.5
        ? 2 * mag
        : residual <= 5
          ? 5 * mag
          : 10 * mag;

  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;

  const ticks: number[] = [];
  for (let v = min; v <= max + step * 0.01; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return { min, max, ticks };
}

export function SingleAxisLineChart({
  series,
  data,
  formatY,
  ariaLabel,
  forceZeroMin = false,
  fixedMax,
}: {
  series: ChartSeries[];
  data: ChartDatum[];
  formatY: (v: number) => string;
  ariaLabel: string;
  forceZeroMin?: boolean;
  fixedMax?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const activeIdx = hoveredIdx ?? focusedIdx ?? pinnedIdx;

  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-[var(--color-ink-muted)]">
        No daily data yet.
      </p>
    );
  }

  const width = 560;
  const height = 240;
  const pad = { top: 18, right: 20, bottom: 34, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = data.flatMap((d) => series.map((s) => d.values[s.key] ?? 0));
  const computed = niceBounds(allValues, forceZeroMin);
  const yMin = computed.min;
  const yMax = fixedMax !== undefined ? Math.max(fixedMax, computed.max) : computed.max;
  const yTicks =
    fixedMax !== undefined && yMin === 0 && fixedMax === 100
      ? [0, 25, 50, 75, 100]
      : computed.ticks;

  const xFor = (idx: number) =>
    data.length === 1
      ? pad.left + plotW / 2
      : pad.left + (idx / (data.length - 1)) * plotW;

  const yFor = (v: number) =>
    pad.top + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;

  const activeDatum = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        className="h-auto w-full select-none"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {/* Hairline solid horizontal gridlines */}
        {yTicks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke={tick === 0 ? 'var(--color-border-strong)' : 'var(--color-gridline)'}
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--color-ink-subtle)"
                fontSize="10.5"
                className="num font-mono-ledger"
              >
                {formatY(tick)}
              </text>
            </g>
          );
        })}

        {/* X-axis labels */}
        {data.map((d, idx) => (
          <text
            key={d.label}
            x={xFor(idx)}
            y={height - 10}
            textAnchor="middle"
            fill="var(--color-ink-subtle)"
            fontSize="11"
            className="font-mono-ledger"
          >
            {d.label}
          </text>
        ))}

        {/* Hover / focus / pinned crosshair */}
        {activeIdx !== null && (
          <line
            x1={xFor(activeIdx)}
            y1={pad.top}
            x2={xFor(activeIdx)}
            y2={pad.top + plotH}
            stroke={focusedIdx === activeIdx ? 'var(--color-accent)' : 'var(--color-border-strong)'}
            strokeWidth={focusedIdx === activeIdx ? '1.75' : '1'}
          />
        )}

        {/* Series 2px lines + r=4 surface-ringed markers */}
        {series.map((s) => {
          const pts = data.map((d, idx) => `${xFor(idx).toFixed(1)},${yFor(d.values[s.key] ?? 0).toFixed(1)}`);
          return (
            <g key={s.key}>
              <polyline
                fill="none"
                stroke={s.colorVar}
                strokeWidth="2"
                strokeDasharray={s.dashArray}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={pts.join(' ')}
              />
              {data.map((d, idx) => (
                <circle
                  key={`${s.key}-${d.label}`}
                  cx={xFor(idx)}
                  cy={yFor(d.values[s.key] ?? 0)}
                  r={activeIdx === idx ? 5.2 : 4}
                  fill={s.colorVar}
                  stroke="var(--color-surface)"
                  strokeWidth="2"
                />
              ))}
            </g>
          );
        })}

        {/* Generous interactive hit columns (keyboard focusable + click/Enter pinning) */}
        {data.map((d, idx) => {
          const colW = data.length === 1 ? plotW : plotW / data.length;
          const x = Math.max(pad.left, xFor(idx) - colW / 2);
          return (
            <rect
              key={`hit-${d.label}`}
              x={x}
              y={pad.top}
              width={colW}
              height={plotH}
              fill="transparent"
              stroke={focusedIdx === idx ? 'var(--color-accent)' : 'none'}
              strokeWidth={focusedIdx === idx ? '1.5' : '0'}
              rx="4"
              tabIndex={0}
              role="button"
              aria-pressed={pinnedIdx === idx}
              aria-label={`${d.label}: ${series.map((s) => `${s.label} ${formatY(d.values[s.key] ?? 0)}`).join(', ')}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setFocusedIdx(idx)}
              onBlur={() => setFocusedIdx((prev) => (prev === idx ? null : prev))}
              onClick={() => setPinnedIdx((prev) => (prev === idx ? null : idx))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setPinnedIdx((prev) => (prev === idx ? null : idx));
                }
              }}
              className="cursor-pointer"
            />
          );
        })}
      </svg>

      {/* Interactive Tooltip Readout */}
      <div className="mt-2 min-h-[28px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 py-1.5 text-xs">
        {activeDatum ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono-ledger font-semibold text-[var(--color-ink)]">
              {activeDatum.label}
            </span>
            {series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: s.colorVar }}
                />
                <span className="text-[var(--color-ink-muted)]">{s.label}:</span>
                <span className="num font-mono-ledger font-semibold text-[var(--color-ink)]">
                  {formatY(activeDatum.values[s.key] ?? 0)}
                </span>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[var(--color-ink-subtle)]">
            Hover or focus any day column to inspect exact values.
          </span>
        )}
      </div>
    </div>
  );
}

export function SingleAxisGroupedBarChart({
  series,
  data,
  formatY,
  ariaLabel,
}: {
  series: ChartSeries[];
  data: ChartDatum[];
  formatY: (v: number) => string;
  ariaLabel: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const activeIdx = hoveredIdx ?? focusedIdx ?? pinnedIdx;

  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-[var(--color-ink-muted)]">
        No daily data yet.
      </p>
    );
  }

  const width = 560;
  const height = 240;
  const pad = { top: 18, right: 16, bottom: 34, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = data.flatMap((d) => series.map((s) => d.values[s.key] ?? 0));
  const { min: yMin, max: yMax, ticks } = niceBounds(allValues, true);

  const yFor = (v: number) =>
    pad.top + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;
  const zeroY = yFor(0);

  const groupW = plotW / data.length;
  const barGap = 2; // 2px surface gap per dataviz spec
  const maxBarW = 20; // strictly <= 24px per dataviz spec
  const barW = Math.min(
    maxBarW,
    Math.max(8, (groupW * 0.72 - barGap * (series.length - 1)) / series.length),
  );

  const activeDatum = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        className="h-auto w-full select-none"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke={tick === 0 ? 'var(--color-border-strong)' : 'var(--color-gridline)'}
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--color-ink-subtle)"
                fontSize="10.5"
                className="num font-mono-ledger"
              >
                {formatY(tick)}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const groupCenter = pad.left + groupW * (idx + 0.5);
          const totalBarsW =
            series.length * barW + (series.length - 1) * barGap;
          const startX = groupCenter - totalBarsW / 2;

          return (
            <g key={d.label}>
              {activeIdx === idx && (
                <rect
                  x={pad.left + idx * groupW + 2}
                  y={pad.top}
                  width={groupW - 4}
                  height={plotH}
                  fill="var(--color-surface-alt)"
                  opacity="0.65"
                  rx="4"
                />
              )}

              {series.map((s, sIdx) => {
                const val = d.values[s.key] ?? 0;
                const x = startX + sIdx * (barW + barGap);
                const yVal = yFor(val);
                const rectY = val >= 0 ? yVal : zeroY;
                const rectH = Math.max(1.5, Math.abs(yVal - zeroY));
                const r = Math.min(4, rectH / 2, barW / 2);

                // Rounded data-end (top if >=0, bottom if <0), square at zero baseline
                const pathD =
                  val >= 0
                    ? `M ${x} ${zeroY} L ${x} ${rectY + r} Q ${x} ${rectY} ${x + r} ${rectY} L ${x + barW - r} ${rectY} Q ${x + barW} ${rectY} ${x + barW} ${rectY + r} L ${x + barW} ${zeroY} Z`
                    : `M ${x} ${zeroY} L ${x + barW} ${zeroY} L ${x + barW} ${zeroY + rectH - r} Q ${x + barW} ${zeroY + rectH} ${x + barW - r} ${zeroY + rectH} L ${x + r} ${zeroY + rectH} Q ${x} ${zeroY + rectH} ${x} ${zeroY + rectH - r} Z`;

                return <path key={s.key} d={pathD} fill={s.colorVar} />;
              })}

              <text
                x={groupCenter}
                y={height - 10}
                textAnchor="middle"
                fill="var(--color-ink-subtle)"
                fontSize="11"
                className="font-mono-ledger"
              >
                {d.label}
              </text>

              <rect
                x={pad.left + idx * groupW}
                y={pad.top}
                width={groupW}
                height={plotH}
                fill="transparent"
                stroke={focusedIdx === idx ? 'var(--color-accent)' : 'none'}
                strokeWidth={focusedIdx === idx ? '1.5' : '0'}
                rx="4"
                tabIndex={0}
                role="button"
                aria-pressed={pinnedIdx === idx}
                aria-label={`${d.label}: ${series.map((s) => `${s.label} ${formatY(d.values[s.key] ?? 0)}`).join(', ')}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setFocusedIdx(idx)}
                onBlur={() => setFocusedIdx((prev) => (prev === idx ? null : prev))}
                onClick={() => setPinnedIdx((prev) => (prev === idx ? null : idx))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setPinnedIdx((prev) => (prev === idx ? null : idx));
                  }
                }}
                className="cursor-pointer"
              />
            </g>
          );
        })}
      </svg>

      <div className="mt-2 min-h-[28px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 py-1.5 text-xs">
        {activeDatum ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono-ledger font-semibold text-[var(--color-ink)]">
              {activeDatum.label}
            </span>
            {series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-[2px]"
                  style={{ backgroundColor: s.colorVar }}
                />
                <span className="text-[var(--color-ink-muted)]">{s.label}:</span>
                <span className="num font-mono-ledger font-semibold text-[var(--color-ink)]">
                  {formatY(activeDatum.values[s.key] ?? 0)}
                </span>
              </span>
            ))}
            {activeDatum.note && (
              <span className="text-[var(--color-ink-subtle)]">· {activeDatum.note}</span>
            )}
          </div>
        ) : (
          <span className="text-[var(--color-ink-subtle)]">
            Hover or focus any day group to inspect exact values.
          </span>
        )}
      </div>
    </div>
  );
}

export function HorizontalPersonaBars({
  rows,
}: {
  rows: Array<{
    label: string;
    closeRatePct: number;
    avgDiscountPct: number;
    deals: number;
    total: number;
  }>;
}) {
  return (
    <div className="space-y-3.5 py-1">
      {rows.map((row) => (
        <div key={row.label} className="space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
            <span className="min-w-0 font-semibold text-[var(--color-ink)]">
              {row.label}
              <span className="num ml-1.5 font-mono-ledger text-[11px] font-normal text-[var(--color-ink-subtle)]">
                ({row.deals}/{row.total} deals)
              </span>
            </span>
            <span className="num shrink-0 font-mono-ledger text-[11px] text-[var(--color-ink-muted)]">
              Close {row.closeRatePct.toFixed(0)}% · Disc {row.avgDiscountPct.toFixed(1)}%
            </span>
          </div>
          <div className="space-y-1" aria-hidden="true">
            <div className="flex items-center gap-2">
              <span className="w-12 font-mono-ledger text-[10px] text-[var(--color-ink-subtle)]">
                Close
              </span>
              <div className="h-3 flex-1 overflow-hidden rounded-r-[4px] bg-[var(--color-surface-inset)]">
                <div
                  className="h-full rounded-r-[4px]"
                  style={{
                    width: `${Math.min(100, row.closeRatePct)}%`,
                    backgroundColor: 'var(--chart-4)',
                  }}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-12 font-mono-ledger text-[10px] text-[var(--color-ink-subtle)]">
                Disc
              </span>
              <div className="h-3 flex-1 overflow-hidden rounded-r-[4px] bg-[var(--color-surface-inset)]">
                <div
                  className="h-full rounded-r-[4px]"
                  style={{
                    width: `${Math.min(100, row.avgDiscountPct * 2.5)}%`,
                    backgroundColor: 'var(--chart-1)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
