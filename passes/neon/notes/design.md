# Design Specification: MarketLedger (Brattle Bao & Broth)

## 1. Visual Concept & Brand Identity

- **App Name:** **MarketLedger** — *Brattle Bao & Broth · Stall #04*
- **Aesthetic Direction:** **Culinary Financial Broadsheet** — *The Financial Times* meets a Harvard Square artisanal food stall ledger and brass cash register.
  - **Light Theme ("Morning Market Parchment"):** Warm unbleached parchment background (`#FAF7F2`), crisp white ledger cards (`#FFFFFF`), roasted espresso ink (`#1B1714`), double-rule editorial dividers, terracotta awning accent (`#B43714`), verdigris profit green (`#14683E`), and antique ochre (`#8F5105`).
  - **Dark Theme ("After-Hours Espresso & Brass"):** Deep roasted espresso canvas (`#12100E`), warm charcoal surfaces (`#1B1815`), cream parchment ink (`#F5EFE6`), luminous terracotta (`#F27B57`), sage-verdigris profit (`#5CD693`), and warm brass (`#F0B84D`).
- **Signature Visual Elements:**
  - Custom striped terracotta-and-parchment **Stall Awning** SVG mark in the masthead.
  - Classic **Broadsheet Double Rules** (`2px solid var(--color-ink)` + `1px solid var(--color-border)` 3px below) separating the masthead and major sections.
  - Tactile **Deal Outcome Stamps** (`CLOSED DEAL`, `WALKED AWAY`, `STOCKOUT`) with monospace uppercase framing + semantic icons (never color-alone).
  - **ZOPA Bar (Zone of Possible Agreement)** inside completed transcripts visualizing Vendor Unit Cost → Deal Price → List Price → Secret Customer Max WTP.

---

## 2. Typography (`next/font/google`)

Loaded via `next/font/google` in `src/app/layout.tsx` and bound as CSS custom properties on `<html>`:

| Role | Font Family | Weights | CSS Variable | Usage |
| --- | --- | --- | --- | --- |
| Editorial Display | `Fraunces` | `500, 600, 700` | `--font-display` | Masthead brand, view titles, day chronicle headers |
| UI & Dialogue Body | `Plus_Jakarta_Sans` | `400, 500, 600, 700` | `--font-sans` | Navigation, conversation bubbles, hero figures, forms, descriptions |
| Financial Columns & Stamps | `JetBrains_Mono` | `400, 500, 600` | `--font-mono` | Ledger tables, diffs, deal stamps, prices, timestamps, micro-kickers |

### Numeric Hygiene (per Data Visualization Guidelines)
- **Standalone Hero / KPI figures:** proportional numerals in `--font-sans` semibold so large values like `$412.50` stay tightly kerned.
- **Aligned columns, tables, axis ticks, live ticking counters:** `font-variant-numeric: tabular-nums` so numbers align vertically and never jitter during live simulation updates.

---

## 3. Design System Tokens & Verified Accessibility

### Surface, Ink & Semantic Tokens (WCAG AA >= 5.7:1 text, >= 3.4:1 UI borders)

| Token | Light Mode | Dark Mode | Purpose |
| --- | --- | --- | --- |
| `--color-bg` | `#FAF7F2` | `#12100E` | Page plane |
| `--color-surface` | `#FFFFFF` | `#1B1815` | Broadsheet cards & chart surfaces |
| `--color-surface-alt` | `#F2ECE1` | `#25211C` | Customer bubbles, recessed panels |
| `--color-surface-inset` | `#EAE2D4` | `#2E2923` | Inputs, tracks, table hover |
| `--color-ink` | `#1B1714` | `#F5EFE6` | Primary text (16.6:1 contrast) |
| `--color-ink-muted` | `#574E46` | `#C2B8AA` | Secondary text (7.6:1 / 9.7:1) |
| `--color-ink-subtle` | `#61574E` | `#9E9284` | Axis labels, captions (>= 5.1:1 on inset, >= 6.8:1 on surface) |
| `--color-border` | `#DDD3C5` | `#363029` | Hairline rules & gridlines |
| `--color-border-strong` | `#8C7F6F` | `#73685B` | Interactive control borders (>= 3.49:1) |
| `--color-accent` | `#B43714` | `#F27B57` | Brand accent, focus rings, CTAs |
| `--color-accent-hover` | `#912B0E` | `#F79678` | Accent hover state |
| `--color-accent-bg` | `#FBECE6` | `#361C14` | Vendor bubble tint, active pills |
| `--color-accent-ink` | `#FFFFFF` | `#12100E` | Text on `--color-accent` (>= 6.0:1) |
| `--color-profit` / `-bg` | `#14683E` / `#E6F4EC` | `#5CD693` / `#132E20` | Closed deals, positive delta, healthy stock |
| `--color-loss` / `-bg` | `#B42318` / `#FCEBE9` | `#F87171` / `#331717` | Walkaways, spoilage, negative delta, stockout |
| `--color-warn` / `-bg` | `#8F5105` / `#FDF3DF` | `#F0B84D` / `#30230D` | Low stock, 402 budget banner, warnings |

