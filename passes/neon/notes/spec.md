# Technical Specification: MarketLedger (Brattle Bao & Broth)

*(Revised after adversarial pre-build architectural critique — incorporates all C1–C8, M1–M8, and m1–m5 safeguards.)*

## 1. Architecture Overview & Stack

| Layer | Technology | Rationale |
| --- | --- | --- |
| Framework | Next.js 16.5 (App Router, TypeScript, Turbopack, Node.js runtime) | Latest Next.js App Router; full Node.js runtime (no Edge runtime). |
| Styling & Fonts | Tailwind CSS v4 + CSS Custom Property Design System (`globals.css`), `next/font/google` (`Fraunces`, `Plus_Jakarta_Sans`, `JetBrains_Mono`) | Distinctive editorial broadsheet design system with zero-FOUC light/dark themes. |
| AI SDK & Gateway | `ai` v7 (`generateText` + `Output.object`) + explicit API-key Gateway provider (`google/gemini-4-neon`) | Strict API-key auth (never OIDC), ZDR enforced on every call, structured outputs, prompt-cache friendly prefixes. Exact imports/signatures verified against installed `node_modules/ai` before writing Slice 2. |
| Durable Execution | Vercel Workflow 5 (`workflow` v5, `withWorkflow(nextConfig)`) with strict workflow/step file split + stateless DB-persisted step engine | Unlimited total run duration across 73 durable steps; resume-safe retries; survives browser close and 300s/800s limits; works locally and on Vercel. |
| Persistence | Neon Postgres (`@neondatabase/serverless`) via Vercel Marketplace (`vercel install neon`) + explicitly gated local file adapter for CI/E2E (`SIMULATION_STORAGE=file`) | ACID turn-by-turn writes, `sql.transaction([...])` inventory reconciliation, SQL transcript filtering, atomic env-scoped run IDs, visible on Vercel billing. |
| Charts & Diff | **Custom responsive inline SVG charts** built on `ChartCard` + pure-TS line diff | Zero SSR/width=0 bugs, lightweight bundle, CVD-validated CSS token palette, exact 24px max bar widths, 2px surface gaps, stroke dasharrays, keyboard focus, hover tooltips, built-in Table view toggle. |
| Testing & CI | Vitest (unit tests for harness math, WTP/stock guardrails, step idempotency, diff, error classifier) + Playwright (E2E browser flows with gated stub mode + isolated file store) + GitHub Actions CI | Zero LLM calls in tests/CI; full real-browser verification; never pollutes Neon DB. |

---

## 2. AI Model Configuration & Strict Gateway Compliance

All model identifiers live in one single-source-of-truth config file: `src/lib/ai/config.ts` (imported by Gateway wrapper, `/api/health`, and "How It Works" UI — never duplicated as hardcoded strings).

```ts
export const MODEL_CONFIG = {
  primary: 'google/gemini-4-neon',
  studentId: 'student-neon',
  passTag: 'pass-neon',
  reasoningByRole: {
    pricing: 'medium',
    competitor: 'low',
    negotiation: 'low',
    customer: 'low',
    summarizer: 'low',
  } as const,
} as const;
```

### Strict API-Key Authentication (Never OIDC)
Before implementing Slice 2, inspect `node_modules/ai/docs/` and `node_modules/ai/dist/index.d.ts` (and `@ai-sdk/gateway` if bundled) to confirm exact `createGateway`, `Output.object`, `usage`, and `reasoning` option signatures for `ai@7.x`.

In `src/lib/ai/gateway.ts`, resolve `process.env.AI_GATEWAY_API_KEY?.trim()` inside `getGateway()` at call time (throwing `MissingGatewayKeyError` if absent) and construct `createGateway({ apiKey })` with the resolved `string` so OIDC is **never** used.

### Environment & Required `providerOptions` on Every Model Call
Normalize environment scope consistently everywhere as `const envScope = process.env.VERCEL_ENV || 'development'` (guarding against empty strings). Every call sets:

```ts
providerOptions: {
  gateway: {
    zeroDataRetention: true,
    user: MODEL_CONFIG.studentId, // 'student-neon'
    tags: [
      'hbs-poc',
      MODEL_CONFIG.passTag,       // 'pass-neon'
      `run-${runId}`,
      `agent-${agentRole}`,
      `env-${envScope}`,
    ],
  },
}
```

