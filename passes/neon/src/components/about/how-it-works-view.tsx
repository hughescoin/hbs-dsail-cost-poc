'use client';

import { MODEL_CONFIG } from '@/lib/ai/config';
import {
  BEVERAGE_COOLER_CAP,
  FIXED_DAILY_STALL_FEE,
  HOT_KITCHEN_PREP_CAP,
  VENDOR_NAME,
} from '@/lib/domain/catalog';
import { BroadsheetCard } from '@/components/ui/primitives';

export function HowItWorksView() {
  return (
    <div className="space-y-6">
      <BroadsheetCard
        kicker="HBS DSAIL Showcase Explainer"
        title={`Inside ${VENDOR_NAME}: Multi-Agent Pricing & Negotiation`}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 text-sm leading-relaxed text-[var(--color-ink)] lg:col-span-7">
            <p>
              <strong>The Business Problem:</strong> Every weekday morning on Brattle
              Plaza in Harvard Square, a small artisanal food stall must decide what to
              charge and how much perishable food to prep before seeing competitor
              chalkboards. Over-prepping on a rainy Tuesday wastes sunk ingredient costs
              ($0 salvage on hot kitchen items); under-prepping on a street-fair
              Wednesday forfeits high-margin sales.
            </p>
            <p className="text-[var(--color-ink-muted)]">
              Once the stall opens, 10 diverse customers arrive each day across Early,
              Peak, and Closing windows—from time-crunched executives to sharp bargain
              hunters and 5-person study groups. Testing pricing and haggling strategies
              on real diners is expensive; <strong>MarketLedger</strong> simulates an
              entire 6-day week (60 multi-turn negotiations) so MBA operators can iterate
              on seller instructions and measure exact P&amp;L impact.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Hot Prep Cap
              </p>
              <p className="num mt-1 font-mono-ledger text-lg font-semibold text-[var(--color-ink)] sm:text-xl">
                {HOT_KITCHEN_PREP_CAP} units/day
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                100% perishable at 2:30 PM
              </p>
            </div>
            <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Beverage Cooler
              </p>
              <p className="num mt-1 font-mono-ledger text-lg font-semibold text-[var(--color-ink)] sm:text-xl">
                {BEVERAGE_COOLER_CAP} bottles
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                $0.50 carry-over salvage
              </p>
            </div>
            <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Daily Stall Overhead
              </p>
              <p className="num mt-1 font-mono-ledger text-lg font-semibold text-[var(--color-ink)] sm:text-xl">
                ${FIXED_DAILY_STALL_FEE.toFixed(0)} / day
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                $270 across 6-day week
              </p>
            </div>
            <div className="min-w-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5">
              <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Scale per Run
              </p>
              <p className="num mt-1 font-mono-ledger text-lg font-semibold text-[var(--color-ink)] sm:text-xl">
                60 deals max
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                6 days × 10 visits × ≤5 turns
              </p>
            </div>
          </div>
        </div>
      </BroadsheetCard>

      {/* Bespoke Inline SVG Information Asymmetry Diagram */}
      <BroadsheetCard
        kicker="Game-Theoretic Architecture"
        title="Information Asymmetry Across Agents"
        subtitle="The deterministic harness enforces strict information walls so negotiations behave like a real market"
      >
        <div className="overflow-x-auto overscroll-x-contain">
          <svg
            viewBox="0 0 900 290"
            role="img"
            aria-label="Diagram showing private seller vault, shared Brattle Plaza market floor, and private customer and rival vaults"
            className="h-auto w-full min-w-[640px]"
          >
            {/* Left Box: Seller Vault */}
            <rect
              x="16"
              y="20"
              width="256"
              height="248"
              rx="10"
              fill="var(--color-accent-bg)"
              stroke="var(--color-accent)"
              strokeWidth="1.75"
              strokeDasharray="6 4"
            />
            <text
              x="34"
              y="46"
              fill="var(--color-accent)"
              fontSize="11"
              fontWeight="700"
              className="font-mono-ledger"
            >
              SELLER PRIVATE VAULT
            </text>
            <text x="34" y="72" fill="var(--color-ink)" fontSize="14" fontWeight="700">
              Pricing &amp; Negotiation Agents
            </text>
            <text x="34" y="102" fill="var(--color-ink)" fontSize="12">
              • Exact unit COGS &amp; salvage values
            </text>
            <text x="34" y="124" fill="var(--color-ink)" fontSize="12">
              • Live remaining stock per SKU
            </text>
            <text x="34" y="146" fill="var(--color-ink)" fontSize="12">
              • Prior days&apos; P&amp;L &amp; spoilage
            </text>
            <text x="34" y="168" fill="var(--color-ink)" fontSize="12">
              • User Seller Instructions
            </text>
            <rect
              x="34"
              y="194"
              width="220"
              height="54"
              rx="6"
              fill="var(--color-surface)"
              stroke="var(--color-border-strong)"
            />
            <text
              x="46"
              y="216"
              fill="var(--color-loss)"
              fontSize="11"
              fontWeight="700"
              className="font-mono-ledger"
            >
              BLIND TO:
            </text>
            <text x="46" y="236" fill="var(--color-ink-muted)" fontSize="11.5">
              Customer persona &amp; secret max WTP
            </text>

            {/* Center Box: Shared Market Floor */}
            <rect
              x="312"
              y="20"
              width="276"
              height="248"
              rx="10"
              fill="var(--color-surface)"
              stroke="var(--color-ink)"
              strokeWidth="2"
            />
            <text
              x="332"
              y="46"
              fill="var(--color-ink-subtle)"
              fontSize="11"
              fontWeight="700"
              className="font-mono-ledger"
            >
              SHARED HARNESS FLOOR
            </text>
            <text x="332" y="72" fill="var(--color-ink)" fontSize="14" fontWeight="700">
              Brattle Plaza Public State
            </text>
            <text x="332" y="102" fill="var(--color-ink)" fontSize="12">
              • Daily weather &amp; traffic forecast
            </text>
            <text x="332" y="124" fill="var(--color-ink)" fontSize="12">
              • All 3 stalls&apos; posted chalkboards
            </text>
            <text x="332" y="146" fill="var(--color-ink)" fontSize="12">
              • SOLD OUT item flags (not counts)
            </text>
            <text x="332" y="168" fill="var(--color-ink)" fontSize="12">
              • Turn 1–5 live counter dialogue
            </text>
            <text x="332" y="190" fill="var(--color-ink)" fontSize="12">
              • Deterministic price-lock &amp; stock math
            </text>
            <rect
              x="332"
              y="208"
              width="236"
              height="40"
              rx="6"
              fill="var(--color-profit-bg)"
              stroke="var(--color-profit)"
            />
            <text
              x="346"
              y="232"
              fill="var(--color-profit)"
              fontSize="11.5"
              fontWeight="700"
              className="font-mono-ledger"
            >
              ACID Settlement → Daily P&amp;L Feed
            </text>

            {/* Right Box: Customer & Rival Vaults */}
            <rect
              x="628"
              y="20"
              width="256"
              height="248"
              rx="10"
              fill="var(--color-surface-alt)"
              stroke="var(--chart-2)"
              strokeWidth="1.75"
              strokeDasharray="6 4"
            />
            <text
              x="646"
              y="46"
              fill="var(--chart-2)"
              fontSize="11"
              fontWeight="700"
              className="font-mono-ledger"
            >
              CUSTOMER &amp; RIVAL VAULTS
            </text>
            <text x="646" y="72" fill="var(--color-ink)" fontSize="14" fontWeight="700">
              5 Personas &amp; 2 Rival Stalls
            </text>
            <text x="646" y="102" fill="var(--color-ink)" fontSize="12">
              • Private per-item WTP &amp; wallet cap
            </text>
            <text x="646" y="124" fill="var(--color-ink)" fontSize="12">
              • Patience limit (3–5 turns)
            </text>
            <text x="646" y="146" fill="var(--color-ink)" fontSize="12">
              • Rival brand affinities &amp; own COGS
            </text>
            <text x="646" y="168" fill="var(--color-ink)" fontSize="12">
              • User Buyer Instructions
            </text>
            <rect
              x="646"
              y="194"
              width="220"
              height="54"
              rx="6"
              fill="var(--color-surface)"
              stroke="var(--color-border-strong)"
            />
            <text
              x="658"
              y="216"
              fill="var(--color-loss)"
              fontSize="11"
              fontWeight="700"
              className="font-mono-ledger"
            >
              BLIND TO:
            </text>
            <text x="658" y="236" fill="var(--color-ink-muted)" fontSize="11.5">
              Brattle&apos;s COGS, profit &amp; exact stock
            </text>

            {/* Arrows connecting vaults to Shared Market Floor */}
            <line
              x1="272"
              y1="144"
              x2="310"
              y2="144"
              stroke="var(--color-ink)"
              strokeWidth="2"
            />
            <polygon points="312,144 303,139 303,149" fill="var(--color-ink)" />
            <line
              x1="628"
              y1="144"
              x2="590"
              y2="144"
              stroke="var(--color-ink)"
              strokeWidth="2"
            />
            <polygon points="588,144 597,139 597,149" fill="var(--color-ink)" />
          </svg>
        </div>
      </BroadsheetCard>

      {/* 5-Stage Harness Loop */}
      <BroadsheetCard
        kicker="Deterministic Server Harness"
        title="How Each Simulated Market Day Executes"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              step: '01',
              title: 'Simultaneous Morning Pricing',
              body: 'Our Pricing Agent and both AI rival stalls set daily prices and prep stock in parallel from public weather and prior-day results.',
            },
            {
              step: '02',
              title: 'Capacity & Bounds Guardrails',
              body: 'The harness clamps prices into realistic bounds and enforces the 34-unit hot kitchen cap using proportional rounding.',
            },
            {
              step: '03',
              title: '10 Sequential Negotiations',
              body: 'Customers arrive one by one across Early, Peak, and Late windows. Up to 5 turns per side run with strict price-lock and WTP guardrails.',
            },
            {
              step: '04',
              title: 'Atomic Stock & P&L Settlement',
              body: 'Every closed deal immediately decrements live inventory in Neon Postgres so later customers face authentic stockout pressure.',
            },
            {
              step: '05',
              title: 'EOD Analyst & Day d+1 Feed',
              body: 'Spoilage, net profit, and 3-vendor market shares settle at 2:30 PM; the Summarizer Agent feeds structured lessons into tomorrow.',
            },
          ].map((stage) => (
            <div
              key={stage.step}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4"
            >
              <p className="font-mono-ledger text-xs font-semibold text-[var(--color-accent)]">
                STEP {stage.step}
              </p>
              <h3 className="mt-1 text-sm font-semibold text-[var(--color-ink)]">
                {stage.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                {stage.body}
              </p>
            </div>
          ))}
        </div>
      </BroadsheetCard>

      {/* Technical & Governance Ledger */}
      <BroadsheetCard
        kicker="Production Governance & Telemetry"
        title="Platform Architecture & Spend Controls"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Agent Model (Single Config)
            </p>
            <p className="mt-1 font-mono-ledger text-xs font-semibold text-[var(--color-ink)]" translate="no">
              {MODEL_CONFIG.primary}
            </p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              AI SDK v7 structured outputs via Vercel AI Gateway.
            </p>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Privacy &amp; Compliance
            </p>
            <p className="mt-1 font-mono-ledger text-xs font-semibold text-[var(--color-profit)]" translate="no">
              zeroDataRetention: true
            </p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Enforced on every model call with per-run and per-agent Gateway reporting tags.
            </p>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              Durable Execution
            </p>
            <p className="mt-1 font-mono-ledger text-xs font-semibold text-[var(--color-ink)]" translate="no">
              Vercel Workflow 5 · 73 Steps
            </p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Survives function time limits &amp; browser reloads with resume-safe steps and Neon Postgres persistence.
            </p>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
            <p className="font-mono-ledger text-[10px] uppercase tracking-wider text-[var(--color-ink-subtle)]">
              HBS Spend Safety
            </p>
            <p className="mt-1 font-mono-ledger text-xs font-semibold text-[var(--color-warn)]">
              HTTP 402 Credit Guard
            </p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              No artificial call caps; halts immediately on Gateway HTTP 402 while preserving all completed results.
            </p>
          </div>
        </div>
      </BroadsheetCard>
    </div>
  );
}
