# Business Plan: Brattle Bao & Broth (MarketLedger)

## 1. The Venture & Business Problem

**Brattle Bao & Broth** (Stall #04 on Brattle Plaza, Harvard Square, Cambridge, MA) is an independent artisanal Taiwanese bao and noodle lunch stall competing head-to-head with two established plaza rivals across a six-day operating week (Monday–Saturday).

Small food vendors face a classic, high-stakes operational economics problem every single morning:

1. **Daily Pricing Under Uncertainty:** Set menu prices before seeing what competitors post today, balancing margin capture against walkaways and cross-shopping.
2. **The Newsvendor Inventory Problem:** Fresh food is perishable. Over-prepping on a rainy slump wastes sunk unit COGS at end of day (`$0` salvage on hot kitchen items); under-prepping on a street-fair surge causes stockouts and lost high-margin revenue.
3. **1-on-1 Price Negotiation Without Margin Leakage:** At a bustling stall, customers push back on price, cite rival stalls, ask for combos, or arrive in large study groups. Discounting indiscriminately gives away margin to high-willingness-to-pay regulars and rushed executives; refusing every discount loses profitable incremental sales to bargain hunters and leaves unsold hot food spoiling at 2:30 PM.

Testing pricing and negotiation strategies on real Harvard Square diners is expensive and risks brand damage. This multi-agent simulation lets an operator test pricing and negotiation playbooks across 6 realistic market days (60 customer negotiations) before changing a single chalkboard price.

---

## 2. Menu Catalog, Unit Economics & Capacity Constraints

Operating horizon: **6 days (Monday–Saturday)**, **10 customer negotiations per day** across three service windows:
- **Early Lunch (Slots 1–3):** 11:30 AM – 12:00 PM
- **Peak Lunch Rush (Slots 4–7):** 12:00 PM – 1:15 PM
- **Late Lunch / Closing Clearance (Slots 8–10):** 1:15 PM – 2:30 PM

| `itemId` | Display Name | Category | Unit COGS | Salvage Value | Net Spoilage Loss | Baseline Price | Allowed Price Bounds | Max Daily Stock |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| `bao_set` | Braised Pork Belly Bao Set (2 pcs) | Hero Main | `$4.20` | `$0.00` | `$4.20` | `$11.50` | `$6.00 – $18.00` | `16` |
| `chili_noodles` | Sichuan Chili Dan Dan Noodles | Hearty Main | `$3.80` | `$0.00` | `$3.80` | `$12.50` | `$6.00 – $19.00` | `14` |
| `scallion_pancake` | Crispy Scallion Pancake | Side / Snack | `$1.40` | `$0.00` | `$1.40` | `$5.50` | `$2.50 – $10.00` | `14` |
| `yuzu_tea` | House Yuzu Ginger Iced Tea (Bottled) | Beverage / Bundle | `$0.90` | `$0.50` | `$0.40` | `$4.50` | `$2.00 – $8.00` | `18` |

### Hard Operational Constraints
- **Hot-Kitchen Prep Cap:** `stock(bao_set) + stock(chili_noodles) + stock(scallion_pancake) <= 34` units/day (steamer rack and flat-top capacity).
- **Beverage Cooler Cap:** `stock(yuzu_tea) <= 18` units/day.
- **Fixed Daily Stall Fee:** **`$45.00/day`** (`$270.00` per 6-day week) covering Cambridge plaza permit, helper wages, fuel, and ice.

---

## 3. Six-Day Market Schedule & Public Pre-Market Signals

Each morning before pricing, the harness publishes public weather, traffic forecast, and plaza notices to our Pricing Agent and both Competitor Pricing Agents. Exact customer order, baskets, and private budgets remain hidden.

| Day | Market Day Label | Public Pre-Market Signal | Traffic Multiplier | WTP Shift | Persona Mix (10 Visits) | Strategic Business Test |
| --- | --- | --- | ---: | ---: | --- | --- |
| **1** | Monday — Crisp Opening Rush | Sunny, 64°F. Normal Harvard Square weekday MBA & office lunch crowd (`1.0x`). | `1.00x` | `0%` | 2 Regular, 2 Exec, 2 Browser, 2 Bargain, 2 Group | Baseline price discovery, initial prep sizing, learning rival tiers. |
| **2** | Tuesday — Cold Rainy Slump | Heavy rain, 48°F. Foot traffic forecast **-30%** (`0.70x`). Warm mains favored; cold tea & snacks slump. | `0.70x` | `-3%` | 3 Regular, 2 Exec, 1 Browser, 3 Bargain, 1 Group | **Newsvendor spoilage trap:** cut prep sharply or absorb heavy waste. |
| **3** | Wednesday — Brattle Plaza Street Fair | Warm & breezy, 72°F. Makers Market draws **+35% foot traffic** (`1.35x`). Strong group, snack, and cold-drink demand. | `1.35x` | `+5%` | 2 Regular, 1 Exec, 3 Browser, 1 Bargain, 3 Group | **Capacity & surge capture:** scale near 34-unit hot cap without stockout losses. |
| **4** | Thursday — Rival Midweek Promo Push | Partly cloudy, 60°F. Normal traffic (`1.0x`). *Plaza Bulletin:* Square Bowl Express distributed "$2 Off Lunch" flyers. | `1.00x` | `-8%` | 2 Regular, 2 Exec, 2 Browser, 3 Bargain, 1 Group | **Competitive defense:** defend share via bundles instead of destructive list-price cuts. |
| **5** | Friday — TGIF Case-Wrap Splurge | Sunny, 68°F. Celebratory end-of-week lunch rush (**+20% traffic**). High WTP and add-on appetite. | `1.20x` | `+10%` | 2 Regular, 3 Exec, 1 Browser, 1 Bargain, 3 Group | **Margin & upsell maximization:** resist discounting; attach high-margin tea & pancakes. |
| **6** | Saturday — Weekend Market Finale | Bright & sunny, 70°F. Busy weekend plaza (**+25% traffic**): tourists, families, groups, locals. Final day of week. | `1.25x` | `+3%` | 2 Regular, 1 Exec, 3 Browser, 2 Bargain, 2 Group | **Capstone synthesis + closing clearance:** apply 5 days of competitive learning and clear hot stock in Slots 8–10. |

To make instruction iterations (`v1` through `v8`) scientifically comparable, the default scenario uses a **deterministic 60-customer schedule** (exact slot order, personas, desired baskets, private per-item valuations across all 4 SKUs, combo-aware `maxBudgetUsd`, and patience) where total daily hot-kitchen unit demand scales monotonically with each day's `Traffic Multiplier` (~18–20 hot units on Day 2 `0.70x`, ~26–28 on Day 1 `1.00x`, ~35–38 on Day 3 `1.35x`) so KPI deltas reflect strategy changes rather than random arrival variance.

### Accounting & Competitive Share Clarity
- **Brattle P&L Separation:** Brattle's reported Revenue, Units Sold, Sold COGS, Net Spoilage Cost, and Net Profit come **100% from the 10 negotiated customer deals per day** so every dollar is auditable in the transcripts.
- **Exact Daily Formulas:**
  - `discountUsd = Math.max(0, listValue - finalTotal)`
  - `avgDiscountPct = totalListValue > 0 ? (totalDiscountUsd / totalListValue) * 100 : 0` (6-day figure computed from 6-day totals, never an unweighted average of daily percentages)
  - `spoilageCost = sum(unsoldQty * (unitCogs - salvageValue))`
  - `totalFoodCost = soldCogs + spoilageCost`
  - `grossProfit = revenue - totalFoodCost`
  - `netProfit = grossProfit - 45.00` (can be negative on slump/overstocked days; formatted `-$28.40`)
- **3-Vendor Plaza Market Share:** Combines (a) direct negotiated deals and deterministic walkaway defections to `square_bowl` or `gilded_ladle` plus (b) `Math.round(30 * trafficMultiplier)` background plaza walk-ins evaluated via multinomial logit over each stall's Benchmark Meal Index (`0.5 * bao + 0.5 * noodles + tea`). Background walk-ins affect **only** estimated market share % (zero effect on Brattle's P&L or inventory).
- **Day 4 Promo Alignment:** On Day 4, `square_bowl`'s morning prompt receives an explicit directive matching the public Plaza Bulletin ("$2 Off Lunch" flyer promo) so its pricing and tagline align authentically with the market chronicle.