### Retries, Schema Hygiene & Security
- Set `maxRetries: 0` on `generateText` inside Workflow steps so `402`/`401`/`403` fail immediately without hidden retries while transient `429`/`5xx` throw Workflow `RetryableError` cleanly.
- All Zod schemas use flat `z.object`, `z.array`, `z.enum`, `z.string`, `z.number`, `z.boolean`, `.nullable()` (no unions/records). On `NoObjectGeneratedError`/`NoOutputGeneratedError`, run 1 schema-repair retry with error feedback before failing.
- Keep static system instructions + catalog economics in `system` (prompt-cache prefix) and dynamic daily/turn state in `prompt`.
- Capture AI SDK 7 usage fields (`inputTokens`, `outputTokens`, `inputTokenDetails.cacheReadTokens`, `outputTokenDetails.reasoningTokens`) and `providerMetadata.gateway.generationId`.
- Pass every persisted error message through `sanitizeErrorMessage(err)` stripping any `Bearer`, `Authorization`, or key-like substrings and capping at 500 chars (Rule 5).
- **No artificial call caps** (Rule 2): record the real count across all days and turns.

---

## 3. Agent Inputs, Outputs & Schemas

### 3.1 Our Pricing Agent (`agent-pricing`) — 1 call/day
- **Inputs:** Menu catalog (COGS, salvage, bounds, 34-unit hot kitchen cap, 18-unit beverage cap, `$45` fixed fee), Day `d` public weather/traffic/plaza bulletin, Days `1..d-1` full P&L + spoilage + stockouts + rival prices/shares + prior summarizer insights, User's **Seller Pricing Instructions**.
- **Output:** `prices`, `stock`, `strategyNotes` (handed to today's Negotiator), `rationale` (in its own words).

### 3.2 Competitor Pricing Agents (`agent-competitor`) — 2 calls/day (`square_bowl`, `gilded_ladle`)
- **Inputs:** Own catalog & unit COGS, competitive persona, Day `d` public forecast/bulletin, Days `1..d-1` all 3 vendors' posted prices & estimated market shares (never Brattle's COGS or profit). On Day 4, `square_bowl` explicitly receives its "$2 Off Lunch" flyer promo directive so its pricing and tagline align with the public Plaza Bulletin.
- **Output:** `prices` (mapped to the 4 comparable item slots), `dailyPromoTagline`, `rationale`.

### 3.3 Customer Agent (`agent-customer`) — up to 5 turns per negotiation
- **Inputs:** Customer persona archetype, desired basket, private per-item valuations for all 4 SKUs, combo-aware `maxBudgetUsd`, patience, Day `d` weather, Brattle's posted prices (plus `SOLD OUT` flags only), both rivals' Day `d` posted prices & promos, conversation history, turn (`1..5`), User's **Buyer Instructions**.
- **Output:** `message`, `action` (`'INQUIRE' | 'COUNTER_OFFER' | 'ACCEPT_VENDOR_OFFER' | 'WALK_AWAY'`), `requestedOrder`, `proposedTotalUsd` (`number | null`), `internalReasoning`.

### 3.4 Our Negotiation Agent (`agent-negotiation`) — up to 5 turns per negotiation
- **Inputs:** Brattle's Day `d` posted prices, unit COGS & salvage, **exact live `remainingStock`**, slot `k of 10` & service window, remaining perishable units vs. `10 - k` remaining visits, both rivals' Day `d` posted prices & promos, Pricing Agent's `strategyNotes`, conversation history, turn (`1..5`), User's **Seller Negotiation Instructions**. (Blind to customer persona label and private budget.)
- **Output:** `message`, `action` (`'OFFER' | 'HOLD_PRICE' | 'ACCEPT_CUSTOMER_PROPOSAL' | 'WALK_AWAY'`), `proposedOrder`, `proposedTotalUsd` (`number | null`), `tacticTag` (`'HOLD_FIRM' | 'BUNDLE_UPSELL' | 'MODEST_CONCESSION' | 'VOLUME_TIER' | 'CLEARANCE' | 'SUBSTITUTE' | 'WALK_AWAY'`), `internalReasoning`.

### 3.5 Daily Summarizer Agent (`agent-summarizer`) — 1 call/day
- **Inputs:** Day `d` P&L, units sold/spoiled, stockouts, average discount, close rate, persona breakdown, rival prices & shares, Pricing Agent rationale, negotiation outcomes list, Day `d+1` public forecast.
- **Output:** `headline`, `executiveSummary`, `wins`, `leaksAndMistakes`, `tomorrowWatchlist`.

---

## 4. Harness Math, Validation & Strict Guardrails