### CVD-Validated Categorical Chart Palette
Validated via `dataviz/scripts/validate_palette.js` against both `#FFFFFF` (light chart surface) and `#1B1815` (dark chart surface) — **ALL CHECKS PASS (0 fails, 0 warnings)**:

| Slot | Entity / Series | Light Hex | Dark Hex | Line Pattern |
| --- | --- | --- | --- | --- |
| 1 | Brattle Bao & Broth (Primary) | `#C2441B` | `#E46A45` | Solid 2px |
| 2 | Square Bowl Express (Value Rival) | `#1D6FA5` | `#4195DC` | Dashed `6 4` |
| 3 | Revenue / Benchmark / Neutral Accent | `#C27E00` | `#C98B14` | Short dash `3 3` |
| 4 | Net Profit / Margin / Sold Units | `#0D7D57` | `#1CA876` | Solid 2px |
| 5 | The Gilded Ladle (Craft Rival) | `#7E46BA` | `#9F78E6` | Dotted `2 4` |

Validation results:
- Light (`#ffffff`): OKLCH L inside `0.43–0.78`, C >= `0.10`, worst adjacent CVD ΔE `9.7` (protan, >= 8 target), worst normal-vision ΔE `21.8` (>= 15), all contrast >= `3:1`.
- Dark (`#1b1815`): OKLCH L inside `0.48–0.70`, C >= `0.10`, worst adjacent CVD ΔE `8.9` (protan, >= 8 target), worst normal-vision ΔE `19.0` (>= 15), all contrast >= `3:1`.

### Chart Rules (Non-Negotiable)
- **Zero dual-axis charts.** Every chart uses one y-axis scale; different units (e.g., USD vs. units vs. %) live in separate clean charts.
- **Thin marks:** bars capped at `<= 24px` width with `4px` rounded data-end and square baseline; `2px` solid surface gap between adjacent bars; `2px` stroke lines with `r=4` markers ringed in surface color.
- **Text wears ink tokens, never series colors.** Colored dots/swatches sit beside labels.
- **Every chart ships with:** rich hover/keyboard tooltip + a **"Table view"** toggle showing the exact tabular numbers for WCAG accessibility and case inspection.

### Theme Switching Without Flash
- CSS supports both `@media (prefers-color-scheme: dark)` guarded by `:root:not([data-theme="light"])` and explicit `:root[data-theme="dark"]` / `:root[data-theme="light"]`.
- Inline `<head>` script reads `localStorage.getItem('ml-theme')` in `try/catch` before first paint so there is zero FOUC.

---

## 4. Shared Design System Components (`src/components/ui/`)

1. `BroadsheetCard` — Editorial surface container with optional uppercase micro-kicker header, hairline divider, and slot actions.
2. `LedgerRule` — Double horizontal rule (`2px` + `1px`).
3. `KpiTile` — Sentence-case label, prominent proportional value, optional signed delta pill (with arrow icon), and optional compact sparkline.
4. `DealStamp` — Bordered uppercase status badge with icon (`CLOSED DEAL`, `WALKED AWAY`, `STOCKOUT`, `BUDGET REACHED`).
5. `InventoryBar` — Remaining/stocked progress bar shifting cleanly from healthy (`profit`) → low (`warn`) → sold out (`loss` + label).
6. `PersonaChip` — Geometric monochrome persona emblem + persona label.
7. `ZopaBar` — Visual horizontal financial range bar plotting Unit Cost, Deal Price, List Price, and Customer Max WTP.
8. `ChartCard` — Reusable chart frame with title, subtitle, legend (when >= 2 series), and built-in **Chart / Table** view toggle.
9. `ThemeToggle` — Accessible Light / Dark toggle button with `aria-pressed` and keyboard support.

---

## 5. Workspace Layout & Five Core Views

Single responsive workspace shell (`max-w-[1320px]`, `24px` desktop gutter, `16px` mobile gutter, zero horizontal page overflow). Active run, view tab, and comparison run sync to URL search params (`?run=<id>&tab=<tab>&compare=<id>`).

