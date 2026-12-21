'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, GitCompareArrows, Play, RotateCcw, Save, Sparkles } from 'lucide-react';
import {
  formatCurrency,
  formatPct,
  formatSignedCurrency,
} from '@/lib/domain/math';
import type {
  ComparePayload,
  DiffLine,
  InstructionVersion,
  SimulationRunRecord,
} from '@/lib/domain/types';
import {
  ChartCard,
  SingleAxisLineChart,
  type ChartDatum,
  type ChartSeries,
} from '@/components/charts/broadsheet-charts';
import { BroadsheetCard } from '@/components/ui/primitives';

const STRATEGY_PRESETS = [
  {
    id: 'newsvendor',
    name: 'Newsvendor Prep',
    note: 'Scale hot prep tightly to traffic multipliers to minimize perishable spoilage.',
    pricing: `Apply strict Newsvendor inventory discipline across all 6 market days:
- Cut hot-kitchen prep sharply on rainy 0.70x days (~18-20 hot units, 4-5 yuzu teas).
- Keep normal 1.00x days lean (~25-27 hot units) to eliminate zero-salvage end-of-day waste.
- Scale up to 31-34 hot units and raise mains +$0.75-$1.25 on 1.20x-1.35x surge days.`,
    negotiation: null,
  },
  {
    id: 'bundles',
    name: 'Margin & Combo Defense',
    note: 'Hold firm on high-WTP segments and pivot discount pushback into 80%-margin tea combos.',
    pricing: null,
    negotiation: `Maximize contribution dollars through segment-aware pricing and high-margin bundles:
- Never volunteer a discount on Turn 1; hold firm at 100% posted list price for rushed executives and loyal regulars.
- Pitch adding House Yuzu Iced Tea ($0.90 COGS, 80% margin) or Scallion Pancake ($1.40 COGS) instead of cutting main prices.
- Anchor 4+ item study-group orders at a structured 5-7% volume tier.`,
  },
  {
    id: 'clearance',
    name: 'Late-Day Clearance',
    note: 'Liquidate zero-salvage hot items in Slots 8-10 above unit COGS instead of taking waste.',
    pricing: null,
    negotiation: `Protect peak-hour prices while clearing zero-salvage perishables before closing:
- During Early and Peak windows (Slots 1-7), hold disciplined margins and convert price pushback with combo value.
- During the Closing window (Slots 8-10), unsold hot items spoil to $0 salvage at 2:30 PM: accept any reasonable offer at least $2.50 above unit COGS so hot food converts into cash rather than spoilage.`,
  },
] as const;

