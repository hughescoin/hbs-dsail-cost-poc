'use client';

import { useMemo, useRef, useState } from 'react';
import { Download, GitCompareArrows } from 'lucide-react';
import { MODEL_CONFIG } from '@/lib/ai/config';
import { MENU_CATALOG, PERSONA_PROFILES } from '@/lib/domain/catalog';
import { formatCurrency, formatPct } from '@/lib/domain/math';
import {
  MENU_ITEM_IDS,
  type PersonaId,
  type RunDetailPayload,
} from '@/lib/domain/types';
import {
  ChartCard,
  HorizontalPersonaBars,
  SingleAxisGroupedBarChart,
  SingleAxisLineChart,
  type ChartDatum,
  type ChartSeries,
} from '@/components/charts/broadsheet-charts';
import {
  BroadsheetCard,
  BudgetReachedBanner,
  KpiTile,
  WeatherBadge,
} from '@/components/ui/primitives';

export function ResultsView({
  detail,
  canCompareVsV1,
  onCompareVsV1,
}: {
  detail: RunDetailPayload | null;
  canCompareVsV1: boolean;
  onCompareVsV1: () => void;
}) {
  const [selectedChronicleDay, setSelectedChronicleDay] = useState<number>(1);
  const chronicleTabRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const days = useMemo(() => detail?.days ?? [], [detail?.days]);
  const negotiations = useMemo(
    () => detail?.negotiations ?? [],
    [detail?.negotiations],
  );

  const priceSeries: ChartSeries[] = [
    { key: 'brattlePosted', label: 'Brattle Posted', colorVar: 'var(--chart-1)' },
    {
      key: 'brattleRealized',
      label: 'Brattle Realized Net',
      colorVar: 'var(--chart-3)',
      dashArray: '4 3',
    },
    {
      key: 'squareBowl',
      label: 'Square Bowl Express',
      colorVar: 'var(--chart-2)',
      dashArray: '6 4',
    },
    {
      key: 'gildedLadle',
      label: 'The Gilded Ladle',
      colorVar: 'var(--chart-5)',
      dashArray: '2 4',
    },
  ];

  const priceData: ChartDatum[] = useMemo(
    () =>
      days.map((d) => ({
        label: `D${d.dayNumber}`,
        values: {
          brattlePosted: d.marketShare?.brattleBenchmarkPrice ?? 0,
          brattleRealized: d.marketShare?.brattleRealizedPrice ?? 0,
          squareBowl: d.marketShare?.squareBowlBenchmarkPrice ?? 0,
          gildedLadle: d.marketShare?.gildedLadleBenchmarkPrice ?? 0,
        },
      })),
    [days],
  );

  const pnlSeries: ChartSeries[] = [
    { key: 'revenue', label: 'Revenue', colorVar: 'var(--chart-3)' },
    { key: 'foodCost', label: 'Food Cost (Sold + Spoilage)', colorVar: 'var(--chart-1)' },
    { key: 'netProfit', label: 'Net Profit', colorVar: 'var(--chart-4)' },
  ];

  const pnlData: ChartDatum[] = useMemo(
    () =>
      days.map((d) => ({
        label: `D${d.dayNumber}`,
        values: {
          revenue: d.revenue,
          foodCost: d.totalFoodCost,
          netProfit: d.netProfit,
        },
        note: `Fixed fee $${d.fixedFee.toFixed(0)}`,
      })),
    [days],
  );

  const invSeries: ChartSeries[] = [
    { key: 'sold', label: 'Units Sold', colorVar: 'var(--chart-4)' },
    { key: 'spoiled', label: 'Unsold / Spoiled', colorVar: 'var(--chart-1)' },
  ];

  const invData: ChartDatum[] = useMemo(
    () =>
      days.map((d) => ({
        label: `D${d.dayNumber}`,
        values: {
          sold: d.unitsSold,
          spoiled: d.unitsSpoiled,
        },
        note: `${d.stockoutAffectedCustomers} stockout-affected`,
      })),
    [days],
  );

  const discountSeries: ChartSeries[] = [
    { key: 'closeRate', label: 'Close Rate %', colorVar: 'var(--chart-4)' },
    {
      key: 'avgDiscount',
      label: 'Avg Discount %',
      colorVar: 'var(--chart-1)',
      dashArray: '6 4',
    },
  ];

  const discountData: ChartDatum[] = useMemo(
    () =>
      days.map((d) => ({
        label: `D${d.dayNumber}`,
        values: {
          closeRate: d.closeRatePct,
          avgDiscount: d.avgDiscountPct,
        },
      })),
    [days],
  );

  const shareSeries: ChartSeries[] = [
    { key: 'brattle', label: 'Brattle Bao & Broth', colorVar: 'var(--chart-1)' },
    {
      key: 'squareBowl',
      label: 'Square Bowl Express',
      colorVar: 'var(--chart-2)',
      dashArray: '6 4',
    },
    {
      key: 'gildedLadle',
      label: 'The Gilded Ladle',
      colorVar: 'var(--chart-5)',
      dashArray: '2 4',
    },
  ];

  const shareData: ChartDatum[] = useMemo(
    () =>
      days.map((d) => ({
        label: `D${d.dayNumber}`,
        values: {
          brattle: d.marketShare?.brattleSharePct ?? 0,
          squareBowl: d.marketShare?.squareBowlSharePct ?? 0,
          gildedLadle: d.marketShare?.gildedLadleSharePct ?? 0,
        },
      })),
    [days],
  );

  const personaBreakdown = useMemo(() => {
    const ids: PersonaId[] = [
      'time_crunched_exec',
      'loyal_regular',
      'group_orderer',
      'casual_browser',
      'bargain_hunter',
    ];
    return ids.map((id) => {
      const subset = negotiations.filter((n) => n.customerPersonaId === id);
      const deals = subset.filter((n) => n.outcome === 'deal');
      const totalList = deals.reduce((s, n) => s + n.listValue, 0);
      const totalDisc = deals.reduce((s, n) => s + n.discountUsd, 0);
      return {
        label: PERSONA_PROFILES[id].shortLabel,
        deals: deals.length,
        total: subset.length,
        closeRatePct: subset.length > 0 ? (deals.length / subset.length) * 100 : 0,
        avgDiscountPct: totalList > 0 ? (totalDisc / totalList) * 100 : 0,
      };
    });
  }, [negotiations]);

  const personaTableData: ChartDatum[] = useMemo(
    () =>
      personaBreakdown.map((p) => ({
        label: p.label,
        values: {
          closeRate: Math.round(p.closeRatePct * 10) / 10,
          avgDiscount: Math.round(p.avgDiscountPct * 10) / 10,
        },
      })),
    [personaBreakdown],
  );

  if (!detail || days.length === 0) {
    return (
      <BroadsheetCard
        kicker="Results & Chronicle"
        title="No Completed Market Days Yet"
      >
        <p className="text-sm text-[var(--color-ink-muted)]">
          Start a simulation from the masthead or Live Theater to populate the 6-day
          financial ledger, competitive benchmark charts, and daily agent stories.
        </p>
      </BroadsheetCard>
    );
  }

  const { run } = detail;
  const activeChronicle =
    days.find((d) => d.dayNumber === selectedChronicleDay) ?? days[0];

  const handleExportCsv = () => {
    const header = [
      'day',
      'day_name',
      'weather',
      'traffic_multiplier',
      'units_stocked',
      'units_sold',
      'units_spoiled',
      'spoilage_cost_usd',
      'revenue_usd',
      'food_cost_usd',
      'avg_discount_pct',
      'deals_closed',
      'close_rate_pct',
      'net_profit_usd',
    ];
    const rows = days.map((d) => [
      d.dayNumber,
      d.marketSignal.dayName,
      d.marketSignal.weather,
      d.marketSignal.trafficMultiplier.toFixed(2),
      d.unitsStocked,
      d.unitsSold,
      d.unitsSpoiled,
      d.spoilageCost.toFixed(2),
      d.revenue.toFixed(2),
      d.totalFoodCost.toFixed(2),
      d.avgDiscountPct.toFixed(2),
      d.dealsClosed,
      d.closeRatePct.toFixed(1),
      d.netProfit.toFixed(2),
    ]);
    rows.push([
      'TOTAL',
      `${days.length}_days`,
      '',
      '',
      run.totalUnitsStocked,
      run.totalUnitsSold,
      run.totalUnitsSpoiled,
      run.totalSpoilageCost.toFixed(2),
      run.totalRevenue.toFixed(2),
      run.totalFoodCost.toFixed(2),
      run.avgDiscountPct.toFixed(2),
      run.dealsClosed,
      run.closeRatePct.toFixed(1),
      run.totalNetProfit.toFixed(2),
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `marketledger-run-${run.id}-${run.instructionVersionId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {run.status === 'budget_reached' && (
        <BudgetReachedBanner
          runId={run.id}
          dayNumber={run.currentDay}
          negotiationIndex={run.currentNegotiation}
          modelCalls={run.totalModelCalls}
          errorCode={run.errorCode}
          errorMessage={run.errorMessage}
          completedDaysCount={days.filter((d) => d.status === 'completed').length}
        />
      )}

      {/* Executive Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-ledger text-[11px] uppercase tracking-[0.08em] text-[var(--color-ink-subtle)]">
            Run #{run.id} · {detail.instructionVersion.label} · {run.totalModelCalls}{' '}
            model calls
          </p>
          <h2 className="font-display text-2xl font-semibold text-[var(--color-ink)]">
            6-Day Market Performance &amp; Chronicle
          </h2>
        </div>
        {canCompareVsV1 && (
          <button
            type="button"
            onClick={onCompareVsV1}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]"
          >
            <GitCompareArrows
              className="h-4 w-4 text-[var(--color-accent)]"
              aria-hidden="true"
            />
            <span>Compare vs v1 Baseline</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiTile
          label="6-Day Net Profit"
          value={formatCurrency(run.totalNetProfit)}
          sublabel={`After $${run.totalFixedFees.toFixed(0)} stall fees`}
          emphasis={run.totalNetProfit >= 0 ? 'profit' : 'loss'}
        />
        <KpiTile
          label="Total Revenue"
          value={formatCurrency(run.totalRevenue)}
          sublabel={`List value ${formatCurrency(run.totalListRevenue)}`}
        />
        <KpiTile
          label="Units Sold"
          value={`${run.totalUnitsSold} / ${run.totalUnitsStocked}`}
          sublabel={`${formatPct(run.sellThroughPct, 0)} sell-through · ${run.totalUnitsSpoiled} spoiled`}
        />
        <KpiTile
          label="Avg Discount"
          value={formatPct(run.avgDiscountPct)}
          sublabel={`${formatCurrency(run.totalDiscountUsd)} off chalkboard`}
        />
        <KpiTile
          label="Negotiation Close Rate"
          value={formatPct(run.closeRatePct, 0)}
          sublabel={`${run.dealsClosed} deals · ${run.walkaways} walkaways`}
        />
      </div>

      {/* Consolidated 6-Day Financial Ledger Table (C8) */}
      <BroadsheetCard
        kicker="Official Operating Ledger"
        title="6-Day Financial & Operational Results Table"
        subtitle="Revenue, food cost (sold COGS + net spoilage), average discount, and net profit per simulated day"
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-3 py-1.5 font-mono-ledger text-[11px] font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-inset)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        }
      >
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[var(--color-ink)] font-mono-ledger text-[11px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                <th scope="col" className="py-2.5 pr-3 font-medium">Day</th>
                <th scope="col" className="py-2.5 px-2 font-medium">Market</th>
                <th scope="col" className="py-2.5 px-2 text-right font-medium">Prepped</th>
                <th scope="col" className="py-2.5 px-2 text-right font-medium">Sold</th>
                <th scope="col" className="py-2.5 px-2 text-right font-medium">Spoiled</th>
                <th scope="col" className="py-2.5 px-2 text-right font-medium">Revenue</th>
                <th scope="col" className="py-2.5 px-2 text-right font-medium">Food Cost</th>
                <th scope="col" className="py-2.5 px-2 text-right font-medium">Avg Disc</th>
                <th scope="col" className="py-2.5 px-2 text-right font-medium">Close Rate</th>
                <th scope="col" className="py-2.5 pl-2 text-right font-medium">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {days.map((d) => (
                <tr
                  key={d.dayNumber}
                  className="hover:bg-[var(--color-surface-alt)]"
                >
                  <th
                    scope="row"
                    className="py-2.5 pr-3 font-semibold text-[var(--color-ink)]"
                  >
                    D{d.dayNumber} · {d.marketSignal.dayName}
                  </th>
                  <td className="num py-2.5 px-2 capitalize text-[var(--color-ink-muted)]">
                    {d.marketSignal.weather} ({d.marketSignal.trafficMultiplier.toFixed(2)}×)
                  </td>
                  <td className="num py-2.5 px-2 text-right font-mono-ledger">
                    {d.unitsStocked}
                  </td>
                  <td className="num py-2.5 px-2 text-right font-mono-ledger font-semibold">
                    {d.unitsSold}
                  </td>
                  <td className="num py-2.5 px-2 text-right font-mono-ledger text-[var(--color-ink-muted)]">
                    {d.unitsSpoiled} ({formatCurrency(d.spoilageCost)})
                  </td>
                  <td className="num py-2.5 px-2 text-right font-mono-ledger">
                    {formatCurrency(d.revenue)}
                  </td>
                  <td className="num py-2.5 px-2 text-right font-mono-ledger text-[var(--color-ink-muted)]">
                    {formatCurrency(d.totalFoodCost)}
                  </td>
                  <td className="num py-2.5 px-2 text-right font-mono-ledger">
                    {formatPct(d.avgDiscountPct)}
                  </td>
                  <td className="num py-2.5 px-2 text-right font-mono-ledger">
                    {d.dealsClosed}/10 ({formatPct(d.closeRatePct, 0)})
                  </td>
                  <td
                    className={`num py-2.5 pl-2 text-right font-mono-ledger font-semibold ${
                      d.netProfit >= 0
                        ? 'text-[var(--color-profit)]'
                        : 'text-[var(--color-loss)]'
                    }`}
                  >
                    {formatCurrency(d.netProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--color-ink)] bg-[var(--color-surface-alt)] font-semibold">
                <th scope="row" className="py-2.5 pr-3 text-[var(--color-ink)]">
                  6-Day Total
                </th>
                <td className="py-2.5 px-2 text-[var(--color-ink-muted)]">
                  {days.length} day{days.length === 1 ? '' : 's'}
                </td>
                <td className="num py-2.5 px-2 text-right font-mono-ledger">
                  {run.totalUnitsStocked}
                </td>
                <td className="num py-2.5 px-2 text-right font-mono-ledger">
                  {run.totalUnitsSold}
                </td>
                <td className="num py-2.5 px-2 text-right font-mono-ledger">
                  {run.totalUnitsSpoiled} ({formatCurrency(run.totalSpoilageCost)})
                </td>
                <td className="num py-2.5 px-2 text-right font-mono-ledger">
                  {formatCurrency(run.totalRevenue)}
                </td>
                <td className="num py-2.5 px-2 text-right font-mono-ledger">
                  {formatCurrency(run.totalFoodCost)}
                </td>
                <td className="num py-2.5 px-2 text-right font-mono-ledger">
                  {formatPct(run.avgDiscountPct)}
                </td>
                <td className="num py-2.5 px-2 text-right font-mono-ledger">
                  {formatPct(run.closeRatePct, 0)}
                </td>
                <td
                  className={`num py-2.5 pl-2 text-right font-mono-ledger ${
                    run.totalNetProfit >= 0
                      ? 'text-[var(--color-profit)]'
                      : 'text-[var(--color-loss)]'
                  }`}
                >
                  {formatCurrency(run.totalNetProfit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </BroadsheetCard>

      {/* 2x3 Single-Axis Interactive Chart Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard
          kicker="Pricing Position"
          title="Benchmark Meal Price vs. Competitors"
          subtitle="0.5·Bao + 0.5·Noodles + Tea index (USD)"
          series={priceSeries}
          data={priceData}
          formatValue={formatCurrency}
        >
          <SingleAxisLineChart
            series={priceSeries}
            data={priceData}
            formatY={(v) => `$${v.toFixed(0)}`}
            ariaLabel="Daily benchmark meal price compared with Square Bowl Express and The Gilded Ladle"
          />
        </ChartCard>

        <ChartCard
          kicker="Daily P&L"
          title="Revenue, Food Cost & Net Profit"
          subtitle="All series on one USD axis (negative net profit extends below $0)"
          series={pnlSeries}
          data={pnlData}
          formatValue={formatCurrency}
        >
          <SingleAxisGroupedBarChart
            series={pnlSeries}
            data={pnlData}
            formatY={(v) => (v < 0 ? `-$${Math.abs(v).toFixed(0)}` : `$${v.toFixed(0)}`)}
            ariaLabel="Daily revenue, food cost, and net profit in USD"
          />
        </ChartCard>

        <ChartCard
          kicker="Newsvendor Balance"
          title="Daily Inventory: Sold vs. Spoiled Units"
          subtitle="Tracks whether morning prep under-ordered (stockouts) or over-ordered (waste)"
          series={invSeries}
          data={invData}
          formatValue={(v) => `${v} units`}
        >
          <SingleAxisGroupedBarChart
            series={invSeries}
            data={invData}
            formatY={(v) => `${v}`}
            ariaLabel="Daily units sold compared with unsold spoiled units"
          />
        </ChartCard>

        <ChartCard
          kicker="Counter Discipline"
          title="Daily Close Rate & Average Discount %"
          subtitle="Percentage of negotiations closed vs. revenue-weighted markdown depth"
          series={discountSeries}
          data={discountData}
          formatValue={(v) => `${v.toFixed(1)}%`}
        >
          <SingleAxisLineChart
            series={discountSeries}
            data={discountData}
            formatY={(v) => `${v}%`}
            forceZeroMin
            fixedMax={100}
            ariaLabel="Daily negotiation close rate percentage and average discount percentage"
          />
        </ChartCard>

        <ChartCard
          kicker="Plaza Competition"
          title="Estimated Plaza Market Share vs. Rivals"
          subtitle="Combined negotiated deals, walkaway defections, and plaza walk-ins (%)"
          series={shareSeries}
          data={shareData}
          formatValue={(v) => `${v.toFixed(1)}%`}
        >
          <SingleAxisLineChart
            series={shareSeries}
            data={shareData}
            formatY={(v) => `${v}%`}
            forceZeroMin
            fixedMax={100}
            ariaLabel="Daily estimated plaza market share percentage across all three food stalls"
          />
        </ChartCard>

        <ChartCard
          kicker="Segment Leakage"
          title="Close Rate & Discount by Customer Persona"
          subtitle="Exposes whether discounts are going to high-WTP regulars/execs instead of bargain hunters"
          series={[
            { key: 'closeRate', label: 'Close Rate %', colorVar: 'var(--chart-4)' },
            { key: 'avgDiscount', label: 'Avg Discount %', colorVar: 'var(--chart-1)' },
          ]}
          data={personaTableData}
          formatValue={(v) => `${v.toFixed(1)}%`}
        >
          <HorizontalPersonaBars rows={personaBreakdown} />
        </ChartCard>
      </div>

      {/* The Market Chronicle (Day-by-Day Agent Story) */}
      <BroadsheetCard
        kicker="The Market Chronicle"
        title="Day-by-Day Decisions in Each Agent’s Own Words"
        subtitle="Inspect morning pricing logic, rival countermoves, and end-of-day analyst lessons"
      >
        <div
          className="mb-4 flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Select chronicle day"
        >
          {days.map((d, idx) => {
            const isSel = activeChronicle.dayNumber === d.dayNumber;
            return (
              <button
                key={d.dayNumber}
                ref={(el) => {
                  if (el) chronicleTabRefs.current.set(d.dayNumber, el);
                  else chronicleTabRefs.current.delete(d.dayNumber);
                }}
                type="button"
                role="tab"
                id={`chronicle-tab-${d.dayNumber}`}
                aria-selected={isSel}
                aria-controls={`chronicle-panel-${d.dayNumber}`}
                tabIndex={isSel ? 0 : -1}
                onClick={() => setSelectedChronicleDay(d.dayNumber)}
                onKeyDown={(e) => {
                  let nextIdx: number | null = null;
                  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % days.length;
                  else if (e.key === 'ArrowLeft')
                    nextIdx = (idx - 1 + days.length) % days.length;
                  else if (e.key === 'Home') nextIdx = 0;
                  else if (e.key === 'End') nextIdx = days.length - 1;
                  if (nextIdx !== null) {
                    e.preventDefault();
                    const nextDay = days[nextIdx].dayNumber;
                    setSelectedChronicleDay(nextDay);
                    chronicleTabRefs.current.get(nextDay)?.focus();
                  }
                }}
                className={`min-h-[38px] rounded-[var(--radius-sm)] border px-3 py-1.5 font-mono-ledger text-xs font-semibold transition-colors ${
                  isSel
                    ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-bg)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-ink)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                Day {d.dayNumber} · {d.marketSignal.dayName.slice(0, 3)}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`chronicle-panel-${activeChronicle.dayNumber}`}
          aria-labelledby={`chronicle-tab-${activeChronicle.dayNumber}`}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-display text-xl font-semibold text-[var(--color-ink)]">
                {activeChronicle.marketSignal.label}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                {activeChronicle.marketSignal.publicForecast}
              </p>
            </div>
            <WeatherBadge
              weather={activeChronicle.marketSignal.weather}
              tempF={activeChronicle.marketSignal.tempF}
              trafficMultiplier={activeChronicle.marketSignal.trafficMultiplier}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Morning Pricing Agent */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
              <p className="font-mono-ledger text-[11px] font-semibold uppercase tracking-wider text-[var(--color-accent)]">
                Morning Pricing Agent
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink)]">
                “{activeChronicle.vendorMenu.rationale}”
              </p>
              <div className="mt-3 space-y-1 border-t border-[var(--color-border)] pt-2.5 font-mono-ledger text-xs">
                {MENU_ITEM_IDS.map((id) => (
                  <div key={id} className="flex justify-between">
                    <span className="text-[var(--color-ink-muted)]">
                      {MENU_CATALOG[id].shortName}
                    </span>
                    <span className="num font-semibold">
                      {formatCurrency(activeChronicle.vendorMenu.prices[id])} ·{' '}
                      {activeChronicle.vendorMenu.stock[id]} prepped
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Competitor Rivals */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
              <p className="font-mono-ledger text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-muted)]">
                Rival Stall Positioning
              </p>
              <div className="mt-2 space-y-3">
                {activeChronicle.competitorMenus.map((comp) => (
                  <div
                    key={comp.competitorId}
                    className="border-b border-[var(--color-border)] pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <p className="text-xs font-semibold text-[var(--color-ink)]">
                      {comp.name}
                    </p>
                    <p className="mt-0.5 text-xs italic text-[var(--color-ink-muted)]">
                      “{comp.dailyPromoTagline}”
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-ink)]">
                      {comp.rationale}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Daily Summarizer Agent */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
              <p className="font-mono-ledger text-[11px] font-semibold uppercase tracking-wider text-[var(--color-profit)]">
                End-of-Day Market Analyst
              </p>
              {activeChronicle.summary ? (
                <div className="mt-2 space-y-2.5 text-xs leading-relaxed">
                  <p className="font-semibold text-[var(--color-ink)]">
                    {activeChronicle.summary.headline}
                  </p>
                  <p className="text-[var(--color-ink-muted)]">
                    {activeChronicle.summary.executiveSummary}
                  </p>
                  <div>
                    <p className="font-mono-ledger text-[10px] font-semibold uppercase text-[var(--color-profit)]">
                      Wins
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--color-ink)]">
                      {activeChronicle.summary.wins.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-mono-ledger text-[10px] font-semibold uppercase text-[var(--color-loss)]">
                      Leaks &amp; Watchlist
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--color-ink)]">
                      {[
                        ...activeChronicle.summary.leaksAndMistakes,
                        ...activeChronicle.summary.tomorrowWatchlist,
                      ].map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                  Summary brief will appear once Day {activeChronicle.dayNumber}{' '}
                  completes.
                </p>
              )}
            </div>
          </div>
        </div>
      </BroadsheetCard>

      {/* Run Telemetry & Per-Role Model Call Ledger */}
      <BroadsheetCard
        kicker="Execution Telemetry"
        title="Model Calls, Token Breakdown & Runtime"
        subtitle="Observed AI Gateway usage recorded without artificial call caps"
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Model
            </p>
            <p
              translate="no"
              className="mt-1 truncate font-mono-ledger text-xs font-semibold text-[var(--color-ink)]"
            >
              {run.modelId || MODEL_CONFIG.primary}
            </p>
          </div>
          <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Total Calls
            </p>
            <p className="num mt-1 font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
              {run.totalModelCalls.toLocaleString('en-US')}
            </p>
          </div>
          <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Input Tokens
            </p>
            <p className="num mt-1 font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
              {run.totalInputTokens.toLocaleString('en-US')}
            </p>
          </div>
          <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Output Tokens
            </p>
            <p className="num mt-1 font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
              {run.totalOutputTokens.toLocaleString('en-US')}
            </p>
          </div>
          <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Reasoning Tokens
            </p>
            <p className="num mt-1 font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
              {run.totalReasoningTokens.toLocaleString('en-US')}
            </p>
          </div>
          <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Wall Duration
            </p>
            <p className="num mt-1 font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
              {run.durationMs !== null
                ? `${Math.round(run.durationMs / 1000)}s`
                : 'Running…'}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono-ledger text-[11px] text-[var(--color-ink-muted)]">
          <span className="num">Pricing: {run.roleCalls.pricing}</span>
          <span className="num">Competitors: {run.roleCalls.competitor}</span>
          <span className="num">Negotiation: {run.roleCalls.negotiation}</span>
          <span className="num">Customer: {run.roleCalls.customer}</span>
          <span className="num">Summarizer: {run.roleCalls.summarizer}</span>
        </div>
      </BroadsheetCard>
    </div>
  );
}