### Persistent Masthead & Tab Navigation
- **Masthead:** Awning SVG mark + **MarketLedger** (`Brattle Bao & Broth · Stall #04`), Run selector dropdown (`Run #1 · v1 · $...`), primary `Run Simulation` CTA (which morphs into a live terracotta status indicator `LIVE · Day 3 · 6/10` while running), and Light/Dark `ThemeToggle`.
- **Tab Bar (`role="tablist"` with keyboard arrow support):**
  1. **Live Theater** (`theater`)
  2. **Results & Story** (`results`)
  3. **Transcripts** (`transcripts`)
  4. **Workbench** (`workbench`)
  5. **How It Works** (`about`)

### View 1: Live Run Theater (`theater`)
- **Top Market Ticker Strip:** Interactive 6-day timeline rail (`D1`–`D6`, click completed days to inspect while a later day runs), daily weather/foot-traffic badge, phase stepper (`1. Pricing → 2. Rivals → 3. Negotiations (k/10) → 4. EOD Settlement`), and live model-call counter.
- **3-Column Desktop Stage (`3 / 5 / 4`; mobile stacks Ticker → Active Counter → Live Register → Menu/Rivals):**
  - **Left (Menu Board & Rivals):** 4 menu items with live Posted Price, day-over-day price delta, Unit COGS, Gross Margin %, and animated `InventoryBar`. Rival Price Board (Square Bowl Express & The Gilded Ladle) pinned beneath.
  - **Center (Live Counter Stage):** Active negotiation header (`Negotiation k of 10`, Customer `PersonaChip` paired with an explicit `Observer View · Hidden from Seller` blindfold badge so information asymmetry is unmistakable, `Turn t / 5`), live `aria-live="polite"` turn-by-turn message bubbles (Customer left, Vendor right) with offer/action badges, subtle contextual status text between calls (never a generic spinner), and a Deal Stamp drop on close.
  - **Right (Cash Register & Receipt Tape):** 2×2 tabular-nums KPIs (Cumulative Net Profit, Revenue, Units Sold, Avg Discount %) + reverse-chronological clickable receipt tape of today's completed negotiations.

### View 2: Results & Story (`results`)
- **5-Tile Executive KPI Strip:** 6-Day Net Profit (signed `$` formatting, e.g. `-$28.40` cleanly handled), Total Revenue, Units Sold (with spoilage sub-note), Revenue-Weighted Avg Discount %, and Close Rate % + quick button `Compare vs v1`.
- **Consolidated 6-Day Financial Ledger Table:** Prominent broadsheet results table showing Days 1–6 plus a bold **6-Day Total** footer row (`Day | Market Condition | Prepped | Sold | Spoiled | Revenue | Food Cost (Sold + Spoilage) | Avg Discount % | Close Rate | Net Profit`), with tabular numerals and localized horizontal scroll on 375px phones.
- **2×3 Single-Axis Custom Inline SVG Chart Grid** (each using the CVD-validated palette, zero dual axes, rich hover/keyboard tooltips, and built-in Chart / Table toggle):
  1. **Daily Benchmark Meal Price vs. Competitors:** Brattle Posted (`0.5·Bao + 0.5·Noodles + Tea`) vs. Brattle Realized Net vs. Square Bowl Express vs. The Gilded Ladle across Days 1–6.
  2. **Daily Financial P&L Breakdown:** Revenue, Food Cost (`Sold COGS + Spoilage`), and Net Profit (supporting negative values below `$0` baseline) on a single USD y-axis.
  3. **Daily Inventory Efficiency (Units):** Units Sold vs. Unsold/Spoiled per day on a single Units y-axis, plus stockout customer annotations.
  4. **Daily Discount % & Close Rate (Days 1–6):** Daily revenue-weighted Average Discount % and Negotiation Close Rate % across Days 1–6 on a single `0–100%` y-axis.
  5. **Daily Competitive Market Share vs. Rivals (Days 1–6):** Brattle Bao & Broth vs. Square Bowl Express vs. The Gilded Ladle estimated plaza market share % across Days 1–6 (`0–100%` single axis).
  6. **Discount & Close Rate by Customer Persona:** Horizontal metric comparison per customer persona exposing margin leakage to high-WTP segments.
- **The Market Chronicle (Day-by-Day Story):** Expandable/tabbed Day 1–6 editorial cards displaying the Pricing Agent's strategy brief in its own words, structured price/stock change table, both Rivals' posted promos and rationales, and the Daily Summarizer Agent's executive brief (headline, wins, margin leaks, tomorrow's watchlist).