### 4.1 Morning Setup (`executeDaySetup`)
- Run Pricing Agent + Square Bowl + Gilded Ladle via `Promise.allSettled`. Inspect **all** rejected results for `isBudgetReachedError` (HTTP 402) first so a 402 is never masked by another error.
- Clamp prices to `$0.01` within item `[minPrice, maxPrice]`. Clamp stock to integers `[0, maxDailyStock]`. If `bao_set + chili_noodles + scallion_pancake > 34`, scale down proportionally with largest-remainder integer rounding so sum `=== 34` and log a `harnessWarning`.

### 4.2 Negotiation State Machine & Guardrails (`executeNegotiation`)
1. **Resume-Safe Idempotency:** At step start, inspect `negotiations` row. If `outcome` is already terminal (`deal | walkaway | sold_out | halted`), return immediately. Otherwise load any persisted `negotiation_turns` (unique key `(negotiation_id, turn_number, speaker)`) and resume from the next missing turn so Workflow retries never duplicate turns, double-count calls/tokens, or double-decrement inventory.
2. **Pre-Entry Stockout Check:** Flag `stockoutAffected` if any item in `customer.desiredBasket` has `remainingStock[itemId] < desiredQty`. If total remaining stock across all 4 items is `0`, immediately settle as `sold_out`.
3. **Canonical `activeVendorOffer` & Price Cap (`<= 1.00 * listValue`):**
   - Reject empty orders (`sum(qty) === 0`).
   - Vendor offers are strictly capped at `0 < proposedTotalUsd <= listValue(order)` (never above chalkboard list price).
   - On `HOLD_PRICE`, if `proposedOrder` is empty default to customer's last `requestedOrder` clamped to live stock, and set `proposedTotalUsd = listValue(order)` deterministically so a subsequent `ACCEPT_VENDOR_OFFER` always has a valid executable offer.
   - On Turn 1, if a rushed customer outputs `ACCEPT_VENDOR_OFFER` intending to pay chalkboard list price, coerce cleanly to `COUNTER_OFFER` at `listValue(requestedOrder)` (clamped to budget).
4. **Stock Violation Repair & Pro-Rata Price Scaling:**
   - If vendor `OFFER` exceeds `remainingStock` or vendor outputs `ACCEPT_CUSTOMER_PROPOSAL` on a customer proposal exceeding `remainingStock`: run **1 repair retry** passing exact remaining stock counts. If still invalid, clamp each line `qty = min(qty, remainingStock[itemId])` (dropping 0s), scale `proposedTotalUsd = round2(min(clampedListValue, oldTotal * clampedListValue / originalListValue))`, record a `guardrailNote`, or settle as `WALK_AWAY` (`STOCKOUT`) if clamped order is empty.
5. **Combo-Aware Customer WTP Guardrail (`computeOfferWtp`):**
   - Every customer in the 60-customer schedule carries private per-item valuations across all 4 SKUs (including add-on and main-substitution values) AND a combo-aware `maxBudgetUsd` wallet ceiling (Bargain Hunters keep tight ceilings that legitimately reject expensive upsells).
   - `computeOfferWtp(customer, order)` values:
     - Each desired item up to `desiredQty` at its private item WTP.
     - Unrequested snacks/drinks (`scallion_pancake`, `yuzu_tea`) up to `+1` unit each at private add-on WTP (enabling combo upselling!).
     - Unrequested mains only as 1-for-1 substitutions for an out-of-stock desired main up to the original total main count (stuffing extra units yields `$0` marginal WTP).
   - `allowedTotal = Math.min(computeOfferWtp(customer, order), customer.maxBudgetUsd) + impulseTolerance` (`$0.50` for Regular/Exec, `$0` otherwise).
   - Enforced on **both** `ACCEPT_VENDOR_OFFER` (override to `WALK_AWAY` `PRICE_TOO_HIGH` if `vendorOffer.totalUsd > allowedTotal`) **and** customer `COUNTER_OFFER` (clamp `proposedTotalUsd` to `allowedTotal` with a logged `guardrailNote`) so `ACCEPT_CUSTOMER_PROPOSAL` can never bypass customer budgets.
6. **Turn 5 Closing Protocol:**
   - Customer Turn 5 (`C5`): only `ACCEPT_VENDOR_OFFER`, `COUNTER_OFFER`, or `WALK_AWAY`.
   - Vendor Turn 5 (`V5`, only if `C5` was `COUNTER_OFFER`): only `ACCEPT_CUSTOMER_PROPOSAL` or `WALK_AWAY`; any other action resolves as `WALK_AWAY` (`TURN_LIMIT_EXPIRED`).
