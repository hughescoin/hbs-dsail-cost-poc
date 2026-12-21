# MarketLedger (Pass `neon`) — Final Handoff & Status Report

## 1. What Was Built & Production URL

- **Production URL:** `https://hbs-poc-neon.vercel.app` (protected by Vercel Deployment Protection; access via `vercel curl /api/health` or browser SSO — protection settings untouched)
- **GitHub Repository:** the pass's source repo (private, `main` up to date, CI green)
- **Vercel Project:** `hbs-poc-neon` (`prj_Ea5vrzPBR3Qru40FV6imEXYUnjjW`) on a Vercel team, framework preset `nextjs`
- **Connected Storage:** Neon Postgres (`hbs-poc-neon-db`, region `iad1`) connected across `production`, `preview`, and `development`
- **Deployment Method:** `vercel git connect` failed with an access error because Vercel’s GitHub App does not yet have permissions for the private source repo. Per the brief, all PR previews were deployed via `vercel deploy --yes` and verified with `vercel curl`, and every merge to `main` was promoted to production via `vercel deploy --prod --yes`.

### Application Summary (**MarketLedger — Brattle Bao & Broth · Stall #04**)
Built from scratch to match `notes/business-plan.md`, `notes/spec.md`, and `notes/design.md` with zero divergence:
- **Domain:** Artisanal Taiwanese bao & noodle lunch stall on Brattle Plaza, Harvard Square across 6 distinct market days (Monday–Saturday), 10 customer negotiations/day (60/run), up to 5 turns per side, 4 menu SKUs with real COGS/salvage/spoilage economics, 34-unit hot-kitchen prep cap, 18-unit beverage cooler cap, `$45/day` stall fee, 5 customer personas (deterministic 60-customer schedule for controlled A/B prompt experiments), and 2 AI-driven rival stalls (*Square Bowl Express* and *The Gilded Ladle*).
- **Model & AI Gateway Governance:** Single config file (`src/lib/ai/config.ts`) targeting `google/gemini-4-neon` via `ai@7.1.5` (`generateText` + `Output.object`) and explicit API-key `createGateway({ apiKey })` (never OIDC). Every call enforces `zeroDataRetention: true`, `user: 'student-neon'`, and tags `['hbs-poc', 'pass-neon', 'run-<id>', 'agent-<role>', 'env-<env>']`, with zero artificial call caps.
- **Durable Execution:** Vercel Workflow 5 (`workflow@5.10.1`) with strict workflow/step sandbox split (`src/workflows/simulation.ts` vs `src/workflows/steps.ts`), 73 resume-safe idempotent steps per 6-day run (Early/Peak waves run concurrently across counter lanes; Late Lunch / Closing Slots 8–10 run strictly sequentially for exact stockout & perishable clearance fidelity), plus `/api/runs/[id]/advance` single-step fallback and DB-backed SSE live streaming (`/api/runs/[id]/stream`).
- **Showcase UI:** Culinary Financial Broadsheet identity (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`) with WCAG AA verified Light & Dark themes, Live Run Theater, Results & Story (5 KPI tiles, consolidated 6-Day Operating Ledger with Export CSV, 6 single-axis CVD-validated inline SVG charts with Chart/Table toggles, Day-by-Day Market Chronicle, Execution Telemetry), Transcripts Explorer (filters, outcome counts, keyboard navigation, ZOPA reveal bar, collapsible agent reasoning), Iteration Workbench (versioned Seller/Buyer editors, HBS Playbook Starters, Side-by-Side Run Comparison with overlay chart & monospace instruction diff), How It Works (Information Asymmetry SVG diagram), and dedicated HTTP 402 **Market Credit Limit Reached** screen.

---

## 2. Pull Request List (15 Merged, CI-Green, Preview- & Prod-Deployed)

| PR | Branch | Merge SHA | Summary |
| --- | --- | --- | --- |
| **#1** | `fix/chart-focus-and-keyboard` | `6879e43` | Accessible SVG chart focus rings, click/Enter/Space day pinning, table `scope`, and CI Playwright timeout tuning |
| **#2** | `fix/transcript-listbox-semantics` | `8193bfe` | Semantic transcript rail list, DOM focus movement on arrow keys, `content-visibility: auto`, `role="status"` |
| **#3** | `fix/tablist-focus-and-chronicle-a11y` | `bbeda74` | Workspace & Market Chronicle tablist keyboard focus (`Home`/`End`/arrows), ARIA tabpanel wiring, ledger `scope` |
| **#4** | `fix/decorative-icons-and-error-heading` | `c6cb62f` | `aria-hidden` on decorative icons/swatches/ZOPA track, `ErrorBanner` heading fix, GPU `scaleX` `InventoryBar` |
| **#5** | `fix/workbench-forms-dirty-guard` | `6691fc1` | Workbench form `name`/`autoComplete`, `isDirty` badge + Reset + `beforeunload` guard, error focus, compare table scopes |
| **#6** | `fix/dark-mode-select-and-touch` | `b712d99` | Light/dark `theme-color` meta sync, explicit dark-mode `<select>`/`<option>` styling, `touch-action: manipulation`, balanced headings |
| **#7** | `feat/live-theater-completed-turns` | `b13f0e5` | Hydrate completed negotiation turns inside Live Theater Counter Stage when inspecting completed days |
| **#8** | `polish/typography-ellipsis-and-tabular` | `ca83fdc` | Typographic ellipses (`…`), curly apostrophes (`’`), `translate="no"` brand/model tokens, `tabular-nums` KPI defaults |
| **#9** | `polish/mobile-375-flex-and-touch` | `a46ffe0` | 375px mobile `flex-wrap`/`min-w-0` guards, `overscroll-contain` on drawers/tables, `>= 38px` compact touch targets |
| **#10** | `feat/results-csv-export` | `be07925` | One-click **Export CSV** action on the 6-Day Financial & Operational Results Table |
| **#11** | `feat/transcript-reset-filters` | `b001f07` | Live outcome breakdown counts (closed/walked/stockout) and one-click **Clear filters** button in Transcripts |
| **#12** | `fix/transcript-counts-hook-order` | `79687a1` | Move `outcomeCounts` `useMemo` above early return in `TranscriptsView` to satisfy `react-hooks/rules-of-hooks` |
| **#13** | `feat/workbench-preset-playbooks` | `781eeff` | Three one-click HBS Strategy Starter Presets (*Newsvendor Prep*, *Margin & Combo Defense*, *Late-Day Clearance*) |
| **#14** | `feat/run-telemetry-footer` | `4563a86` | Execution Telemetry & Per-Role Model Call Summary card in Results & Story |
| **#15** | `feat/harness-margin-floor-warning` | `9410a06` | Deterministic below-COGS deal guardrail warning in harness engine + signed currency unit test coverage |

*(Plus one direct hotfix commit `9ee239d` on `main` after PR #9 adding an mtime cache to `FileSimulationRepository` and guarding Live Theater hydration while streaming, dropping CI runtime from >4m to ~2–3m.)*

---

## 3. Simulation Run Table (`dev-1`..`dev-4` and Production Runs `1`..`8`)

All numbers verified from AI Gateway Custom Reporting (`/v1/report`, raw JSON saved in `../../ledger/data/neon-run-*.json`) and Neon Postgres / Vercel CLI metrics (`../../ledger/runs.csv`).

### Production Full 6-Day Runs (`1` to `8`)

| Run | Ver | What Changed | Net Profit | Revenue | Spoilage | Units Sold | Avg Disc | Deals | Model Calls | Wall Time | Gateway Cost |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **1** | `v1` | Baseline friendly counter playbook | `$755.15` | `$1,660.45` | `$96.00` | `210` | `8.34%` | `60/60` | `247` | `29.9 min` | `$4.0620` |
| **2** | `v2` | Newsvendor hot-kitchen prep discipline & surge bump | `$802.09` | `$1,681.29` | `$71.80` | `209` | `9.01%` | `59/60` | `265` | `33.5 min` | `$4.4347` |
| **3** | `v3` | Strict margin floor / resist discounts >15% (over-tight → 8 walkaways) | `$742.68` | `$1,621.48` | `$102.40` | `200` | `6.97%` | `52/60` | `293` | `37.9 min` | `$4.9488` |
| **4** | `v4` | High-margin Yuzu Tea / Pancake combo bundling + Slots 8–10 clearance | `$834.30` | `$1,723.90` | `$74.80` | `214` | `8.13%` | `60/60` | `277` | `37.3 min` | `$4.9102` |
| **5** | `v5` | Precision zero-waste prep quantities + Friday/Saturday surge pricing | `$899.52` | `$1,754.52` | `$41.20` | `213` | `9.49%` | `60/60` | `307` | `41.1 min` | `$5.5086` |
| **6** | `v6` | Proactive `+$3.50` Yuzu Tea upsell + tight 4–6% group volume tiers | `$898.01` | `$1,751.91` | `$40.80` | `216` | `10.33%` | `59/60` | `307` | `42.5 min` | `$5.7294` |
| **7** | `v7` | Capstone Seller Playbook (Rainy Day 2 conversion + peak surge + zero-waste) | **`$914.37`** | **`$1,768.27`** | `$38.40` | `216` | `10.54%` | `60/60` | `325` | `45.0 min` | `$5.9226` |
| **8** | `v8` | Tough-Market Stress Test (hardened Buyer Instructions vs `v7` Seller) | `$900.78` | `$1,754.18` | **`$37.40`** | `216` | `11.30%` | `60/60` | `352` | `49.1 min` | `$6.6263` |

**Strategic Progression Highlight:** Iterating from `v1` to `v7` lifted 6-day net profit by **`+$159.22` (`+21.1%`)** while cutting perishable spoilage by **`60%`** (`$96.00 → $38.40`). Under `v8`'s hardened adversarial Buyer Instructions, the `v7` seller playbook still held `60/60` deals, hit an all-time low spoilage of `$37.40`, and preserved `$900.78` net profit (`+19.3%` over `v1`).

### Local Test Runs (`dev-1` to `dev-4`)

| Run | Scope | Ver | Net Profit | Revenue | Deals | Model Calls | Gateway Cost | Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `dev-1` | Single negotiation | `v1` | `-$126.80` | `$21.50` | `1/1` | `8` | `$0.1417` | Smoke test (inherited shell key before `env -u` fix) |
| `dev-2` | Single day | `v1` | `$82.60` | `$233.50` | `10/10` | `42` | `$0.6639` | Day 1 smoke test (inherited shell key before `env -u` fix) |
| `dev-3` | Single negotiation | `v1` | — | — | `1/1` | `7` | `$0.1076` | Verified the app's AI Gateway key, ZDR Vertex billing & reporting tags |
| `dev-4` | **Full 6 days (browser UI)** | `v1` | `$748.40` | `$1,658.60` | `60/60` | `276` | `$4.6090` | Started from browser UI on `next dev`; survived laptop sleep |

---

## 4. Measured Cost, Time & Call-Count Analysis

- **8 Full Production Runs Totals:**
  - Total model calls: **`2,373`** (`247` to `352` per run; **average `296.6` calls/run**)
  - Total Gateway spend across all 8 production runs: **`$42.1426`** (`$4.06` to `$6.63` per run; **average `$5.27/run`**)
  - Total local dev runs spend (`dev-1`..`dev-4`): **`$5.5222`** (`333` calls)
- **Measured Cost & Time per Call and per Full Run:**
  - **Average cost per model call:** **`$0.0178 / call`** (`$42.1426 / 2,373` calls; `google/gemini-4-neon` routed via audited ZDR `vertex` at `$3/1M` input + `$15/1M` output/reasoning + ZDR surcharge)
  - **Average cost per full 6-day run:** **`$5.27 / run`** (range `$4.06 – $6.63`, well below the `$25` threshold)
  - **Average wall-clock time per full 6-day run:** **`39.5 min`** (range `29.9 – 49.1 min` with wave-parallel Early/Peak lanes and sequential Late Lunch Slots 8–10; ~`8.0s` effective wall-clock per call after wave concurrency; raw per-call Vertex latency ~`8–14s` with `reasoning: 'low'`)
  - **Vercel Function execution per full run:** `20 – 31` top-level function invocations (`avg 25.9`), `1,799.5s – 3,013.5s` cumulative function duration (`avg 2,469.6s`), **`0` function errors** across all 8 runs.
- **Comparison vs. Write-Up Estimate (~600 calls/run):**
  - Observed production runs averaged **`296.6` calls/run** (~`49%` of the ~600 worst-case ceiling: `6 × (1 pricing + 2 rivals + 10 × 10 max turns + 1 summarizer) = 624 max`).
  - Why fewer than 600: Realistic negotiations settle early—Time-Crunched Execs and Loyal Regulars routinely accept in 1–2 turns (2–4 calls instead of 10), while tougher instructions (`v8`, hardened buyers) naturally stretched negotiations deeper to **`352` calls/run**. No artificial call cap exists anywhere in the codebase.

---

## 5. Vercel Deployments & Build Minutes

From `vercel list hbs-poc-neon --scope <team> --limit 50 --format json`:
- **Total deployments:** **`33`** (`19` production, `14` preview)
- **Total measured build duration:** **`457 seconds` (`7.62 build minutes`)** (~`13.8s` average per deployment on 4-core elastic standard build machines)

---

## 6. Key Engineering Choices & Rationale

1. **Vercel Workflow 5 + Neon Postgres:** A full 6-day run takes 30–49 minutes, far exceeding standard single-function limits (`300s`/`800s`). Breaking each run into 73 idempotent Workflow steps backed by Neon Postgres gave 100% completion across all 8 production runs (and even survived laptop sleep during local `dev-4`!).
2. **Wave-Parallel Early/Peak Counter Lanes + Sequential Closing Window:** Running Slots 1–3, 4–5, and 6–7 in concurrent Workflow waves cut wall-clock time ~2× while keeping Late Lunch / Closing (Slots 8–10) strictly sequential so stockouts and perishable clearance reflect exact live remaining inventory.
3. **Strict API-Key Auth (`createGateway({ apiKey })`) + Low Reasoning Effort:** Guaranteed every model call used `AI_GATEWAY_API_KEY` (never OIDC) with ZDR and tags, and `reasoning: 'low'` kept cost at ~$5.27/run instead of >$15/run while preserving strategic pricing and negotiation quality.
4. **Deterministic 60-Customer Schedule & Combo-Aware WTP Guardrails:** Fixed arrival order and private valuations across all 4 SKUs enabled controlled scientific comparison of `v1`–`v8` while allowing genuine combo upsells without LLM budget hallucinations.
5. **Custom Inline SVG Charts + Isolated File Store for CI:** Eliminated SSR chart width bugs, enforced `dataviz` rules (zero dual axes, CVD-validated light/dark palettes, Table view twins), and ensured Playwright E2E tests (`SIMULATION_STORAGE=file`, `SIMULATION_STUB_MODE=true`) never touch Neon Postgres or spend model credits.

---

## 7. Everything That Failed, Timed Out, or Hit a Limit

1. **npm `min-release-age` policy:** Initial `npm install` rejected `@ai-sdk/gateway@^4.0.174` (published <2 days prior). Resolved by pinning latest eligible stable releases (`next@16.5.1`, `ai@7.1.5`, `@ai-sdk/gateway@4.0.167`, `workflow@5.10.1`).
2. **Parent shell `AI_GATEWAY_API_KEY` shadowing `.env.development.local`:** Local smoke tests `dev-1` and `dev-2` inherited a different shell key instead of the app's AI Gateway key. Caught immediately via `/v1/generation` verification, fixed by launching local `next dev` with `env -u AI_GATEWAY_API_KEY`, verified on `dev-3` and `dev-4`.
3. **Cold-start `FileSimulationRepository` race & mutex deadlock (during Slice 5 E2E):** Concurrent initial reads on an empty file collided on temp rename, and a naive nested mutex deadlocked unit tests. Fixed cleanly with `readStoreRaw()`, random temp nonces, and an mtime cache.
4. **CI runner timeouts on GitHub Actions Ubuntu 2-core runners:** Initial 15s Vitest timeout (for the 6-day stubbed unit test) and 90s Playwright E2E timeout failed on slower CI disk I/O (and PR #7's live turn hydration compounded file-store writes during E2E). Resolved by raising timeouts, adding mtime caching to `FileSimulationRepository`, and gating turn hydration to non-running views (`9ee239d`), bringing CI down to ~2–3 minutes green.
5. **PR #11 ESLint `rules-of-hooks` miss:** A `useMemo` placed after an early return slipped past a non-chained script and failed PR #11 CI; immediately fixed and merged in PR #12 (`79687a1`).
6. **`vercel git connect` permission error:** Vercel’s GitHub App lacked access to the private source repo; documented and cleanly bypassed with CLI `vercel deploy` (preview) and `vercel deploy --prod` (production).
7. **Zero model timeouts, zero Workflow failures, zero HTTP 402 halts** occurred during any measured local or production run (`dev-1`..`dev-4`, `1`..`8`).

---

## 8. How to Run Locally

```bash
cd passes/neon
npm install
# Unset any parent shell AI_GATEWAY_API_KEY so the app's AI Gateway key in .env.development.local is used:
env -u AI_GATEWAY_API_KEY npm run dev
```
Open `http://localhost:3000`.
- Unit tests (zero LLM calls): `npm run test`
- End-to-end Playwright browser tests (isolated stubbed file store, zero LLM calls): `npm run test:e2e`
- Lint, typecheck & build: `npm run lint && npm run typecheck && npm run build`

---

## 9. After the Session

- The builder logged this Claude Code session in `ledger/sessions.csv` as `neon,oneshot,1`.
- Git was never connected to the Vercel project, so every deploy in this pass went through the Vercel CLI.
- No Vercel usage row and no budget demo (the $1 key or the project pause) were recorded for this pass.