### View 3: Transcripts Explorer (`transcripts`)
- **Sticky Filter Bar:** Day pills (`All`, `D1`–`D6`), Persona dropdown, Outcome filter (`All`, `Closed Deal`, `Walked Away`, `Stockout`, `Halted`), keyword search, sort (`Chronological`, `Highest Profit`, `Deepest Discount`), and match counter.
- **Master-Detail Split (4 / 8 cols desktop; stack/drawer mobile):**
  - Left rail: keyboard-navigable index of matching negotiations (`D3 · #07`, persona, item summary, `DealStamp`, deal price, profit delta).
  - Right detail pane: Customer Persona card + toggleable **"Reveal Secret WTP & ZOPA"** (`ZopaBar`), full turn-by-turn conversation with internal agent reasoning collapsible notes, offer badges, and harness guardrail badges if any clamping/override occurred.

### View 4: Iteration Workbench & Side-by-Side Comparison (`workbench`)
- **Instruction Editor & Version History:**
  - Horizontal version strip (`v1`, `v2`, ..., `vN`) showing version badge, change note, and best run net profit.
  - Structured editors for **Seller Pricing Instructions**, **Seller Negotiation Instructions**, and **Buyer / Customer Instructions**.
  - Change-note input + `Save New Version` and `Save & Run Simulation` buttons (clicking `Save & Run Simulation` saves the new version, launches the run, and navigates directly to `Live Theater` `?run=<id>&tab=theater`).
- **Side-by-Side Run Comparison:**
  - Select any Run A vs. Run B (with a helpful empty state when `< 2` runs exist explaining how to edit instructions and launch Run 2).
  - KPI Delta Scoreboard (primary signed `$` / `pp` deltas so negative-to-positive profit flips always read cleanly across Net Profit, Revenue, Units Sold, Spoilage, Avg Discount %, Close Rate, Model Calls, Duration).
  - Day 1–6 Net Profit overlay chart comparing Run A vs. Run B (with Table view).
  - Line-by-line monospace **Instruction Diff** highlighting `-` removed and `+` added lines across Seller Pricing, Seller Negotiation, and Buyer instructions (plus a clear "Identical instructions — both runs used `vN`" badge when comparing two runs on the same version).

### View 5: "How It Works" Showcase Explainer (`about`)
- Concise executive summary of the HBS food vendor pricing & negotiation problem.
- **Responsive Inline SVG Information Asymmetry Diagram** (themed via CSS variables for Light & Dark mode) showing Seller Vault, Shared Market Floor, and Customer/Rival Vaults.
- **5-Stage Simulation Harness Loop** explaining why deterministic server rules, structured outputs, and durable execution govern agent quality.
- **Technical & Governance Ledger** importing `MODEL_CONFIG.primary` dynamically (never hardcoded), detailing Vercel AI Gateway with `zeroDataRetention: true`, unthrottled model calls, Neon Postgres persistence, and HTTP 402 credit-limit enforcement.

---

## 6. Motion Language, Craft, States & Responsive Behavior

- **Motion Language (Editorial Restraint):**
  - Tab/view switches use crisp 160ms ease-out transitions (`<ViewTransition>` / subtle opacity + 4px settle).
  - Live negotiation messages enter with a 180ms upward settle; Deal Stamps press in smoothly (`scale(1.06) → scale(1)` over 180ms); Live Register KPIs highlight briefly in `--color-profit-bg` on deal settlement.
  - All animations respect `@media (prefers-reduced-motion: reduce)` and snap cleanly with zero movement.
- **375px Phone Support:** Zero horizontal overflow; 16px side gutters; 44×44px touch targets; scrollable tab strip; localized horizontal scroll on wide data tables.
- **Accessibility:** Skip-to-main link, semantic landmarks (`header`, `nav`, `main`), arrow-key tablist, `aria-live="polite"` live feed, `aria-live="assertive"` errors/402 banner, 2px high-contrast `:focus-visible` outlines.
- **Bespoke States:**
  - **Loading:** Broadsheet card skeletons matching layout geometry.
  - **Empty (No Runs):** Editorial "Open Your Market Stall" onboarding panel previewing `v1` instructions with a prominent `Run First Simulation` CTA.
  - **Error / Partial Failure:** Non-destructive error banner naming the exact Day/Negotiation where failure occurred while keeping all saved days/transcripts inspectable.
  - **Budget Reached (`HTTP 402`):** Dedicated broadsheet screen **"Market Credit Limit Reached · HTTP 402"** with lock emblem, exact halt point (Day, Negotiation, Model Calls completed), preserved partial-run inspection button (handles both Day 1 halt with 0 completed days and mid-run halt cleanly, as well as immediate 402 responses from `/api/runs` or `/advance`), and clear instruction to raise the AI Gateway key budget.