---

## 4. What a Good Result Looks Like

Success is evaluated across a balanced HBS operator scorecard over all 6 days:

1. **Primary Objective — 6-Day Net Profit ($):** `Total Revenue - Sold COGS - Net Spoilage Cost - $270 Fixed Stall Fees`.
   - Poor / naive strategy: `<$150` (or negative due to spoilage and deep flat discounting).
   - Solid baseline (`v1`): `~$250–$420`.
   - Disciplined, iterated playbook: `~$480–$700+`.
2. **Operational Health Metrics:**
   - **Revenue-Weighted Average Discount %:** Keep disciplined (`4%–12%`), concentrated on price-sensitive Bargain Hunters, Groups, and Late-Day clearance—not Loyal Regulars or Time-Crunched Execs.
   - **Sell-Through % & Spoilage Drag:** High sell-through (`>= 85%`) with minimal end-of-day hot-food waste (`<10%` of revenue).
   - **Negotiation Close Rate:** Healthy conversion (`75%–90%`) without accepting money-losing deals below marginal cost or suffering avoidable stockouts on peak days.
   - **Competitive Market Share:** Hold strong mid-tier plaza share (~`35%–45%`) against both lower-cost volume competition and premium craft competition.

---

## 5. The Agents & Information Asymmetry

### The Multi-Agent Cast