7. **Atomic Stock & Telemetry Commit:**
   - Settle deal + recompute `run_days.remaining_inventory = vendor_menu.stock - sum(completed deals on day d)` inside Neon's `sql.transaction([...])` (never blind `stock -= qty`).
   - Compute run/day model call and token aggregates idempotently from keyed per-call records (`ON CONFLICT DO NOTHING`) / persisted turns so retries never double-count.

### 4.3 Exact End-of-Day Accounting & Market Share (`executeDaySummary`)
- `discountUsd = Math.max(0, listValue - finalTotal)`
- `avgDiscountPct = totalListValue > 0 ? (totalDiscountUsd / totalListValue) * 100 : 0` (6-day aggregate computed from 6-day sums, safe `0` when denominator is `0`)
- `spoilageCost = sum(unsoldQty * (unitCogs - salvageValue))`
- `totalFoodCost = soldCogs + spoilageCost`
- `grossProfit = revenue - totalFoodCost`
- `netProfit = grossProfit - 45.00` (supports negative daily profit cleanly)
- `sellThroughPct = totalStocked > 0 ? (totalUnitsSold / totalStocked) * 100 : 0`
- **Benchmark Meal Index:** `0.5 * price(bao_set) + 0.5 * price(chili_noodles) + price(yuzu_tea)`. Brattle Realized Net Index = `benchmarkMealIndex * (1 - dailyAvgDiscountPct / 100)`.
- **3-Vendor Plaza Market Share (always sums to `100.0%`):**
  - Direct negotiated deals (`brattle`) + deterministic walkaway defections (`rivalUtility(v) = basketWtp + personaAffinity[v] - rivalBasketPrice(v) >= 0`).
  - Background plaza walk-ins (`Math.round(30 * trafficMultiplier)` meals) allocated by multinomial logit `U(v) = alpha[v] - 0.25 * benchmarkMealIndex(v)` with `alpha = { square_bowl: 0.0, brattle: 0.77, gilded_ladle: 1.55 }`. Background walk-ins affect **only** `competitor_shares` (zero impact on Brattle P&L/inventory).

---

## 5. Durable Execution (Vercel Workflow 5) & Live Streaming

- **Strict Sandbox Split:**
  - `src/workflows/simulation.ts`: pure `"use workflow"` orchestration importing only step functions and plain types (no DB/AI/Node imports).
  - `src/workflows/steps.ts`: all `"use step"` functions (`setupDayStep`, `runNegotiationStep`, `summarizeDayStep`, `finalizeRunStep`, `markRunFailedIfActiveStep`).
  - `next.config.ts` wrapped with `withWorkflow(nextConfig)`.
- **Top-Level Failure Guard:** `simulationWorkflow` wraps the entire loop in `try { ... } catch (err)` calling `markRunFailedIfActiveStep(runId, sanitizeErrorMessage(err))` (no-op if already `budget_reached`), guaranteeing no run is ever stranded in `'running'`.
- **73 Steps / Full Run:** `6 × (1 setup + 10 sequential negotiations + 1 summary) + 1 finalize`. Supports `mode: 'single_negotiation' | 'single_day' | 'full'`.
- **Fallback Stepper (`POST /api/runs/[id]/advance`):** Idempotent single-step runner over the exact same engine functions.
- **SSE Stream (`GET /api/runs/[id]/stream?afterSeq=0`):**
  - `export const dynamic = 'force-dynamic'`, headers `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`.
  - Each `run_events` row embeds updated cumulative register KPIs + `remaining_inventory` in `payload` so the stream polls `run_events` cleanly without redundant full-state queries.
  - Listens to `request.signal` abort to exit immediately; closes immediately on terminal event (`run_completed`, `budget_reached`, `run_failed`); emits `: ping\n\n` every 10s; rotates cleanly at 50s (`event: reconnect`) with client auto-reconnect + polling fallback.

---

## 6. Storage, Run IDs & Test Isolation

### Tables (`src/lib/db/postgres.ts`, guarded by singleton `schemaPromise`)
`instruction_versions`, `run_sequences`, `simulation_runs`, `run_days`, `negotiations`, `negotiation_turns` (unique `(negotiation_id, turn_number, speaker)`), `model_call_logs` (idempotent `call_key` PK for exact call/token totals), `run_events`.

### Environment-Scoped Run IDs & Isolation
- `envScope = process.env.VERCEL_ENV || 'development'`.
- `production` full runs: `1`, `2`, `3`, ... (non-full smoke modes are blocked from consuming production integer IDs).
- `preview`: `preview-1`, `preview-2`, ...
- `development`: `dev-1`, `dev-2`, ...
- `GET /api/runs` defaults to `env = envScope` (optional `?env=all`) so production cleanly shows Runs `1`–`8` without mixing dev/preview runs.