function DiffViewer({ title, lines }: { title: string; lines: DiffLine[] }) {
  const hasChanges = lines.some((l) => l.type !== 'context');
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <h4 className="font-mono-ledger text-xs font-semibold uppercase tracking-wider text-[var(--color-ink-muted)]">
          {title}
        </h4>
        {!hasChanges && (
          <span className="font-mono-ledger text-[11px] text-[var(--color-ink-subtle)]">
            No lines changed
          </span>
        )}
      </div>
      <div className="overflow-x-auto overscroll-x-contain rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] font-mono-ledger text-xs">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className={`flex gap-3 px-3 py-1 leading-relaxed ${
              line.type === 'added'
                ? 'bg-[var(--color-profit-bg)] text-[var(--color-profit)]'
                : line.type === 'removed'
                  ? 'bg-[var(--color-loss-bg)] text-[var(--color-loss)]'
                  : 'text-[var(--color-ink-muted)]'
            }`}
          >
            <span className="w-4 shrink-0 select-none font-semibold">
              {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}
            </span>
            <span className="whitespace-pre-wrap break-words">{line.text || ' '}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkbenchView({
  versions,
  runs,
  activeVersionId,
  initialCompareRunA,
  initialCompareRunB,
  onVersionCreated,
  onSaveAndRun,
}: {
  versions: InstructionVersion[];
  runs: SimulationRunRecord[];
  activeVersionId: string;
  initialCompareRunA?: string | null;
  initialCompareRunB?: string | null;
  onVersionCreated: (version: InstructionVersion) => void;
  onSaveAndRun: (versionId: string) => void;
}) {
  const [selectedVerId, setSelectedVerId] = useState(
    activeVersionId || versions[versions.length - 1]?.id || 'v1',
  );
  const selectedVersion = useMemo(
    () =>
      versions.find((v) => v.id === selectedVerId) ??
      versions[versions.length - 1] ??
      null,
    [versions, selectedVerId],
  );

  const [label, setLabel] = useState('');
  const [changeNotes, setChangeNotes] = useState('');
  const [pricingText, setPricingText] = useState(
    selectedVersion?.pricingInstructions ?? '',
  );
  const [negotiationText, setNegotiationText] = useState(
    selectedVersion?.negotiationInstructions ?? '',
  );
  const [buyerText, setBuyerText] = useState(
    selectedVersion?.buyerInstructions ?? '',
  );
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saveErrorRef = useRef<HTMLParagraphElement | null>(null);

  const isDirty = Boolean(
    selectedVersion &&
      (pricingText !== selectedVersion.pricingInstructions ||
        negotiationText !== selectedVersion.negotiationInstructions ||
        buyerText !== selectedVersion.buyerInstructions),
  );

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Sync editor fields when user clicks a version chip
  const loadVersionIntoEditor = (v: InstructionVersion) => {
    setSelectedVerId(v.id);
    setPricingText(v.pricingInstructions);
    setNegotiationText(v.negotiationInstructions);
    setBuyerText(v.buyerInstructions);
    setLabel('');
    setChangeNotes('');
    setSaveNotice(null);
    setSaveError(null);
  };

  const completedOrHaltedRuns = useMemo(
    () => runs.filter((r) => r.status !== 'queued'),
    [runs],
  );

  const [manualRunAId, setManualRunAId] = useState<string | null>(null);
  const [manualRunBId, setManualRunBId] = useState<string | null>(null);

  const runAId = useMemo(() => {
    const candidate = manualRunAId ?? initialCompareRunA ?? null;
    if (candidate && completedOrHaltedRuns.some((r) => r.id === candidate)) {
      return candidate;
    }
    return completedOrHaltedRuns[completedOrHaltedRuns.length - 1]?.id ?? '';
  }, [manualRunAId, initialCompareRunA, completedOrHaltedRuns]);

  const runBId = useMemo(() => {
    const candidate = manualRunBId ?? initialCompareRunB ?? null;
    if (candidate && completedOrHaltedRuns.some((r) => r.id === candidate)) {
      return candidate;
    }
    return completedOrHaltedRuns[0]?.id ?? '';
  }, [manualRunBId, initialCompareRunB, completedOrHaltedRuns]);

  const [compareData, setCompareData] = useState<ComparePayload | null>(null);
  const [loadingCompare, setLoadingCompare] = useState(false);

  useEffect(() => {
    if (!runAId || !runBId || completedOrHaltedRuns.length < 2) return;
    let cancelled = false;
    void (async () => {
      setLoadingCompare(true);
      try {
        const res = await fetch(
          `/api/compare?runA=${encodeURIComponent(runAId)}&runB=${encodeURIComponent(runBId)}`,
        );
        const data: ComparePayload | null = res.ok ? await res.json() : null;
        if (!cancelled) setCompareData(data);
      } finally {
        if (!cancelled) setLoadingCompare(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [runAId, runBId, completedOrHaltedRuns.length]);

  const visibleCompareData =
    completedOrHaltedRuns.length >= 2 && runAId && runBId ? compareData : null;

  const nextVersionNumber =
    versions.reduce((m, v) => Math.max(m, v.versionNumber), 0) + 1;

  const handleSave = async (andRun: boolean) => {
    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      const res = await fetch('/api/instructions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label:
            label.trim() || `v${nextVersionNumber} — Strategy Iteration ${nextVersionNumber}`,
          changeNotes:
            changeNotes.trim() ||
            `Edited from ${selectedVerId} in Iteration Workbench`,
          pricingInstructions: pricingText,
          negotiationInstructions: negotiationText,
          buyerInstructions: buyerText,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to save instruction version');
      }
      const created = json.version as InstructionVersion;
      onVersionCreated(created);
      setSelectedVerId(created.id);
      setLabel('');
      setChangeNotes('');
      setSaveNotice(`Saved immutable snapshot ${created.id}.`);
      if (andRun) {
        onSaveAndRun(created.id);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed');
      queueMicrotask(() => saveErrorRef.current?.focus());
    } finally {
      setSaving(false);
    }
  };

  const bestProfitByVersion = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of runs) {
      if (r.status !== 'completed') continue;
      const prev = map.get(r.instructionVersionId);
      if (prev === undefined || r.totalNetProfit > prev) {
        map.set(r.instructionVersionId, r.totalNetProfit);
      }
    }
    return map;
  }, [runs]);

  const overlaySeries: ChartSeries[] = useMemo(() => {
    if (!compareData) return [];
    return [
      {
        key: 'runA',
        label: `Run #${compareData.runA.run.id} (${compareData.runA.instructionVersion.id})`,
        colorVar: 'var(--chart-2)',
        dashArray: '6 4',
      },
      {
        key: 'runB',
        label: `Run #${compareData.runB.run.id} (${compareData.runB.instructionVersion.id})`,
        colorVar: 'var(--chart-1)',
      },
    ];
  }, [compareData]);

  const overlayData: ChartDatum[] = useMemo(() => {
    if (!compareData) return [];
    const maxDays = Math.max(
      compareData.runA.days.length,
      compareData.runB.days.length,
    );
    return Array.from({ length: maxDays }, (_, idx) => {
      const dNum = idx + 1;
      const dayA = compareData.runA.days.find((d) => d.dayNumber === dNum);
      const dayB = compareData.runB.days.find((d) => d.dayNumber === dNum);
      return {
        label: `D${dNum}`,
        values: {
          runA: dayA?.netProfit ?? 0,
          runB: dayB?.netProfit ?? 0,
        },
      };
    });
  }, [compareData]);

  return (
    <div className="space-y-6">
      {/* Section 1: Instruction Editor & Version History */}
      <BroadsheetCard
        kicker="Prompt Engineering Workbench"
        title="Edit Seller & Buyer Instructions"
        subtitle="Every edit saves an immutable version snapshot (v1, v2, ...) so every simulation run stays reproducible"
      >
        <div className="space-y-4">
          {/* Version Strip */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Saved Instruction Versions (click to load into editor)
              </p>
              {isDirty && selectedVersion && (
                <div className="flex items-center gap-2">
                  <span className="rounded-[var(--radius-sm)] border border-[var(--color-warn)] bg-[var(--color-warn-bg)] px-2 py-0.5 font-mono-ledger text-[10px] font-semibold uppercase tracking-wider text-[var(--color-warn)]">
                    Unsaved edits
                  </span>
                  <button
                    type="button"
                    onClick={() => loadVersionIntoEditor(selectedVersion)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {versions.map((v) => {
                const best = bestProfitByVersion.get(v.id);
                const active = selectedVerId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => loadVersionIntoEditor(v)}
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-1.5 text-left text-xs transition-colors ${
                      active
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-bg)]'
                        : 'border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                    }`}
                  >
                    <span className="font-mono-ledger font-semibold">{v.id}</span>
                    <span className="max-w-[180px] truncate">{v.label.replace(/^v\d+\s*[—-]\s*/, '')}</span>
                    {best !== undefined && (
                      <span
                        className={`num font-mono-ledger text-[11px] font-semibold ${
                          active
                            ? 'opacity-90'
                            : best >= 0
                              ? 'text-[var(--color-profit)]'
                              : 'text-[var(--color-loss)]'
                        }`}
                      >
                        {formatCurrency(best)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* HBS Strategy Starter Presets */}
          <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 py-2">
            <span className="inline-flex items-center gap-1 font-mono-ledger text-[10px] font-semibold uppercase tracking-wider text-[var(--color-ink-subtle)]">
              <Sparkles className="h-3 w-3 text-[var(--color-accent)]" aria-hidden="true" />
              HBS Playbook Starters:
            </span>
            {STRATEGY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  if (preset.pricing) setPricingText(preset.pricing);
                  if (preset.negotiation) setNegotiationText(preset.negotiation);
                  setLabel(`v${nextVersionNumber} — ${preset.name}`);
                  setChangeNotes(preset.note);
                  setSaveNotice(`Loaded "${preset.name}" preset into editor — review and save.`);
                }}
                className="min-h-[34px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-accent)]"
              >
                {preset.name}
              </button>
            ))}
          </div>

          {/* 3 Structured Editors */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono-ledger text-[11px] font-semibold uppercase tracking-wider text-[var(--color-accent)]">
                Seller Pricing Agent Instructions
              </span>
              <textarea
                name="pricingInstructions"
                autoComplete="off"
                rows={9}
                value={pricingText}
                onChange={(e) => setPricingText(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] p-3 text-xs leading-relaxed text-[var(--color-ink)]"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-mono-ledger text-[11px] font-semibold uppercase tracking-wider text-[var(--color-accent)]">
                Seller Negotiation Agent Instructions
              </span>
              <textarea
                name="negotiationInstructions"
                autoComplete="off"
                rows={9}
                value={negotiationText}
                onChange={(e) => setNegotiationText(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] p-3 text-xs leading-relaxed text-[var(--color-ink)]"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-mono-ledger text-[11px] font-semibold uppercase tracking-wider text-[var(--chart-2)]">
                Buyer / Customer Agent Instructions
              </span>
              <textarea
                name="buyerInstructions"
                autoComplete="off"
                rows={9}
                value={buyerText}
                onChange={(e) => setBuyerText(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] p-3 text-xs leading-relaxed text-[var(--color-ink)]"
              />
            </label>
          </div>

          {/* Save Footer */}
          <div className="grid grid-cols-1 gap-3 border-t border-[var(--color-border)] pt-4 sm:grid-cols-12 sm:items-end">
            <label className="flex flex-col gap-1 sm:col-span-4">
              <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Version Label (optional)
              </span>
              <input
                type="text"
                name="versionLabel"
                autoComplete="off"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={`v${nextVersionNumber} — e.g. Combo Bundles & Rainy Prep…`}
                className="min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-4">
              <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Hypothesis / What Changed
              </span>
              <input
                type="text"
                name="changeNotes"
                autoComplete="off"
                value={changeNotes}
                onChange={(e) => setChangeNotes(e.target.value)}
                placeholder="e.g. Cut rainy prep & pivot discounts into Yuzu Tea combos…"
                className="min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
              />
            </label>

            <div className="flex flex-wrap gap-2 sm:col-span-4 sm:justify-end">
              <button
                type="button"
                disabled={saving}
                aria-busy={saving}
                onClick={() => handleSave(false)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-ink)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? 'Saving…' : `Save as v${nextVersionNumber}`}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                aria-busy={saving}
                onClick={() => handleSave(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? 'Starting…' : `Save & Run v${nextVersionNumber}`}</span>
              </button>
            </div>
          </div>

          {saveNotice && (
            <p
              role="status"
              aria-live="polite"
              className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-profit)]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {saveNotice}
            </p>
          )}
          {saveError && (
            <p
              ref={saveErrorRef}
              tabIndex={-1}
              role="alert"
              className="text-xs font-medium text-[var(--color-loss)]"
            >
              {saveError}
            </p>
          )}
        </div>
      </BroadsheetCard>

      {/* Section 2: Side-by-Side Run Comparison */}
      <BroadsheetCard
        kicker="Controlled Experiment Analysis"
        title="Compare Two Runs Side by Side"
        subtitle="Inspect KPI deltas, daily profit trajectory, and exact line-by-line instruction diffs"
      >
        {completedOrHaltedRuns.length < 2 ? (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] p-5 text-sm text-[var(--color-ink-muted)]">
            <p className="font-semibold text-[var(--color-ink)]">
              Run at least two simulations to compare strategies side by side.
            </p>
            <p className="mt-1 text-xs">
              Edit the Seller or Buyer instructions above, click{' '}
              <strong>Save &amp; Run v{nextVersionNumber}</strong>, and compare the new
              run directly against your baseline.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--chart-2)]">
                  Baseline Run A
                </span>
                <select
                  name="compareRunA"
                  autoComplete="off"
                  value={runAId}
                  onChange={(e) => setManualRunAId(e.target.value)}
                  className="min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
                >
                  {completedOrHaltedRuns.map((r) => (
                    <option key={r.id} value={r.id}>
                      Run #{r.id} · {r.instructionVersionId} · {formatCurrency(r.totalNetProfit)} ({r.status})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-accent)]">
                  Candidate Run B
                </span>
                <select
                  name="compareRunB"
                  autoComplete="off"
                  value={runBId}
                  onChange={(e) => setManualRunBId(e.target.value)}
                  className="min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
                >
                  {completedOrHaltedRuns.map((r) => (
                    <option key={r.id} value={r.id}>
                      Run #{r.id} · {r.instructionVersionId} · {formatCurrency(r.totalNetProfit)} ({r.status})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {loadingCompare && (
              <p role="status" aria-live="polite" className="text-xs text-[var(--color-ink-muted)]">
                Computing KPI deltas and instruction diff…
              </p>
            )}

            {visibleCompareData && (
              <div className="space-y-5">
                {/* KPI Delta Table */}
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b-2 border-[var(--color-ink)] font-mono-ledger text-[11px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                        <th scope="col" className="py-2 pr-3 font-medium">Metric</th>
                        <th scope="col" className="py-2 px-3 text-right font-medium">
                          Run #{visibleCompareData.runA.run.id} ({visibleCompareData.runA.instructionVersion.id})
                        </th>
                        <th scope="col" className="py-2 px-3 text-right font-medium">
                          Run #{visibleCompareData.runB.run.id} ({visibleCompareData.runB.instructionVersion.id})
                        </th>
                        <th scope="col" className="py-2 pl-3 text-right font-medium">Delta (B − A)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {[
                        {
                          label: '6-Day Net Profit',
                          a: formatCurrency(visibleCompareData.runA.run.totalNetProfit),
                          b: formatCurrency(visibleCompareData.runB.run.totalNetProfit),
                          delta: formatSignedCurrency(
                            visibleCompareData.runB.run.totalNetProfit -
                              visibleCompareData.runA.run.totalNetProfit,
                          ),
                          good:
                            visibleCompareData.runB.run.totalNetProfit >=
                            visibleCompareData.runA.run.totalNetProfit,
                        },
                        {
                          label: 'Total Revenue',
                          a: formatCurrency(visibleCompareData.runA.run.totalRevenue),
                          b: formatCurrency(visibleCompareData.runB.run.totalRevenue),
                          delta: formatSignedCurrency(
                            visibleCompareData.runB.run.totalRevenue -
                              visibleCompareData.runA.run.totalRevenue,
                          ),
                          good:
                            visibleCompareData.runB.run.totalRevenue >=
                            visibleCompareData.runA.run.totalRevenue,
                        },
                        {
                          label: 'Spoilage Cost',
                          a: formatCurrency(visibleCompareData.runA.run.totalSpoilageCost),
                          b: formatCurrency(visibleCompareData.runB.run.totalSpoilageCost),
                          delta: formatSignedCurrency(
                            visibleCompareData.runB.run.totalSpoilageCost -
                              visibleCompareData.runA.run.totalSpoilageCost,
                          ),
                          good:
                            visibleCompareData.runB.run.totalSpoilageCost <=
                            visibleCompareData.runA.run.totalSpoilageCost,
                        },
                        {
                          label: 'Units Sold',
                          a: String(visibleCompareData.runA.run.totalUnitsSold),
                          b: String(visibleCompareData.runB.run.totalUnitsSold),
                          delta: `${visibleCompareData.runB.run.totalUnitsSold - visibleCompareData.runA.run.totalUnitsSold >= 0 ? '+' : ''}${visibleCompareData.runB.run.totalUnitsSold - visibleCompareData.runA.run.totalUnitsSold}`,
                          good:
                            visibleCompareData.runB.run.totalUnitsSold >=
                            visibleCompareData.runA.run.totalUnitsSold,
                        },
                        {
                          label: 'Average Discount',
                          a: formatPct(visibleCompareData.runA.run.avgDiscountPct),
                          b: formatPct(visibleCompareData.runB.run.avgDiscountPct),
                          delta: `${visibleCompareData.runB.run.avgDiscountPct - visibleCompareData.runA.run.avgDiscountPct >= 0 ? '+' : ''}${(visibleCompareData.runB.run.avgDiscountPct - visibleCompareData.runA.run.avgDiscountPct).toFixed(1)} pp`,
                          good:
                            visibleCompareData.runB.run.avgDiscountPct <=
                            visibleCompareData.runA.run.avgDiscountPct,
                        },
                        {
                          label: 'Close Rate',
                          a: formatPct(visibleCompareData.runA.run.closeRatePct),
                          b: formatPct(visibleCompareData.runB.run.closeRatePct),
                          delta: `${visibleCompareData.runB.run.closeRatePct - visibleCompareData.runA.run.closeRatePct >= 0 ? '+' : ''}${(visibleCompareData.runB.run.closeRatePct - visibleCompareData.runA.run.closeRatePct).toFixed(1)} pp`,
                          good:
                            visibleCompareData.runB.run.closeRatePct >=
                            visibleCompareData.runA.run.closeRatePct,
                        },
                        {
                          label: 'Model Calls',
                          a: String(visibleCompareData.runA.run.totalModelCalls),
                          b: String(visibleCompareData.runB.run.totalModelCalls),
                          delta: `${visibleCompareData.runB.run.totalModelCalls - visibleCompareData.runA.run.totalModelCalls >= 0 ? '+' : ''}${visibleCompareData.runB.run.totalModelCalls - visibleCompareData.runA.run.totalModelCalls}`,
                          good: null,
                        },
                      ].map((row) => (
                        <tr key={row.label}>
                          <th scope="row" className="py-2 pr-3 font-medium text-[var(--color-ink)]">
                            {row.label}
                          </th>
                          <td className="num py-2 px-3 text-right font-mono-ledger text-[var(--color-ink-muted)]">
                            {row.a}
                          </td>
                          <td className="num py-2 px-3 text-right font-mono-ledger font-semibold text-[var(--color-ink)]">
                            {row.b}
                          </td>
                          <td
                            className={`num py-2 pl-3 text-right font-mono-ledger font-semibold ${
                              row.good === true
                                ? 'text-[var(--color-profit)]'
                                : row.good === false
                                  ? 'text-[var(--color-loss)]'
                                  : 'text-[var(--color-ink-muted)]'
                            }`}
                          >
                            {row.delta}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Day 1-6 Net Profit Overlay Chart */}
                <ChartCard
                  kicker="Run Trajectory Overlay"
                  title="Day-by-Day Net Profit: Run A vs. Run B"
                  series={overlaySeries}
                  data={overlayData}
                  formatValue={formatCurrency}
                >
                  <SingleAxisLineChart
                    series={overlaySeries}
                    data={overlayData}
                    formatY={(v) =>
                      v < 0 ? `-$${Math.abs(v).toFixed(0)}` : `$${v.toFixed(0)}`
                    }
                    ariaLabel="Comparison of daily net profit between Run A and Run B"
                  />
                </ChartCard>

                {/* Inline Instruction Diff */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display flex items-center gap-2 text-lg font-semibold text-[var(--color-ink)]">
                      <GitCompareArrows
                        className="h-5 w-5 text-[var(--color-accent)]"
                        aria-hidden="true"
                      />
                      Instruction Diff ({visibleCompareData.runA.instructionVersion.id} →{' '}
                      {visibleCompareData.runB.instructionVersion.id})
                    </h3>
                    {visibleCompareData.identicalInstructions && (
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-2.5 py-1 font-mono-ledger text-xs text-[var(--color-ink-muted)]">
                        Identical instructions — both runs used{' '}
                        {visibleCompareData.runA.instructionVersion.id}
                      </span>
                    )}
                  </div>

                  <DiffViewer
                    title="Seller Pricing Instructions"
                    lines={visibleCompareData.diffs.pricingInstructions}
                  />
                  <DiffViewer
                    title="Seller Negotiation Instructions"
                    lines={visibleCompareData.diffs.negotiationInstructions}
                  />
                  <DiffViewer
                    title="Buyer / Customer Instructions"
                    lines={visibleCompareData.diffs.buyerInstructions}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </BroadsheetCard>
    </div>
  );
}
