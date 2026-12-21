'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  EyeOff,
  Play,
  Receipt,
  Sparkles,
  Store,
} from 'lucide-react';
import { MENU_CATALOG, VENDOR_NAME, getDayMarketSignal } from '@/lib/domain/catalog';
import { formatCurrency, formatPct } from '@/lib/domain/math';
import {
  MENU_ITEM_IDS,
  type InstructionVersion,
  type NegotiationRecord,
  type NegotiationTurnRecord,
  type RunDetailPayload,
} from '@/lib/domain/types';
import {
  AwningMark,
  BroadsheetCard,
  BudgetReachedBanner,
  DealStamp,
  ErrorBanner,
  InventoryBar,
  PersonaChip,
  WeatherBadge,
} from '@/components/ui/primitives';

export interface LiveFeedState {
  activeNegotiationId: string | null;
  activeCustomerName: string | null;
  activePersonaId: NegotiationRecord['customerPersonaId'] | null;
  activeTurnNumber: number;
  activeTurns: NegotiationTurnRecord[];
  phaseLabel: string;
}

export function LiveTheaterView({
  detail,
  liveFeed,
  activeVersion,
  isStarting,
  onStartRun,
  onInspectTranscript,
  onJumpToResults,
}: {
  detail: RunDetailPayload | null;
  liveFeed: LiveFeedState;
  activeVersion: InstructionVersion | null;
  isStarting: boolean;
  onStartRun: () => void;
  onInspectTranscript: (negotiationId: string) => void;
  onJumpToResults: () => void;
}) {
  const [inspectedDayNum, setInspectedDayNum] = useState<number | null>(null);
  const [hydratedTurns, setHydratedTurns] = useState<
    Record<string, NegotiationTurnRecord[]>
  >({});
  const fetchedDaysRef = useRef<Set<string>>(new Set());

  const run = detail?.run ?? null;
  const days = useMemo(() => detail?.days ?? [], [detail?.days]);
  const negotiations = useMemo(
    () => detail?.negotiations ?? [],
    [detail?.negotiations],
  );

  const isRunning = run?.status === 'queued' || run?.status === 'running';
  const liveDayNum = Math.max(
    1,
    run?.currentDay || days[days.length - 1]?.dayNumber || 1,
  );
  const selectedDayNum = inspectedDayNum ?? liveDayNum;

  const selectedDay = useMemo(
    () => days.find((d) => d.dayNumber === selectedDayNum) ?? days[days.length - 1] ?? null,
    [days, selectedDayNum],
  );

  const prevDay = useMemo(
    () =>
      selectedDay
        ? days.find((d) => d.dayNumber === selectedDay.dayNumber - 1) ?? null
        : null,
    [days, selectedDay],
  );

  const dayNegotiations = useMemo(
    () =>
      negotiations
        .filter((n) => n.dayNumber === (selectedDay?.dayNumber ?? selectedDayNum))
        .sort((a, b) => b.negotiationIndex - a.negotiationIndex),
    [negotiations, selectedDay, selectedDayNum],
  );

  const activeNeg = useMemo(
    () =>
      dayNegotiations.find((n) => n.id === liveFeed.activeNegotiationId) ??
      dayNegotiations[0] ??
      null,
    [dayNegotiations, liveFeed.activeNegotiationId],
  );

  const runId = run?.id ?? null;
  const activeNegId = activeNeg?.id ?? null;
  const activeNegDay = activeNeg?.dayNumber ?? null;
  const activeNegOutcome = activeNeg?.outcome ?? null;

  useEffect(() => {
    if (
      isRunning ||
      !runId ||
      !activeNegId ||
      !activeNegDay ||
      activeNegOutcome === 'in_progress'
    ) {
      return;
    }
    const dayKey = `${runId}:${activeNegDay}`;
    if (fetchedDaysRef.current.has(dayKey)) return;
    fetchedDaysRef.current.add(dayKey);
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/runs/${encodeURIComponent(runId)}/transcripts?day=${activeNegDay}`,
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { negotiations?: NegotiationRecord[] };
        if (cancelled || !json.negotiations) return;
        setHydratedTurns((prev) => {
          const next = { ...prev };
          for (const n of json.negotiations ?? []) {
            if (n.turns && n.turns.length > 0) {
              next[n.id] = n.turns;
            }
          }
          return next;
        });
      } catch {
        fetchedDaysRef.current.delete(dayKey);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isRunning, runId, activeNegId, activeNegDay, activeNegOutcome]);

  // Empty state: No run started yet
  if (!detail || !run) {
    return (
      <div className="mx-auto max-w-3xl py-6">
        <BroadsheetCard
          kicker="Harvard Business School · DSAIL Multi-Agent Case"
          title={`Open ${VENDOR_NAME} for a 6-Day Market Week`}
        >
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)]">
              <AwningMark className="h-11 w-11" />
            </div>
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Launch a live multi-agent market simulation across Monday through Saturday
                on Brattle Plaza. Watch your Pricing Agent set morning chalkboard prices
                and perishable prep against two AI rival stalls, then observe 60
                turn-by-turn customer negotiations unfold live.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
                  <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    Horizon
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">
                    6 Days · 60 Negotiations
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
                  <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    Agents
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">
                    Pricing · Counter · 5 Personas · 2 Rivals
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
                  <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    Active Playbook
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">
                    {activeVersion?.label ?? 'v1 — Baseline Friendly Counter'}
                  </p>
                </div>
              </div>
              {activeVersion && (
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs text-[var(--color-ink-muted)]">
                  <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    {activeVersion.id} Seller Pricing Strategy Preview
                  </p>
                  <p className="mt-1 line-clamp-3 whitespace-pre-line">
                    {activeVersion.pricingInstructions}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={onStartRun}
                disabled={isStarting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--color-accent-ink)] shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{isStarting ? 'Opening Stall…' : 'Run First Simulation'}</span>
              </button>
            </div>
          </div>
        </BroadsheetCard>
      </div>
    );
  }

  const activeSignal = selectedDay?.marketSignal ?? getDayMarketSignal(selectedDayNum);
  const completedDaysCount = days.filter((d) => d.status === 'completed').length;

  const phaseStepIndex = !selectedDay
    ? 0
    : selectedDay.status === 'setup'
      ? 1
      : selectedDay.status === 'negotiating'
        ? 2
        : selectedDay.status === 'summarizing'
          ? 3
          : 4;

  const displayTurns =
    liveFeed.activeTurns.length > 0 &&
    liveFeed.activeNegotiationId === activeNeg?.id
      ? liveFeed.activeTurns
      : (activeNeg?.turns?.length ? activeNeg.turns : null) ??
        (activeNeg ? hydratedTurns[activeNeg.id] : null) ??
        [];

  return (
    <div className="space-y-5">
      {run.status === 'budget_reached' && (
        <BudgetReachedBanner
          runId={run.id}
          dayNumber={run.currentDay}
          negotiationIndex={run.currentNegotiation}
          modelCalls={run.totalModelCalls}
          errorCode={run.errorCode}
          errorMessage={run.errorMessage}
          completedDaysCount={completedDaysCount}
          onInspectPartial={onJumpToResults}
        />
      )}

      {run.status === 'failed' && (
        <ErrorBanner
          title={`Run #${run.id} interrupted on Day ${Math.max(1, run.currentDay)}, Negotiation ${run.currentNegotiation}`}
          message={
            run.errorMessage ||
            'An unexpected error halted the simulation. All prior saved days and transcripts remain inspectable.'
          }
          onRetry={onStartRun}
        />
      )}

      {/* Top Market Ticker Strip */}
      <BroadsheetCard bodyClassName="p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* 6-Day Rail */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Market week day selector">
            {Array.from({ length: run.totalDays }, (_, i) => i + 1).map((dayNum) => {
              const d = days.find((item) => item.dayNumber === dayNum);
              const isSelected = selectedDayNum === dayNum;
              const isCurrentLive = isRunning && liveDayNum === dayNum;
              const isDone = d?.status === 'completed';

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => setInspectedDayNum(dayNum)}
                  disabled={!d && !isCurrentLive}
                  aria-current={isSelected ? 'step' : undefined}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1 font-mono-ledger text-xs font-semibold transition-colors disabled:opacity-40 ${
                    isSelected
                      ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-bg)]'
                      : isDone
                        ? 'border-[var(--color-profit)] bg-[var(--color-profit-bg)] text-[var(--color-profit)] hover:opacity-90'
                        : isCurrentLive
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-bg)] text-[var(--color-accent)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-ink-muted)]'
                  }`}
                >
                  {isDone ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : isCurrentLive ? (
                    <span
                      className="animate-live-dot h-2 w-2 rounded-full bg-[var(--color-accent)]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>D{dayNum}</span>
                </button>
              );
            })}

            {isRunning && inspectedDayNum !== null && inspectedDayNum !== liveDayNum && (
              <button
                type="button"
                onClick={() => setInspectedDayNum(null)}
                className="ml-1 inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-accent)] bg-[var(--color-accent-bg)] px-2.5 py-1 font-mono-ledger text-xs font-semibold text-[var(--color-accent)]"
              >
                Return to Live (D{liveDayNum})
              </button>
            )}
          </div>

          {/* Market Signal & Live Telemetry */}
          <div className="flex flex-wrap items-center gap-2">
            <WeatherBadge
              weather={activeSignal.weather}
              tempF={activeSignal.tempF}
              trafficMultiplier={activeSignal.trafficMultiplier}
            />
            <span className="num inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-2.5 py-1 font-mono-ledger text-xs text-[var(--color-ink-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{run.totalModelCalls} model calls</span>
            </span>
          </div>
        </div>

        {/* Phase Stepper */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--color-border)] pt-3 text-xs">
          {[
            '1. Morning Pricing',
            '2. Rival Boards',
            `3. Counter Negotiations (${dayNegotiations.filter((n) => n.outcome !== 'in_progress').length}/${run.negotiationsPerDay})`,
            '4. EOD Settlement',
          ].map((label, idx) => {
            const active = phaseStepIndex === idx || (idx === 1 && phaseStepIndex === 1);
            const completed = phaseStepIndex > idx;
            return (
              <span
                key={label}
                className={`inline-flex items-center gap-1.5 font-mono-ledger text-[11px] ${
                  active
                    ? 'font-semibold text-[var(--color-accent)]'
                    : completed
                      ? 'text-[var(--color-profit)]'
                      : 'text-[var(--color-ink-subtle)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    active
                      ? 'bg-[var(--color-accent)]'
                      : completed
                        ? 'bg-[var(--color-profit)]'
                        : 'bg-[var(--color-border-strong)]'
                  }`}
                />
                {label}
              </span>
            );
          })}
          {isRunning && (
            <span
              role="status"
              aria-live="polite"
              className="ml-auto inline-flex items-center gap-1.5 font-mono-ledger text-[11px] font-medium text-[var(--color-accent)]"
            >
              <span
                aria-hidden="true"
                className="animate-live-dot h-2 w-2 rounded-full bg-[var(--color-accent)]"
              />
              {liveFeed.phaseLabel || `Day ${run.currentDay} · Running live…`}
            </span>
          )}
        </div>
      </BroadsheetCard>

      {/* 3-Column Desktop Stage (Mobile priority order: Counter -> Register -> Menu) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Chalkboard Menu & Rivals (3 cols on lg, order-3 on mobile) */}
        <div className="order-3 space-y-5 lg:order-1 lg:col-span-3">
          <BroadsheetCard
            kicker={`Day ${selectedDayNum} Chalkboard`}
            title="Menu & Live Stock"
            subtitle={activeSignal.dayName}
          >
            {selectedDay ? (
              <div className="space-y-4">
                {MENU_ITEM_IDS.map((id) => {
                  const spec = MENU_CATALOG[id];
                  const price = selectedDay.vendorMenu.prices[id];
                  const prevPrice = prevDay?.vendorMenu.prices[id];
                  const diff = prevPrice !== undefined ? price - prevPrice : 0;
                  const marginPct =
                    price > 0 ? ((price - spec.unitCogs) / price) * 100 : 0;

                  return (
                    <div
                      key={id}
                      className="space-y-1.5 border-b border-[var(--color-border)] pb-3 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--color-ink)]">
                          {spec.shortName}
                        </span>
                        <div className="flex items-baseline gap-1.5">
                          <span className="num font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
                            {formatCurrency(price)}
                          </span>
                          {Math.abs(diff) >= 0.01 && (
                            <span
                              className={`num font-mono-ledger text-[10px] font-semibold ${
                                diff > 0
                                  ? 'text-[var(--color-profit)]'
                                  : 'text-[var(--color-loss)]'
                              }`}
                            >
                              {diff > 0 ? '+' : ''}
                              {diff.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between font-mono-ledger text-[11px] text-[var(--color-ink-subtle)]">
                        <span>COGS {formatCurrency(spec.unitCogs)}</span>
                        <span>{formatPct(marginPct, 0)} margin</span>
                      </div>
                      <InventoryBar
                        label="Stock"
                        remaining={selectedDay.remainingInventory[id]}
                        stocked={selectedDay.vendorMenu.stock[id]}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-ink-muted)]">
                Pricing Agent is setting morning chalkboard prices and prep stock…
              </p>
            )}
          </BroadsheetCard>

          <BroadsheetCard kicker="Across Brattle Plaza" title="Rival Price Boards">
            {selectedDay && selectedDay.competitorMenus.length > 0 ? (
              <div className="space-y-4">
                {selectedDay.competitorMenus.map((rival) => (
                  <div
                    key={rival.competitorId}
                    className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            rival.competitorId === 'square_bowl'
                              ? 'var(--chart-2)'
                              : 'var(--chart-5)',
                        }}
                      />
                      <span className="text-xs font-semibold text-[var(--color-ink)]">
                        {rival.name}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] italic text-[var(--color-ink-muted)]">
                      “{rival.dailyPromoTagline}”
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1 font-mono-ledger text-[11px]">
                      <span className="text-[var(--color-ink-subtle)]">Bao eq:</span>
                      <span className="num text-right font-semibold">
                        {formatCurrency(rival.prices.bao_set)}
                      </span>
                      <span className="text-[var(--color-ink-subtle)]">Noodles:</span>
                      <span className="num text-right font-semibold">
                        {formatCurrency(rival.prices.chili_noodles)}
                      </span>
                      <span className="text-[var(--color-ink-subtle)]">Side / Tea:</span>
                      <span className="num text-right font-semibold">
                        {formatCurrency(rival.prices.scallion_pancake)} /{' '}
                        {formatCurrency(rival.prices.yuzu_tea)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-ink-muted)]">
                Awaiting morning rival chalkboard postings…
              </p>
            )}
          </BroadsheetCard>
        </div>

        {/* Center: Live Counter Stage (5 cols on lg, order-1 on mobile) */}
        <div className="order-1 lg:order-2 lg:col-span-5">
          <BroadsheetCard
            kicker={
              activeNeg
                ? `Day ${selectedDayNum} · Negotiation ${String(activeNeg.negotiationIndex).padStart(2, '0')} of ${run.negotiationsPerDay}`
                : `Day ${selectedDayNum} · Live Counter`
            }
            title={
              activeNeg
                ? activeNeg.customerName
                : isRunning
                  ? 'Preparing Stall Morning Briefing'
                  : 'Counter Idle'
            }
            subtitle={activeNeg?.arrivalContext ?? activeSignal.publicForecast}
            actions={activeNeg ? <DealStamp outcome={activeNeg.outcome} /> : undefined}
          >
            {activeNeg ? (
              <div className="space-y-4">
                {/* Observer Blindfold Indicator (m3) */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 py-2">
                  <PersonaChip personaId={activeNeg.customerPersonaId} />
                  <span className="inline-flex items-center gap-1 font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                    <EyeOff className="h-3 w-3" aria-hidden="true" />
                    Observer View · Hidden from Seller
                  </span>
                </div>

                {/* Conversation Feed */}
                <div
                  aria-live="polite"
                  aria-atomic="false"
                  className="max-h-[480px] space-y-3 overflow-y-auto overscroll-contain pr-1"
                >
                  {displayTurns.length === 0 ? (
                    <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg)] p-4 text-sm text-[var(--color-ink-muted)]">
                      {isRunning
                        ? `${activeNeg.customerName} is reading today’s chalkboard and comparing rival prices…`
                        : 'Select this negotiation in Transcripts to read every turn.'}
                    </div>
                  ) : (
                    displayTurns.map((turn, i) => {
                      const isSeller = turn.speaker === 'seller';
                      return (
                        <article
                          key={`${turn.negotiationId}-${turn.turnNumber}-${turn.speaker}-${i}`}
                          className={`animate-fade-up flex flex-col ${
                            isSeller ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[92%] rounded-[var(--radius-md)] border px-3.5 py-2.5 text-sm leading-relaxed ${
                              isSeller
                                ? 'border-[var(--color-accent)] bg-[var(--color-accent-bg)] text-[var(--color-ink)]'
                                : 'border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-ink)]'
                            }`}
                          >
                            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                              <span>
                                {isSeller ? VENDOR_NAME : activeNeg.customerName} · Turn{' '}
                                {turn.turnNumber}/5
                              </span>
                              <span className="font-semibold text-[var(--color-ink-muted)]">
                                {turn.action.replaceAll('_', ' ')}
                              </span>
                            </div>
                            <p>{turn.message}</p>
                            {turn.proposedTotal !== null && (
                              <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[var(--color-border)] pt-1.5 font-mono-ledger text-[11px]">
                                <span className="num font-semibold text-[var(--color-ink)]">
                                  {formatCurrency(turn.proposedTotal)}
                                </span>
                                <span className="text-[var(--color-ink-subtle)]">
                                  (
                                  {turn.proposedOrder
                                    .map(
                                      (o) =>
                                        `${o.qty}× ${MENU_CATALOG[o.itemId].shortName}`,
                                    )
                                    .join(', ')}
                                  )
                                </span>
                                {turn.tacticTag && (
                                  <span className="ml-auto rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] text-[var(--color-ink-muted)]">
                                    {turn.tacticTag.replaceAll('_', ' ')}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}

                  {isRunning && activeNeg.outcome === 'in_progress' && (
                    <p className="font-mono-ledger text-xs text-[var(--color-accent)]">
                      Negotiation Agent weighing remaining stock and margin floor…
                    </p>
                  )}
                </div>

                {/* Settlement Footer */}
                {activeNeg.outcome !== 'in_progress' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <DealStamp outcome={activeNeg.outcome} compact />
                      {activeNeg.finalTotal !== null ? (
                        <span className="num font-mono-ledger font-semibold text-[var(--color-ink)]">
                          {formatCurrency(activeNeg.finalTotal)} (-
                          {activeNeg.discountPct.toFixed(1)}% · +
                          {formatCurrency(activeNeg.profitContribution)} contrib)
                        </span>
                      ) : (
                        <span className="text-[var(--color-ink-muted)]">
                          {activeNeg.walkawayReason?.replaceAll('_', ' ') ?? 'No deal'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectTranscript(activeNeg.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 px-1 font-semibold text-[var(--color-accent)] hover:underline"
                    >
                      <span>Open ZOPA &amp; Transcript</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 py-6 text-center">
                <Store
                  className="mx-auto h-8 w-8 text-[var(--color-accent)]"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-[var(--color-ink)]">
                  Morning Pricing Agent and Rival Stalls are setting Day {selectedDayNum}{' '}
                  chalkboards...
                </p>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  {activeSignal.publicForecast}
                </p>
              </div>
            )}
          </BroadsheetCard>

          {/* Morning Pricing Rationale Callout */}
          {selectedDay && (
            <BroadsheetCard
              className="mt-5"
              kicker={`Day ${selectedDay.dayNumber} Pricing Brief`}
              title="Morning GM Strategy Note"
            >
              <p className="text-sm leading-relaxed text-[var(--color-ink)]">
                {selectedDay.vendorMenu.rationale}
              </p>
              <p className="mt-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-2.5 text-xs text-[var(--color-ink-muted)]">
                <span className="font-mono-ledger font-semibold uppercase text-[var(--color-ink)]">
                  Counter Brief:{' '}
                </span>
                {selectedDay.vendorMenu.strategyNotes}
              </p>
            </BroadsheetCard>
          )}
        </div>

        {/* Right: Cash Register & Receipt Tape (4 cols on lg, order-2 on mobile) */}
        <div className="order-2 space-y-5 lg:order-3 lg:col-span-4">
          <BroadsheetCard
            kicker={`Run #${run.id} · ${run.instructionVersionId}`}
            title="Live Cash Register"
            actions={
              run.status === 'completed' ? (
                <button
                  type="button"
                  onClick={onJumpToResults}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]"
                >
                  <Sparkles
                    className="h-3.5 w-3.5 text-[var(--color-accent)]"
                    aria-hidden="true"
                  />
                  Full Results
                </button>
              ) : undefined
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
                <p className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Cumulative Net Profit
                </p>
                <p
                  className={`num mt-1 font-mono-ledger text-xl font-semibold ${
                    run.totalNetProfit >= 0
                      ? 'text-[var(--color-profit)]'
                      : 'text-[var(--color-loss)]'
                  }`}
                >
                  {formatCurrency(run.totalNetProfit)}
                </p>
                {selectedDay && (
                  <p className="num mt-0.5 font-mono-ledger text-[11px] text-[var(--color-ink-subtle)]">
                    D{selectedDay.dayNumber}: {formatCurrency(selectedDay.netProfit)}
                  </p>
                )}
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
                <p className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Cumulative Revenue
                </p>
                <p className="num mt-1 font-mono-ledger text-xl font-semibold text-[var(--color-ink)]">
                  {formatCurrency(run.totalRevenue)}
                </p>
                {selectedDay && (
                  <p className="num mt-0.5 font-mono-ledger text-[11px] text-[var(--color-ink-subtle)]">
                    D{selectedDay.dayNumber}: {formatCurrency(selectedDay.revenue)}
                  </p>
                )}
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
                <p className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Units Sold
                </p>
                <p className="num mt-1 font-mono-ledger text-xl font-semibold text-[var(--color-ink)]">
                  {run.totalUnitsSold}
                </p>
                <p className="num mt-0.5 font-mono-ledger text-[11px] text-[var(--color-ink-subtle)]">
                  {run.dealsClosed} deals closed
                </p>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3">
                <p className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Avg Discount
                </p>
                <p className="num mt-1 font-mono-ledger text-xl font-semibold text-[var(--color-ink)]">
                  {formatPct(run.avgDiscountPct)}
                </p>
                <p className="num mt-0.5 font-mono-ledger text-[11px] text-[var(--color-ink-subtle)]">
                  {formatPct(run.closeRatePct, 0)} close rate
                </p>
              </div>
            </div>
          </BroadsheetCard>

          <BroadsheetCard
            kicker={`Day ${selectedDayNum} Receipt Tape`}
            title="Completed Negotiations"
            subtitle="Click any receipt line to inspect full transcript & ZOPA"
          >
            {dayNegotiations.length === 0 ? (
              <div className="flex items-center gap-2 py-4 text-xs text-[var(--color-ink-muted)]">
                <Receipt className="h-4 w-4" aria-hidden="true" />
                <span>Waiting for the first customer to step up to Stall #04...</span>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--color-border)]">
                {dayNegotiations.map((neg) => (
                  <li key={neg.id}>
                    <button
                      type="button"
                      onClick={() => onInspectTranscript(neg.id)}
                      className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition-colors hover:bg-[var(--color-surface-alt)]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="num font-mono-ledger text-xs font-semibold text-[var(--color-ink-subtle)]">
                            #{String(neg.negotiationIndex).padStart(2, '0')}
                          </span>
                          <span className="truncate text-xs font-semibold text-[var(--color-ink)]">
                            {neg.customerName}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
                          {neg.outcome === 'deal' && neg.finalTotal !== null
                            ? `${neg.unitsSold} units · -${neg.discountPct.toFixed(1)}% off list`
                            : neg.outcome === 'in_progress'
                              ? 'Negotiating at counter...'
                              : neg.walkawayReason?.replaceAll('_', ' ') ?? 'No sale'}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <DealStamp outcome={neg.outcome} compact />
                        {neg.finalTotal !== null && (
                          <span className="num font-mono-ledger text-xs font-semibold text-[var(--color-ink)]">
                            {formatCurrency(neg.finalTotal)}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </BroadsheetCard>
        </div>
      </div>
    </div>
  );
}