### Repository Factory (`src/lib/db/index.ts`)
- On Vercel (`production` or `preview`): ALWAYS uses `PostgresSimulationRepository` (`DATABASE_URL` required; ignores any file override).
- Locally/CI: uses `FileSimulationRepository` (with in-process async write mutex + atomic temp-file rename) when `SIMULATION_STORAGE === 'file'` OR when `DATABASE_URL` is unset.
- Playwright E2E sets `SIMULATION_STUB_MODE=true`, `SIMULATION_STORAGE=file`, `SIMULATION_FILE_PATH=.data/e2e-store.json`, `workers: 1` so local E2E runs NEVER touch the Neon Postgres database even after `.env.local` is pulled.

---

## 7. API Route Map

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | `env`, `storage`, `hasGatewayKey` (boolean), `model` (from `MODEL_CONFIG.primary`), `stubMode` |
| `/api/instructions` | `GET`, `POST` | List immutable versions (auto-seeds `v1`); save new version (`v2`, ...) |
| `/api/runs` | `GET`, `POST` | List runs (scoped to `env` by default, `?env=all` optional); create run + start `simulationWorkflow` (`202`) |
| `/api/runs/[id]` | `GET` | Full run snapshot + KPIs + `startedAt`, `completedAt`, `durationMs`, token & per-role model call telemetry + all `run_days` + summary `negotiations` |
| `/api/runs/[id]/transcripts` | `GET` | Filtered negotiations + ordered `negotiation_turns` (`?day=&persona=&outcome=&q=&sort=`) |
| `/api/runs/[id]/stream` | `GET` | Live SSE feed (`?afterSeq=0`) |
| `/api/runs/[id]/advance` | `POST` | Idempotent single-step fallback runner |
| `/api/compare` | `GET` | Side-by-side comparison (`?runA=&runB=`) with signed KPI deltas and line-by-line instruction diff |

---

## 8. Build Order & Test Plan

1. **Slice 1 — Foundation & Domain Engine:** Next.js 16.5 + Tailwind v4 + `globals.css` design tokens + catalog, deterministic 60-customer schedule, clamping/WTP/stock guardrails, accounting/market-share math, line diff, and thorough Vitest unit tests (including C1/C2/M1/M2 edge cases).
2. **Slice 2 — AI Gateway, Workflow & Storage:** Verify AI SDK 7 docs in `node_modules/ai`, build `MODEL_CONFIG`, strict API-key Gateway wrapper, Zod schemas, 402 classifier, `sanitizeErrorMessage`, gated stub adapter, Postgres + mutex-guarded File repositories, resume-safe engine steps, strict `simulation.ts`/`steps.ts` Workflow 5 split, and all API routes + unit tests.
3. **Slice 3 — Showcase UI Shell & Live Run Theater:** Masthead, ThemeToggle, 5-tab workspace, Live Run Theater (6-day rail, menu/inventory bars, live turn-by-turn stage with Observer View blindfold indicator, cash register & receipt tape, SSE + poll fallback), Empty/Loading/Error/402 Budget Reached states.
4. **Slice 4 — Results Ledger & Charts, Transcripts Explorer, Workbench Diff & How It Works:** Consolidated 6-Day Financial Ledger Table, 6 single-axis custom inline SVG charts (Price vs Rivals, P&L, Inventory Efficiency, Daily Discount % & Close Rate, Daily Competitive Market Share vs Rivals, Persona Discount & Close Rate — all with Table toggle), Market Chronicle, Transcripts Explorer with Persona Card + ZOPA bar + Halted filter, Workbench + Run Comparison (including identical-version & `<2` runs empty states), and "How It Works" SVG diagram.
5. **Slice 5 — Playwright E2E, CI & Browser Verification:** Full Playwright E2E suite (stubbed run, live theater, results/tables, transcripts/ZOPA, instruction edit/v2/comparison diff, light/dark, 375px zero-overflow, HTTP 402 Budget Reached), GitHub Actions CI (`lint`, `typecheck`, `test`, `workflow validate`, `e2e`, `build`), real-browser screenshots in `notes/screens/`, and `web-design-guidelines` audit.
6. **Local Real-Key Verification Ladder:** Single negotiation → single day → full 6-day run (`dev-1`) from `next dev` browser UI, logged to `../../ledger/runs.csv`.
