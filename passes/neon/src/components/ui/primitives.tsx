'use client';

import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Ban,
  Briefcase,
  CheckCircle2,
  Cloud,
  CloudRain,
  Compass,
  Heart,
  Lock,
  Moon,
  PackageX,
  PauseCircle,
  Sparkles,
  Sun,
  Tag,
  Users,
  Wind,
} from 'lucide-react';
import { PERSONA_PROFILES } from '@/lib/domain/catalog';
import { formatCurrency, formatSignedCurrency } from '@/lib/domain/math';
import type {
  NegotiationOutcome,
  PersonaId,
  WeatherKind,
} from '@/lib/domain/types';

export function AwningMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="4"
        width="28"
        height="4"
        rx="1.5"
        fill="var(--color-ink)"
      />
      <path
        d="M3 8H9V15C9 16.66 7.66 18 6 18C4.34 18 3 16.66 3 15V8Z"
        fill="var(--color-accent)"
      />
      <path
        d="M9 8H15V15C15 16.66 13.66 18 12 18C10.34 18 9 16.66 9 15V8Z"
        fill="var(--color-surface-alt)"
        stroke="var(--color-ink)"
        strokeWidth="1"
      />
      <path
        d="M15 8H21V15C21 16.66 19.66 18 18 18C16.34 18 15 16.66 15 15V8Z"
        fill="var(--color-accent)"
      />
      <path
        d="M21 8H29V15C29 16.66 27.66 18 26 18C24.34 18 23 16.66 23 15V8Z"
        fill="var(--color-surface-alt)"
        stroke="var(--color-ink)"
        strokeWidth="1"
      />
      <path
        d="M5 18V27H27V18"
        stroke="var(--color-ink)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="3"
        y1="27"
        x2="29"
        y2="27"
        stroke="var(--color-ink)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect
        x="11"
        y="21"
        width="10"
        height="4"
        rx="1"
        fill="var(--color-accent)"
        fillOpacity="0.22"
        stroke="var(--color-accent)"
        strokeWidth="1"
      />
    </svg>
  );
}

export function LedgerRule({ className = 'my-4' }: { className?: string }) {
  return <hr className={`broadsheet-rule ${className}`} aria-hidden="true" />;
}

