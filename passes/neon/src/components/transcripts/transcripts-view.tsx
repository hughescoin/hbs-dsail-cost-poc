'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, RotateCcw, Search, ShieldAlert } from 'lucide-react';
import { MENU_CATALOG, PERSONA_PROFILES, VENDOR_NAME } from '@/lib/domain/catalog';
import { computeOrderCogs, formatCurrency } from '@/lib/domain/math';
import type {
  NegotiationOutcome,
  NegotiationRecord,
  PersonaId,
} from '@/lib/domain/types';
import {
  BroadsheetCard,
  DealStamp,
  PersonaChip,
  ZopaBar,
} from '@/components/ui/primitives';

export function TranscriptsView({
  runId,
  initialNegotiationId,
}: {
  runId: string | null;
  initialNegotiationId?: string | null;
}) {
  const [negotiations, setNegotiations] = useState<NegotiationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [dayFilter, setDayFilter] = useState<number | 'all'>('all');
  const [personaFilter, setPersonaFilter] = useState<PersonaId | 'all'>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<NegotiationOutcome | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'chronological' | 'profit_desc' | 'discount_desc'>(
    'chronological',
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialNegotiationId ?? null,
  );
  const [showZopa, setShowZopa] = useState(true);
  const [showThoughts, setShowThoughts] = useState(false);
  const itemButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const effectiveSelectedId = selectedId ?? initialNegotiationId ?? null;

  useEffect(() => {
    if (!runId) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (dayFilter !== 'all') params.set('day', String(dayFilter));
    if (personaFilter !== 'all') params.set('persona', personaFilter);
    if (outcomeFilter !== 'all') params.set('outcome', outcomeFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    params.set('sort', sortBy);

    void (async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/runs/${encodeURIComponent(runId)}/transcripts?${params.toString()}`,
        );
        const data: { negotiations?: NegotiationRecord[] } = res.ok
          ? await res.json()
          : { negotiations: [] };
        if (cancelled) return;
        const list = data.negotiations ?? [];
        setNegotiations(list);
        setSelectedId((prev) => {
          const candidate = prev ?? initialNegotiationId ?? null;
          return candidate && list.some((n) => n.id === candidate)
            ? candidate
            : (list[0]?.id ?? null);
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [runId, dayFilter, personaFilter, outcomeFilter, searchQuery, sortBy, initialNegotiationId]);

  const visibleNegotiations = useMemo(
    () => (runId ? negotiations : []),
    [runId, negotiations],
  );

  const selected = useMemo(
    () =>
      visibleNegotiations.find((n) => n.id === effectiveSelectedId) ??
      visibleNegotiations[0] ??
      null,
    [visibleNegotiations, effectiveSelectedId],
  );

  const outcomeCounts = useMemo(() => {
    let deals = 0;
    let walkaways = 0;
    let stockouts = 0;
    for (const n of visibleNegotiations) {
      if (n.outcome === 'deal') deals += 1;
      else if (n.outcome === 'walkaway') walkaways += 1;
      else if (n.outcome === 'sold_out') stockouts += 1;
    }
    return { deals, walkaways, stockouts };
  }, [visibleNegotiations]);

  if (!runId) {
    return (
      <BroadsheetCard
        kicker="Negotiation Transcripts"
        title="Select or Start a Simulation Run"
      >
        <p className="text-sm text-[var(--color-ink-muted)]">
          Every 1-on-1 counter negotiation is recorded turn-by-turn with private customer
          valuations, ZOPA analysis, and agent reasoning.
        </p>
      </BroadsheetCard>
    );
  }

  const handleRailKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown' && idx < visibleNegotiations.length - 1) {
      nextIdx = idx + 1;
    } else if (e.key === 'ArrowUp' && idx > 0) {
      nextIdx = idx - 1;
    } else if (e.key === 'Home' && visibleNegotiations.length > 0) {
      nextIdx = 0;
    } else if (e.key === 'End' && visibleNegotiations.length > 0) {
      nextIdx = visibleNegotiations.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const targetId = visibleNegotiations[nextIdx].id;
      setSelectedId(targetId);
      itemButtonRefs.current.get(targetId)?.focus();
    }
  };

  const hasActiveFilters =
    dayFilter !== 'all' ||
    personaFilter !== 'all' ||
    outcomeFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    sortBy !== 'chronological';

  const resetFilters = () => {
    setDayFilter('all');
    setPersonaFilter('all');
    setOutcomeFilter('all');
    setSearchQuery('');
    setSortBy('chronological');
  };

  const cogsForZopa = selected
    ? selected.outcome === 'deal'
      ? selected.soldCogs
      : computeOrderCogs(selected.desiredBasket)
    : 0;

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <BroadsheetCard bodyClassName="p-3.5 sm:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by day">
            <button
              type="button"
              onClick={() => setDayFilter('all')}
              aria-pressed={dayFilter === 'all'}
              className={`min-h-[36px] rounded-[var(--radius-sm)] border px-2.5 py-1 font-mono-ledger text-xs font-semibold ${
                dayFilter === 'all'
                  ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-bg)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-ink)]'
              }`}
            >
              All Days
            </button>
            {[1, 2, 3, 4, 5, 6].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDayFilter(d)}
                aria-pressed={dayFilter === d}
                className={`min-h-[36px] rounded-[var(--radius-sm)] border px-2.5 py-1 font-mono-ledger text-xs font-semibold ${
                  dayFilter === d
                    ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-bg)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-ink)]'
                }`}
              >
                D{d}
              </button>
            ))}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <span
                role="status"
                aria-live="polite"
                className="num font-mono-ledger text-xs text-[var(--color-ink-subtle)]"
              >
                {loading
                  ? 'Filtering…'
                  : `Showing ${visibleNegotiations.length} negotiations · ${outcomeCounts.deals} closed · ${outcomeCounts.walkaways} walked${outcomeCounts.stockouts > 0 ? ` · ${outcomeCounts.stockouts} stockout` : ''}`}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-2.5 py-1 font-mono-ledger text-[11px] font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Clear filters</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Customer Persona
              </span>
              <select
                name="persona"
                autoComplete="off"
                value={personaFilter}
                onChange={(e) => setPersonaFilter(e.target.value as PersonaId | 'all')}
                className="min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-2.5 text-xs text-[var(--color-ink)]"
              >
                <option value="all">All Personas</option>
                {(Object.keys(PERSONA_PROFILES) as PersonaId[]).map((pid) => (
                  <option key={pid} value={pid}>
                    {PERSONA_PROFILES[pid].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Outcome
              </span>
              <select
                name="outcome"
                autoComplete="off"
                value={outcomeFilter}
                onChange={(e) =>
                  setOutcomeFilter(e.target.value as NegotiationOutcome | 'all')
                }
                className="min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-2.5 text-xs text-[var(--color-ink)]"
              >
                <option value="all">All Outcomes</option>
                <option value="deal">Closed Deal</option>
                <option value="walkaway">Walked Away</option>
                <option value="sold_out">Stockout</option>
                <option value="halted">Halted (402 / Error)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Sort Order
              </span>
              <select
                name="sort"
                autoComplete="off"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as 'chronological' | 'profit_desc' | 'discount_desc',
                  )
                }
                className="min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-2.5 text-xs text-[var(--color-ink)]"
              >
                <option value="chronological">Chronological (D1 → D6)</option>
                <option value="profit_desc">Highest Profit Contribution</option>
                <option value="discount_desc">Deepest Discount %</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Keyword Search
              </span>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-[var(--color-ink-subtle)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  name="q"
                  autoComplete="off"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Name, rival, combo…"
                  className="min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] pl-8 pr-2.5 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)]"
                />
              </div>
            </label>
          </div>
        </div>
      </BroadsheetCard>

      {/* Master-Detail Split */}
      {visibleNegotiations.length === 0 ? (
        <BroadsheetCard kicker="No Matches" title="No Negotiations Match These Filters">
          <p className="text-sm text-[var(--color-ink-muted)]">
            Try clearing one of the day, persona, outcome, or keyword filters above.
          </p>
        </BroadsheetCard>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Index Rail */}
          <div className="min-w-0 lg:col-span-4">
            <BroadsheetCard
              kicker="Negotiation Index"
              title="Counter Conversations"
              bodyClassName="p-0"
            >
              <ul
                className="max-h-[640px] divide-y divide-[var(--color-border)] overflow-y-auto overscroll-contain"
                aria-label="Negotiation transcripts"
              >
                {visibleNegotiations.map((neg, idx) => {
                  const isActive = selected?.id === neg.id;
                  return (
                    <li key={neg.id} className="transcript-row">
                      <button
                        ref={(el) => {
                          if (el) itemButtonRefs.current.set(neg.id, el);
                          else itemButtonRefs.current.delete(neg.id);
                        }}
                        type="button"
                        aria-current={isActive ? 'true' : undefined}
                        onClick={() => setSelectedId(neg.id)}
                        onKeyDown={(e) => handleRailKeyDown(e, idx)}
                        className={`flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors ${
                          isActive
                            ? 'bg-[var(--color-accent-bg)]'
                            : 'hover:bg-[var(--color-surface-alt)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="num font-mono-ledger text-[11px] font-semibold text-[var(--color-ink-subtle)]">
                              D{neg.dayNumber} · #{String(neg.negotiationIndex).padStart(2, '0')}
                            </span>
                            <span className="truncate text-xs font-semibold text-[var(--color-ink)]">
                              {neg.customerName}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
                            {PERSONA_PROFILES[neg.customerPersonaId].shortLabel} ·{' '}
                            {neg.turnsCount} turn{neg.turnsCount === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <DealStamp outcome={neg.outcome} compact />
                          <span className="num font-mono-ledger text-xs font-semibold text-[var(--color-ink)]">
                            {neg.finalTotal !== null
                              ? `${formatCurrency(neg.finalTotal)} (-${neg.discountPct.toFixed(0)}%)`
                              : '—'}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </BroadsheetCard>
          </div>

          {/* Right Detail Pane */}
          <div className="min-w-0 lg:col-span-8">
            {selected && (
              <BroadsheetCard
                kicker={`Day ${selected.dayNumber} · Slot ${selected.negotiationIndex} (${selected.slotWindow.toUpperCase()} window)`}
                title={selected.customerName}
                subtitle={selected.arrivalContext}
                actions={<DealStamp outcome={selected.outcome} />}
              >
                <div className="space-y-4">
                  {/* Persona & Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <PersonaChip personaId={selected.customerPersonaId} />
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-2 py-0.5 font-mono-ledger text-[11px] text-[var(--color-ink-muted)]">
                        Desired:{' '}
                        {selected.desiredBasket
                          .map((b) => `${b.qty}× ${MENU_CATALOG[b.itemId].shortName}`)
                          .join(', ')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowZopa((v) => !v)}
                        aria-pressed={showZopa}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink)]"
                      >
                        {showZopa ? (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{showZopa ? 'Hide ZOPA' : 'Reveal Secret WTP & ZOPA'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowThoughts((v) => !v)}
                        aria-pressed={showThoughts}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink)]"
                      >
                        <span>
                          {showThoughts ? 'Hide Agent Reasoning' : 'Show Agent Reasoning'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* ZOPA Visualization */}
                  {showZopa && (
                    <ZopaBar
                      unitCogs={cogsForZopa}
                      dealPrice={selected.finalTotal}
                      listPrice={selected.listValue}
                      customerMaxWtp={Math.min(
                        selected.customerDesiredWtp,
                        selected.customerMaxBudget,
                      )}
                    />
                  )}

                  {/* Guardrail Notes if any */}
                  {selected.guardrailNotes.length > 0 && (
                    <div className="rounded-[var(--radius-sm)] border border-[var(--color-warn)] bg-[var(--color-warn-bg)] p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-mono-ledger font-semibold uppercase text-[var(--color-warn)]">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Harness Guardrails Applied
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--color-ink)]">
                        {selected.guardrailNotes.map((note, i) => (
                          <li key={i}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Turn-by-Turn Conversation */}
                  <div className="space-y-3 pt-1">
                    {(selected.turns ?? []).length === 0 ? (
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        No dialogue turns recorded (settled immediately on arrival).
                      </p>
                    ) : (
                      (selected.turns ?? []).map((turn, idx) => {
                        const isSeller = turn.speaker === 'seller';
                        return (
                          <article
                            key={`${turn.negotiationId}-${turn.turnNumber}-${turn.speaker}-${idx}`}
                            className={`flex flex-col ${isSeller ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[92%] rounded-[var(--radius-md)] border px-4 py-3 text-sm leading-relaxed ${
                                isSeller
                                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-bg)]'
                                  : 'border-[var(--color-border)] bg-[var(--color-surface-alt)]'
                              }`}
                            >
                              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                                <span>
                                  {isSeller ? VENDOR_NAME : selected.customerName} · Turn{' '}
                                  {turn.turnNumber}/5
                                </span>
                                <span className="font-semibold text-[var(--color-ink-muted)]">
                                  {turn.action.replaceAll('_', ' ')}
                                </span>
                              </div>
                              <p className="text-[var(--color-ink)]">{turn.message}</p>
                              {turn.proposedTotal !== null && (
                                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-2 font-mono-ledger text-[11px]">
                                  <span className="num font-semibold text-[var(--color-ink)]">
                                    {formatCurrency(turn.proposedTotal)}
                                  </span>
                                  <span className="text-[var(--color-ink-subtle)]">
                                    {turn.proposedOrder
                                      .map(
                                        (o) =>
                                          `${o.qty}× ${MENU_CATALOG[o.itemId].shortName}`,
                                      )
                                      .join(', ')}
                                  </span>
                                  {turn.tacticTag && (
                                    <span className="ml-auto rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] text-[var(--color-ink-muted)]">
                                      {turn.tacticTag.replaceAll('_', ' ')}
                                    </span>
                                  )}
                                </div>
                              )}
                              {showThoughts && turn.internalReasoning && (
                                <p className="mt-2 rounded-[var(--radius-sm)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs italic text-[var(--color-ink-muted)]">
                                  Private reasoning: {turn.internalReasoning}
                                </p>
                              )}
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>

                  {/* Outcome Summary Strip */}
                  <div className="grid grid-cols-2 gap-2 border-t border-[var(--color-border)] pt-3 font-mono-ledger text-xs sm:grid-cols-4">
                    <div>
                      <span className="block text-[10px] uppercase text-[var(--color-ink-subtle)]">
                        Final Total
                      </span>
                      <span className="num font-semibold">
                        {selected.finalTotal !== null
                          ? formatCurrency(selected.finalTotal)
                          : 'No Deal'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-[var(--color-ink-subtle)]">
                        Discount
                      </span>
                      <span className="num font-semibold">
                        {selected.outcome === 'deal'
                          ? `${selected.discountPct.toFixed(1)}% (${formatCurrency(selected.discountUsd)})`
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-[var(--color-ink-subtle)]">
                        Contribution
                      </span>
                      <span className="num font-semibold text-[var(--color-profit)]">
                        {selected.outcome === 'deal'
                          ? formatCurrency(selected.profitContribution)
                          : '$0.00'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-[var(--color-ink-subtle)]">
                        Post-Walkaway
                      </span>
                      <span className="font-semibold text-[var(--color-ink-muted)]">
                        {selected.outcome === 'deal'
                          ? 'Won at Stall #04'
                          : selected.defectedTo === 'square_bowl'
                            ? 'Defected → Square Bowl'
                            : selected.defectedTo === 'gilded_ladle'
                              ? 'Defected → Gilded Ladle'
                              : 'Left Plaza'}
                      </span>
                    </div>
                  </div>
                </div>
              </BroadsheetCard>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