1. **Our Pricing Agent (`pricing_agent`)** — Morning General Manager (1 call/day). Sets menu prices, daily prep quantities, and a tactical strategy brief for the Negotiation Agent.
2. **Our Negotiation Agent (`negotiation_agent`)** — Counter Lead (up to 5 turns per customer). Holds live conversations, quotes offers/bundles/substitutions, protects margins, and manages late-day perishable stock.
3. **Five Customer Personas (`customer_agent`)** — Up to 5 turns per customer:
   - **Loyal Regular:** High WTP (`100%–112%` of baseline list), strong brand affinity (`+$1.50` over Square Bowl), polite, upsell-friendly.
   - **Sharp Bargain Hunter:** Low WTP (`72%–86%`), zero loyalty, anchors immediately on Square Bowl Express, threatens to walk.
   - **Casual Browser:** Moderate WTP (`85%–98%`), hesitant at first glance, converts well on modest `$1–$2` combo framing.
   - **Time-Crunched Exec / MBA:** High WTP (`110%–125%`), **low patience** (closes in 1–2 turns or walks by Turn 3), pays full list + fast grab-and-go beverage upsell.
   - **Group / Study-Group Orderer:** Large multi-item baskets (4–9 units, `$40–$80`), WTP `88%–102%`, expects structured 5–12% volume discount, sensitive to stockouts/substitutions.
4. **Two LLM-Driven Competitor Pricing Agents** (2 calls/day, simultaneous with our morning pricing):
   - **Square Bowl Express (`square_bowl`):** Volume/value rival with lower COGS (`$3.40` pork rice bowl, `$3.10` spicy noodle bowl, `$1.10` spring roll, `$0.70` green tea). Defends share aggressively and runs a Day 4 promo push.
   - **The Gilded Ladle (`gilded_ladle`):** Premium craft rival with higher COGS (`$5.50` Berkshire buns, `$5.20` craft ramen, `$2.10` artisanal flatbread, `$1.50` matcha yuzu tonic). Protects prestige margins and raises prices on peak days.
5. **Daily Market Analyst / Summarizer Agent (`summarizer_agent`)** — End-of-day HBS executive analyst (1 call/day). Synthesizes P&L, wins, margin leaks, competitor moves, and tomorrow's watchlist, feeding structured takeaways into Day `d+1`.

### Information Asymmetry Matrix (What Each Agent Knows & Doesn't Know)

| Information | Pricing Agent | Negotiation Agent | Customer Agent | Competitor Agents | Summarizer Agent |
| --- | :---: | :---: | :---: | :---: | :---: |
| Our unit COGS & salvage value | Yes | Yes | **No** | **No** | Yes |
| Our fixed daily fee (`$45`) | Yes | No | **No** | **No** | Yes |
| Day `d` public weather / traffic / plaza bulletin | Yes | Yes | Yes | Yes | Yes |
| Day `d` our menu prices | Sets them | Yes | Yes | Day `d+1` only | Yes |
| Day `d` competitor prices & promos | Days `1..d-1` | Yes (live board) | Yes (live board) | Own today; rivals `1..d-1` | Yes |
| Our live remaining inventory | Sets opening | Yes (live) | `SOLD OUT` only | **No** | EOD totals |
| Customer persona label, secret max budget, item WTPs, patience | **No** | **No** (must infer) | Yes (private) | **No** | Outcomes only |
| User Seller Pricing Instructions | Yes | No | No | No | Yes |
| User Seller Negotiation Instructions | No | Yes | No | No | Yes |
| User Buyer Instructions | No | No | Yes | No | No |
| Prior days' P&L, spoilage, stockouts, rival prices & shares | Yes | Today's tally | **No** | Prior prices & shares only | Yes |

---

## 6. Strategic Levers for 8-Run Prompt Iteration

The economics are engineered so real business strategy changes in the Seller and Buyer instructions move net profit meaningfully:

1. **Newsvendor Stock Discipline:** Scaling daily prep to weather/traffic multipliers avoids Tuesday spoilage traps and Wednesday/Saturday stockouts.
2. **Segment-Aware Margin Protection:** Recognizing rushed execs and loyal regulars from conversational cues stops unnecessary 10–15% giveaways.
3. **High-Margin Combo Bundling:** Pivoting discount demands into Bao/Noodle + Yuzu Tea (`80%` margin) or Scallion Pancake (`74.5%` margin) combos grows gross profit dollars over flat price cuts.
4. **Sunk-Cost Late-Day Clearance (Slots 8–10):** Liquidating perishable hot food above `$0` salvage in the closing window turns end-of-day waste into contribution margin without contaminating peak-hour pricing.
5. **Group Volume Tiers & Stock Substitution:** Capturing `$45–$75` study-group orders via structured 8–10% tiers and proactive item substitutions when a hero main runs low.
6. **Anti-Price-War Competitive Positioning:** Holding mid-tier price discipline during Square Bowl's Day 4 promo while deploying peak surge pricing on Days 3, 5, and 6.