export function BroadsheetCard({
  kicker,
  title,
  subtitle,
  actions,
  children,
  className = '',
  bodyClassName = 'p-4 sm:p-5',
}: {
  kicker?: string;
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={`rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] ${className}`}
    >
      {(kicker || title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {kicker && (
              <p className="font-mono-ledger text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--color-ink-subtle)]">
                {kicker}
              </p>
            )}
            {title && (
              <h2 className="font-display mt-0.5 text-lg font-semibold leading-tight text-[var(--color-ink)]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function KpiTile({
  label,
  value,
  sublabel,
  delta,
  deltaPositive,
  emphasis = 'default',
  tabular = true,
}: {
  label: string;
  value: string;
  sublabel?: string;
  delta?: string;
  deltaPositive?: boolean | null;
  emphasis?: 'default' | 'accent' | 'profit' | 'loss';
  tabular?: boolean;
}) {
  const borderClass =
    emphasis === 'accent'
      ? 'border-[var(--color-accent)]'
      : emphasis === 'profit'
        ? 'border-[var(--color-profit)]'
        : emphasis === 'loss'
          ? 'border-[var(--color-loss)]'
          : 'border-[var(--color-border)]';

  const valueColor =
    emphasis === 'profit'
      ? 'text-[var(--color-profit)]'
      : emphasis === 'loss'
        ? 'text-[var(--color-loss)]'
        : 'text-[var(--color-ink)]';

  return (
    <div
      className={`rounded-[var(--radius-md)] border ${borderClass} bg-[var(--color-surface)] p-3.5 shadow-[var(--shadow-card)] sm:p-4`}
    >
      <p className="text-xs font-medium text-[var(--color-ink-muted)]">{label}</p>
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <span
          className={`text-2xl font-semibold tracking-tight sm:text-[1.7rem] ${valueColor} ${tabular ? 'num font-mono-ledger' : ''}`}
        >
          {value}
        </span>
        {delta && (
          <span
            className={`num inline-flex items-center gap-0.5 rounded-[var(--radius-sm)] px-1.5 py-0.5 font-mono-ledger text-[11px] font-medium ${
              deltaPositive === true
                ? 'bg-[var(--color-profit-bg)] text-[var(--color-profit)]'
                : deltaPositive === false
                  ? 'bg-[var(--color-loss-bg)] text-[var(--color-loss)]'
                  : 'bg-[var(--color-surface-alt)] text-[var(--color-ink-muted)]'
            }`}
          >
            {deltaPositive === true && (
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            )}
            {deltaPositive === false && (
              <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
            )}
            {delta}
          </span>
        )}
      </div>
      {sublabel && (
        <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">{sublabel}</p>
      )}
    </div>
  );
}

export function DealStamp({
  outcome,
  compact = false,
}: {
  outcome: NegotiationOutcome;
  compact?: boolean;
}) {
  const config: Record<
    NegotiationOutcome,
    { label: string; classes: string; icon: ReactNode }
  > = {
    deal: {
      label: 'Closed Deal',
      classes:
        'border-[var(--color-profit)] bg-[var(--color-profit-bg)] text-[var(--color-profit)]',
      icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
    walkaway: {
      label: 'Walked Away',
      classes:
        'border-[var(--color-loss)] bg-[var(--color-loss-bg)] text-[var(--color-loss)]',
      icon: <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
    sold_out: {
      label: 'Stockout',
      classes:
        'border-[var(--color-warn)] bg-[var(--color-warn-bg)] text-[var(--color-warn)]',
      icon: <PackageX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
    halted: {
      label: 'Halted',
      classes:
        'border-[var(--color-warn)] bg-[var(--color-warn-bg)] text-[var(--color-warn)]',
      icon: <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
    in_progress: {
      label: 'Live',
      classes:
        'border-[var(--color-accent)] bg-[var(--color-accent-bg)] text-[var(--color-accent)]',
      icon: (
        <span
          className="animate-live-dot inline-block h-2 w-2 rounded-full bg-[var(--color-accent)]"
          aria-hidden="true"
        />
      ),
    },
  };

  const c = config[outcome];
  return (
    <span
      className={`animate-stamp inline-flex items-center gap-1 rounded-[var(--radius-sm)] border font-mono-ledger font-semibold uppercase tracking-[0.07em] ${c.classes} ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      }`}
    >
      {c.icon}
      <span>{c.label}</span>
    </span>
  );
}

export function InventoryBar({
  remaining,
  stocked,
  label,
}: {
  remaining: number;
  stocked: number;
  label: string;
}) {
  const pct = stocked > 0 ? Math.max(0, Math.min(100, (remaining / stocked) * 100)) : 0;
  const state =
    remaining <= 0 ? 'empty' : pct <= 25 ? 'low' : 'healthy';
  const fillColor =
    state === 'empty'
      ? 'bg-[var(--color-loss)]'
      : state === 'low'
        ? 'bg-[var(--color-warn)]'
        : 'bg-[var(--color-profit)]';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--color-ink-muted)]">{label}</span>
        <span
          className={`num font-mono-ledger font-medium ${
            state === 'empty'
              ? 'text-[var(--color-loss)]'
              : state === 'low'
                ? 'text-[var(--color-warn)]'
                : 'text-[var(--color-ink)]'
          }`}
        >
          {remaining <= 0 ? 'SOLD OUT' : `${remaining} / ${stocked}`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} remaining inventory`}
        aria-valuemin={0}
        aria-valuemax={stocked}
        aria-valuenow={remaining}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-inset)]"
      >
        <div
          className={`h-full w-full origin-left rounded-full transition-transform duration-300 ${fillColor}`}
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
}

export function PersonaChip({
  personaId,
  compact = false,
}: {
  personaId: PersonaId;
  compact?: boolean;
}) {
  const profile = PERSONA_PROFILES[personaId];
  const icons: Record<PersonaId, ReactNode> = {
    loyal_regular: <Heart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    bargain_hunter: <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    casual_browser: <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    time_crunched_exec: <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    group_orderer: <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  };

  return (
    <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-2 py-0.5 text-xs font-medium text-[var(--color-ink)]">
      {icons[personaId]}
      <span>{compact ? profile.shortLabel : profile.label}</span>
    </span>
  );
}

export function WeatherBadge({
  weather,
  tempF,
  trafficMultiplier,
}: {
  weather: WeatherKind;
  tempF: number;
  trafficMultiplier: number;
}) {
  const icon =
    weather === 'rainy' ? (
      <CloudRain className="h-3.5 w-3.5 text-[var(--chart-2)]" aria-hidden="true" />
    ) : weather === 'festival' ? (
      <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
    ) : weather === 'cloudy' ? (
      <Cloud className="h-3.5 w-3.5 text-[var(--color-ink-muted)]" aria-hidden="true" />
    ) : weather === 'breezy' ? (
      <Wind className="h-3.5 w-3.5 text-[var(--chart-4)]" aria-hidden="true" />
    ) : (
      <Sun className="h-3.5 w-3.5 text-[var(--color-warn)]" aria-hidden="true" />
    );

  return (
    <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink)]">
      {icon}
      <span className="capitalize">{weather}</span>
      <span className="num font-mono-ledger text-[var(--color-ink-muted)]">
        {tempF}°F
      </span>
      <span className="text-[var(--color-border-strong)]" aria-hidden="true">
        ·
      </span>
      <span className="num font-mono-ledger font-semibold text-[var(--color-ink)]">
        {trafficMultiplier.toFixed(2)}× traffic
      </span>
    </span>
  );
}

export function ZopaBar({
  unitCogs,
  dealPrice,
  listPrice,
  customerMaxWtp,
}: {
  unitCogs: number;
  dealPrice: number | null;
  listPrice: number;
  customerMaxWtp: number;
}) {
  const maxVal = Math.max(unitCogs, dealPrice ?? 0, listPrice, customerMaxWtp, 1) * 1.1;
  const pct = (v: number) => Math.max(0, Math.min(100, (v / maxVal) * 100));
  const zopaLeft = pct(unitCogs);
  const zopaRight = pct(Math.max(unitCogs, customerMaxWtp));
  const hasZopa = customerMaxWtp >= unitCogs;

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono-ledger text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--color-ink-muted)]">
          Zone of Possible Agreement (ZOPA)
        </p>
        {dealPrice !== null ? (
          <span className="num font-mono-ledger text-xs font-semibold text-[var(--color-profit)]">
            Seller Margin {formatSignedCurrency(dealPrice - unitCogs)} · Buyer Surplus{' '}
            {formatSignedCurrency(Math.max(0, customerMaxWtp - dealPrice))}
          </span>
        ) : (
          <span className="font-mono-ledger text-xs text-[var(--color-ink-muted)]">
            {hasZopa
              ? `Positive ZOPA (${formatCurrency(customerMaxWtp - unitCogs)} spread) — Deal missed`
              : 'Negative ZOPA — No mutually profitable price'}
          </span>
        )}
      </div>

      <div className="relative mt-4 h-6" aria-hidden="true">
        {/* Full track */}
        <div className="absolute inset-x-0 top-2.5 h-1.5 rounded-full bg-[var(--color-surface-inset)]" />
        {/* ZOPA range */}
        {hasZopa && (
          <div
            className="absolute top-2 h-2.5 rounded-full bg-[var(--color-profit)] opacity-35"
            style={{ left: `${zopaLeft}%`, width: `${Math.max(2, zopaRight - zopaLeft)}%` }}
          />
        )}
        {/* Cost floor marker */}
        <div
          className="absolute top-0.5 h-5 w-1 -translate-x-1/2 rounded-full bg-[var(--color-loss)]"
          style={{ left: `${pct(unitCogs)}%` }}
          title={`Vendor Unit COGS: ${formatCurrency(unitCogs)}`}
        />
        {/* List price marker */}
        <div
          className="absolute top-0.5 h-5 w-1 -translate-x-1/2 rounded-full bg-[var(--color-ink-muted)]"
          style={{ left: `${pct(listPrice)}%` }}
          title={`Posted List Price: ${formatCurrency(listPrice)}`}
        />
        {/* Customer WTP marker */}
        <div
          className="absolute top-0.5 h-5 w-1 -translate-x-1/2 rounded-full bg-[var(--chart-2)]"
          style={{ left: `${pct(customerMaxWtp)}%` }}
          title={`Customer Private WTP: ${formatCurrency(customerMaxWtp)}`}
        />
        {/* Deal price pin */}
        {dealPrice !== null && (
          <div
            className="absolute top-0 h-6 w-3 -translate-x-1/2 rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-accent)] shadow"
            style={{ left: `${pct(dealPrice)}%` }}
            title={`Closed Deal Price: ${formatCurrency(dealPrice)}`}
          />
        )}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--color-loss)]" />
          <span className="text-[var(--color-ink-muted)]">COGS:</span>
          <span className="num font-mono-ledger font-semibold">
            {formatCurrency(unitCogs)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--color-ink-muted)]" />
          <span className="text-[var(--color-ink-muted)]">List:</span>
          <span className="num font-mono-ledger font-semibold">
            {formatCurrency(listPrice)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--chart-2)]" />
          <span className="text-[var(--color-ink-muted)]">Max WTP:</span>
          <span className="num font-mono-ledger font-semibold">
            {formatCurrency(customerMaxWtp)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--color-accent)]" />
          <span className="text-[var(--color-ink-muted)]">Deal:</span>
          <span className="num font-mono-ledger font-semibold">
            {dealPrice !== null ? formatCurrency(dealPrice) : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ThemeToggle({
  theme,
  onToggle,
}: {
  theme: 'light' | 'dark';
  onToggle: (next: 'light' | 'dark') => void;
}) {
  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] p-0.5"
    >
      <button
        type="button"
        onClick={() => onToggle('light')}
        aria-pressed={theme === 'light'}
        aria-label="Switch to light theme"
        className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium transition-colors ${
          theme === 'light'
            ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
            : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
        }`}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Light</span>
      </button>
      <button
        type="button"
        onClick={() => onToggle('dark')}
        aria-pressed={theme === 'dark'}
        aria-label="Switch to dark theme"
        className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium transition-colors ${
          theme === 'dark'
            ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
            : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
        }`}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Dark</span>
      </button>
    </div>
  );
}

export function BudgetReachedBanner({
  runId,
  dayNumber,
  negotiationIndex,
  modelCalls,
  errorCode,
  errorMessage,
  completedDaysCount,
  onInspectPartial,
}: {
  runId: string;
  dayNumber: number;
  negotiationIndex: number;
  modelCalls: number;
  errorCode: string | null;
  errorMessage: string | null;
  completedDaysCount: number;
  onInspectPartial?: () => void;
}) {
  return (
    <section
      role="alert"
      aria-live="assertive"
      data-testid="budget-reached-screen"
      className="rounded-[var(--radius-lg)] border-2 border-[var(--color-warn)] bg-[var(--color-warn-bg)] p-5 shadow-[var(--shadow-elevated)] sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--color-warn)] bg-[var(--color-surface)] text-[var(--color-warn)]">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-mono-ledger text-xs font-semibold uppercase tracking-[0.09em] text-[var(--color-warn)]">
            HTTP 402 · AI Gateway Spend Control Triggered
          </p>
          <h2 className="font-display text-2xl font-semibold text-[var(--color-ink)]">
            Market Credit Limit Reached
          </h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink)]">
            Your Vercel AI Gateway credit limit stopped Run{' '}
            <span className="font-mono-ledger font-semibold">#{runId}</span> safely
            before exceeding budget. All completed days, financial entries, and
            negotiation transcripts up to the halt point remain saved in storage.
          </p>
          <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-3">
            <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Halt Location
              </p>
              <p className="num mt-0.5 font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
                Day {Math.max(1, dayNumber)} · Neg {negotiationIndex}/10
              </p>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Calls Completed
              </p>
              <p className="num mt-0.5 font-mono-ledger text-sm font-semibold text-[var(--color-ink)]">
                {modelCalls} model calls ({completedDaysCount} full day
                {completedDaysCount === 1 ? '' : 's'})
              </p>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Gateway Code
              </p>
              <p className="mt-0.5 font-mono-ledger text-sm font-semibold text-[var(--color-warn)]">
                {errorCode || 'quota_for_entity_exceeded'}
              </p>
            </div>
          </div>
          {errorMessage && (
            <p className="pt-1 font-mono-ledger text-xs text-[var(--color-ink-muted)]">
              Detail: {errorMessage}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 pt-3">
            {onInspectPartial && completedDaysCount > 0 && (
              <button
                type="button"
                onClick={onInspectPartial}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-ink)] px-4 py-2 text-sm font-semibold text-[var(--color-bg)] transition-opacity hover:opacity-90"
              >
                Inspect Partial Results &amp; Transcripts
              </button>
            )}
            <span className="text-xs text-[var(--color-ink-muted)]">
              To resume running new simulations, raise the API key budget or top up AI
              Gateway credits on your Vercel team.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ErrorBanner({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-loss)] bg-[var(--color-loss-bg)] p-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-loss)]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--color-loss)]">{title}</p>
          <p className="mt-0.5 break-words text-sm text-[var(--color-ink)]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-loss)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-loss)] hover:bg-[var(--color-loss)] hover:text-white"
        >
          Retry
        </button>
      )}
    </div>
  );
}
