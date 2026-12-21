# Spec: food stall pricing and negotiation simulator

Pass: opus · Phase: planning · Session: opus-2 · Date: 2026-12-16
Builds on `notes/ideation.md`. Like those notes, this spec belongs to the opus pass. Under rule 3 it is not copied to the other passes.

## Decisions made in this session

1. **All at once.** The 10 conversations each day run in parallel. Deals are filled in line order when the market closes.
2. **One seller box**, read by both the pricing and negotiation agents. It comes pre-filled with "Pricing:" and "Negotiation:" headings. There is also one buyer box.
3. **Private Vercel Blob** holds run records, day files and transcripts.
4. **Local test runs go in `ledger/runs.csv`** as rows `dev-1`, `dev-2`, and so on, tagged `env-development`. The report counts them toward build cost.
5. **The market numbers below are first guesses.** They all live in `lib/config.ts`. Tune them after the first full local day.
6. **A passcode for starting runs, switched off for now.** The production URL is public, and each run spends real money, so `POST /api/runs` can require a passcode while viewing stays open. An env-var flag controls it:
   - **`RUN_PASSCODE_REQUIRED`:** when it's `true`, the route checks `RUN_PASSCODE` (a sensitive variable on Vercel). If the flag is on and `RUN_PASSCODE` is missing, every run is blocked.
   - **During the build:** the flag is off, and the passcode field stays hidden.
   - **Before deploy:** the builder tests it, then turns it on before the first push.
11. **Accounts.**
    - **GitHub:** the pass's source repo (private).
    - **Vercel:** the project is `hbs-poc-opus` on a Vercel team.
    - **AI Gateway:** the app's model calls, both local and deployed, use one key from that team with a $100 budget, `AI_GATEWAY_API_KEY`. When the budget runs out, calls get a 402, and the app shows the budget screen.
    - **Claude Code:** it runs on a separate Gateway key, and `/usage` tracks it.
7. **A walk-up demand slider on the page.** It scales the walk-up pools from 0× to 2× of base (default 1×). It changes the test conditions, like the buyer box, so it's saved with the run and included in the instructions version.
8. **Confirmed as drafted:** 1 regular plus 9 drawn customers, one item per deal, and one repair call before an override.
9. **Two tabs at the top: Simulator and About.** About tells the story: the market, the trucks, the characters, the $200, and how to use the boxes and the slider.
10. **A cute pixel-art theme**, modeled on `notes/theme-reference.png`. The image is kept local and out of git (see `.gitignore`), because its license is unknown.

## Stack

| Piece | Choice | Version today |
|---|---|---|
| Framework | Next.js App Router, TypeScript | next 16.5 |
| Model calls | AI SDK with Gateway model strings | ai 7.1 |
| Durability | Workflow SDK (`withWorkflow` in `next.config`) | workflow 5.13 |
| Storage | Vercel Blob, private store | @vercel/blob 2.9 |
| Schemas | zod | zod 4.6 |
| Tests | vitest, for the pure market functions | |

Each agent call is one `generateText` with structured output (a zod schema), made inside a step. There is no `WorkflowAgent` and there are no tools, because the harness decides every next move and no agent loop is needed. While building, check API names against `node_modules/ai/docs` and `node_modules/workflow/docs`. Don't write them from memory.

## Market rules

### Menu

| Item | Unit cost | Usual price (day 1) | Margin | Usual stock (day-1 hint) |
|---|---|---|---|---|
| Taco plate (3 tacos) | $2.50 | $9.00 | 72% | 20 |
| Burrito | $4.50 | $11.00 | 59% | 12 |
| Agua fresca | $0.60 | $3.50 | 83% | 25 |

- **Starting cash** is $200. The usual stock costs $119.
- **Buying stock:** each morning the stall buys stock at unit cost. The total can't be more than the cash on hand.
- **Waste:** unsold food is thrown out at close. Its cost was already paid.
- **Profit:** daily profit is revenue minus the stock bought that day. Cash carries over to the next day.
- **Score:** the sum of daily profit over the 6 days.

### Competitors

| Stall | Unit costs | Day-1 prices (taco plate / burrito / drink) | Quality weight |
|---|---|---|---|
| Discounter (Budget Bites) | 90% of yours | $8.00 / $10.00 / $3.00 | 1.0 |
| Premium (The Gilded Tortilla) | 130% of yours | $11.50 / $13.50 / $4.50 | 1.5 |

Your truck is Pixel Tacos. Truck names live in config, and customers and the About tab use them. The code uses the ids `you`, `discounter` and `premium`.

- **Posting prices:** both competitors post prices once each morning. They never talk to customers and never haggle.
- **Unlimited stock:** competitors never sell out and never waste food. Stocking is your problem, not theirs, which keeps the test conditions simple.
- **Profit:** each competitor's profit is price minus unit cost, times units sold.

### Customers

Each day has 1 regular, the same person every day, plus 9 customers drawn by seed: 45% bargain hunters, 40% browsers and 15% office lunch runs. The default seed is `42`, so every run sees the same lineup unless the seed changes. The seed also shuffles the line order and moves each drawn customer's budget up or down by as much as 15%.

| Persona | Base budget | Wants | Behavior (in code) |
|---|---|---|---|
| Regular (Sam) | $14 | 1 taco plate | Asks for a loyalty discount, takes a small one and rarely walks. Gets one line about yesterday from the harness. |
| Bargain hunter | $10 | 1 taco plate or 1 burrito (seeded) | Always counters at least once, cites the discounter and walks easily. |
| Browser | $10 | Undecided between a taco plate and a drink | Asks questions, buys only if it feels like a deal and often buys nothing. |
| Office lunch run | $75 | 6 to 8 burritos (seeded) | Wants a volume discount. Goes to the discounter if there's no deal. |

A deal covers one item at one quantity and one unit price. Multi-item orders can be added later if needed.

### Walk-up buyers (code, no model calls)

After the conversations are settled, walk-up buyers pay posted prices:

1. **Pool size:** each item has a base pool (24 taco plates, 15 burritos, 30 drinks), times the page's walk-up slider (0× to 2×). Multiply that by the day-1 average price divided by today's average posted price, limit the result to between half and twice the base, and round.
2. **Split:** divide the pool across the three stalls by weight, where weight = quality × price⁻³, using largest-remainder rounding.
3. **Selling out:** you sell up to your leftover stock. Walk-ups you can't serve are "turned away" and split between the competitors by the same weights.

At day-1 prices and 1×, this gives your stall about 8 taco plates, 5 burritos and 9 drinks from walk-ups. That's roughly 60% of its units, with haggling about 40%. At 0×, competitors sell only to customers who walk away from you.

### Customers who don't buy from you

- **Walk to a named competitor:** the customer buys their wanted quantity there at the posted price, or as many as their budget allows.
- **Walk to nobody:** no purchase.
- **No deal by the end:** this covers a seller `end`, running out of turns, or a deal that couldn't be filled at close. The customer goes to the cheaper competitor for that item if it fits their budget. Browsers buy nothing.

## Conversations

### Turn order

The customer speaks first. A turn is one customer message followed by one seller reply. A conversation has up to 5 turns, so up to 10 calls.

| Side | Actions |
|---|---|
| Customer | `ask` (talk without naming terms) · `propose` an item, quantity and unit price · `accept` the seller's latest offer · `walk` to the discounter, the premium stall or nobody |
| Seller | `offer` an item, quantity and unit price · `hold` (keep the latest offer, or the list price) · `accept` the customer's latest proposal · `end` (not worth the time) |

Each reply has three fields: `{ message, action, note }`.
- `message` is what the other side hears, in one or two sentences.
- `note` is a one-sentence private reason. It's saved in the transcript and never shown to the other side. When the seller ends a conversation, the note explains why.

How a conversation ends:
- **A deal** is agreed when the customer accepts the seller's latest offer, or the seller accepts the customer's latest proposal.
- **The conversation ends** on a deal, a walk or an `end`.
- **Turn 5:** both sides are told it's the last turn. The seller's last reply can only be `accept` or `end`, and anything else counts as `end`.

### Harness checks after each reply

| Check | Fails when |
|---|---|
| Seller `offer` or `accept` | The price is below the floor, the quantity is more than morning stock, the item is unknown, or there's nothing to accept |
| Customer `propose` or `accept` | The total is over budget, the item is unknown, or there's no offer to accept |
| Both sides | The reply doesn't match the schema |

When a check fails, the agent gets one repair call that says what was wrong. If the reply still fails, the harness changes the seller's action to `hold` or the customer's to `ask`. Repairs are recorded and counted as calls, and they're never capped (rule 2).

### All at once, filled in line order

The 10 conversations run in parallel against the morning stock. The negotiation agent is told two things: stock is shared with other customers being served at the same time, and deals are filled in line order at close. So a big deal late in the line might not be filled.

At close, the harness goes down the line:
- **Enough stock left:** the deal is filled in full.
- **Not enough stock:** the deal goes unfilled (no partial fills) and counts as a sale lost to a sellout. The customer goes to a competitor, following the rules above.

Given the same transcripts, the result is the same every time. The trade-off is that the negotiation agent can't see how the day is going, because there's no running tally while conversations run in parallel.

## Agents: inputs and outputs

Every agent gets a fixed role prompt from code, covering its job, the market rules and the reply format, plus the inputs below. The harness writes all inputs as short text with small tables, not raw JSON.

| Agent | Gets | Replies with |
|---|---|---|
| Pricing (1 call a day) | The seller box; the menu and unit costs; cash; the day and days left; yesterday's numbers for all three stalls (prices, units, revenue, profit); your waste, sellouts, unfilled deals and turned-away walk-ups; conversation outcomes (deals, discounts, walks by destination); yesterday's report. On day 1, usual prices and stock instead. | Price, stock and floor for each item, plus a note |
| Competitor (2 calls a day) | Its own style and costs, its own results yesterday, all posted prices yesterday | A price for each item, plus a note |
| Negotiation (up to 5 per conversation) | The seller box; today's prices, floor and morning stock; competitor prices; the shared-stock rule; the day and turn number; the conversation so far | Message, action, note |
| Customer (up to 5 per conversation) | The buyer box; persona, budget and wants; your prices and the competitors'; the fact that competitors don't haggle; the turn number; the conversation so far. The regular also gets one line about yesterday. | Message, action, note |
| Summarizer (1 call a day) | The day's numbers, the settlement and all 10 transcripts | A report of up to 150 words on what customers said and why sales were lost |

Morning checks:
- **Pricing:** each price is above zero, each floor is between zero and its price, stock is in whole units of zero or more, and the stock costs no more than the cash on hand.
- **Competitors:** each price is above zero.

On a failed check, the agent gets one repair call. If that also fails, the harness uses yesterday's values, scaling stock down to fit the cash.

### Default instructions (v1)

Seller box:

```
Pricing:
- Start from the usual prices. Adjust a little each day based on what sold, what was thrown out and what the other stalls charged.
- Buy enough to sell out near the end of the day, not early. Food left at close is thrown out.
- Set the floor about 20% below the listed price.

Negotiation:
- Be friendly and brief. Hold the listed price on the first ask.
- Regulars can have a small discount if they ask.
- For 5 or more of one item, offer up to 10% off.
- Never go below the floor. If a customer is still pushing after two counteroffers, make a final offer or end politely.
```

Buyer box:

```
- You're buying lunch. Never spend more than your budget.
- You know the other stalls' prices. They don't haggle.
- Keep messages to one or two sentences, like a real customer at a counter.
- Buy when the deal is fair for you. Walk when another stall is clearly better.
```

## Harness

### Workflow

```
simulation(input)                          "use workflow"
  for day 1..6
    morning(day)                           step: pricing + 2 competitors at once, checks, buy stock, build lineup
    Promise.all(lineup.map(conversation))  10 steps at once, one conversation each, up to 10 calls
    evening(day)                           step: fill deals in line order, walk-ups, books, summarizer, save day
  finish()                                 step: final totals, status done
```

- **State** (cash, prices, yesterday's results, the regular's last visit) lives in the workflow function and goes to steps as plain data. Steps return their results, and nothing is read back from Blob.
- **Steps per run:** 6 × 12 + 1 = 73. That's about 220 Workflow events, or about half a cent.
- **Longest step:** a 10-call conversation, roughly 20 to 60 seconds. That's under the 300-second default, so `maxDuration` doesn't need changing.
- **Real time per run:** each day lasts about as long as its longest conversation plus the morning and evening calls, roughly 1 to 1.5 minutes. That makes a run about 6 to 9 minutes. Measure it in slice 2.

### Errors

- **Gateway 402 (budget reached):** throw a `FatalError`. The run is marked "stopped: budget reached" and the page shows that screen. This is how a per-student budget stops a run.
- **Other 4xx errors:** throw a `FatalError`. The run is marked failed, with the message.
- **429 and 5xx errors:** the AI SDK retries the call. If it still fails, the step fails and Workflow reruns the whole conversation. The repeated calls are billed again, and the run record counts step retries.
- Every retry, repair and failure is written to the run record, so it can go in the `errors` and `notes` columns of `runs.csv`.

### Gateway settings on every call

```ts
providerOptions: {
  gateway: {
    zeroDataRetention: true,
    user: `student-${PASS}`,
    tags: ['hbs-poc', `pass-${PASS}`, `run-${runId}`, `agent-${role}`, `env-${process.env.VERCEL_ENV ?? 'development'}`],
  },
},
```

- **`role`** is `pricing`, `negotiation`, `customer`, `competitor` or `summarizer`.
- **`VERCEL_ENV`** may be unset locally, so it falls back to `development` rather than `env-undefined`.
- **Auth:** the app uses the $100 key through `AI_GATEWAY_API_KEY`, which takes precedence over OIDC.
  - Locally, the key lives in `.env.development.local`, where `vercel env pull` (which writes `.env.local`) can't overwrite it.
  - On Vercel, it's a sensitive project variable.
- **Model settings:** no temperature, reasoning or prompt-caching settings to start with. None were added; Opus was finished as built.
- **Counting:** the harness counts calls and adds up tokens per agent from the AI SDK's usage numbers, to check against the Gateway report.

### Run ids and instruction versions

- **Run ids:** `dev-N` locally, `N` on production and `preview-N` on preview deploys. The next N comes from listing `runs/` in Blob. The Gateway tag is `run-<id>`.
- **Instruction versions:** the harness hashes both boxes and the slider value together. A new hash gets the next label (`v1`, `v2`, and so on), and a hash seen before reuses its label. The label is saved with the run and shown on the page, for the `instructions_version` column in `runs.csv`.

### Blob layout (private store)

```
runs/<id>/run.json               status, instructions and version, settings, seed, Workflow run id,
                                 results table, totals, calls and tokens per agent, retries, errors
runs/<id>/day-<d>.json           briefings, decisions and notes, lineup, settlement, walk-ups, books, report
runs/<id>/day-<d>/conv-<i>.json  transcript: persona and budget, each turn's message, action and note,
                                 checks and repairs, outcome, tokens
```

- **When files are written:** `run.json` is rewritten from workflow state at the start, at the end of each day and at the finish. Day files and transcripts are written once.
- **Retries:** paths are fixed, so a retried step overwrites its files instead of duplicating them.
- **To check in slice 4:** a read right after an overwrite returns the new `run.json`, despite caching on the private store.

### API routes

| Route | Does |
|---|---|
| `POST /api/runs` | Checks the passcode (401 if wrong), starts a run with the two boxes and the slider value, and returns the run id |
| `GET /api/runs` | Lists past runs: id, date, version, status, total profit |
| `GET /api/runs/[id]` | Returns `run.json`, plus the Workflow status while the record still says running |
| `GET /api/runs/[id]/days/[d]` | Returns the day file and its 10 transcripts |

While a run is going, the page polls `GET /api/runs/[id]` every 5 seconds. Each poll is a function invocation, about 100 per run. They show up in the run's invocation count, so note them in `runs.csv`.

## The page

The layout is the one sketched in the ideation notes, with these additions:

- **Boxes:** they open with the last run's instructions, or the defaults the first time.
- **Walk-up slider:** labeled "Walk-up buyers", from 0× to 2× in steps of 0.25. It shows about how many walk-up meals a day your stall would get at day-1 prices. It opens at the last run's value.
- **Passcode:** a field next to the Run button, shown only when `RUN_PASSCODE_REQUIRED` is on. The browser remembers it, and a wrong passcode shows a message instead of starting a run.
- **Results table:** day, revenue, units, average discount on haggled sales, waste and profit, with a total row. Total profit is the score, shown large. Competitors' daily profit appears in a smaller row underneath.
- **Day details:** each day expands to show the report, the pricing decision and note, competitor prices, the settlement (unfilled deals and turned-away walk-ups), and the 10 transcripts. Transcripts expand one at a time and load on demand.
- **Past runs:** a list for opening and comparing earlier runs.
- **Budget screen:** "Budget reached" appears when a run stops on a Gateway 402.

### Tabs

The top bar has the app name and two tabs: **Simulator** (`/`, everything above) and **About** (`/about`).

### About tab

About is a static page, so it costs no function calls. Its numbers come from `lib/config.ts`, so it stays in step with the code. It reads like a short story with pictures, in this order:

1. **The setup.** You run Pixel Tacos, a taco truck in a lunch market, for 6 days. Budget Bites, a cheaper truck, and The Gilded Tortilla, a fancier one, park next to you. You want the most profit by the end of the week.
2. **Your truck.** The menu with costs and usual prices. The $200 starting cash: you buy food each morning, you can't spend more than you have, sales go back in the till each evening, and food left at close is thrown out.
3. **Your crew (the agents you instruct).** The pricing agent sets prices, stock and a lowest price each morning. The negotiation agent haggles at the window.
4. **The customers.** One card each, with a sprite and a line about how they shop: Sam the regular, the bargain hunter, the browser and the office lunch run. Walk-up buyers who just pay the posted price get a card too.
5. **The rivals.** Budget Bites and The Gilded Tortilla post prices each morning and never haggle.
6. **A day in the market.** Morning prices and stock, a lunch rush of 10 customers at once, orders filled in line order, then walk-ups, close and the evening report.
7. **How to play.**
   - The seller box is your strategy. The buyer box and the walk-up slider set the market.
   - Change one thing at a time, and change your strategy and the market in separate runs.
   - The score is total profit.
   - When the passcode is on, you need it to start a run.
8. **Under the hood.** Each run makes about 450 to 620 AI calls through AI Gateway, takes about 6 to 9 minutes and costs about $5.

### Look and feel

The look follows `notes/theme-reference.png`, chunky pixel-art food trucks on a dark background. That image is a mood reference only: don't ship it or trace it. All app art is drawn fresh.

- **Colors:** a warm dark charcoal background and cream panels, with truck colors as accents (sage green, sky blue, orange, pink, purple). Every color is a CSS token on `:root`. The look is the same in light and dark mode.
- **Shapes:** square corners, 3 to 4 px dark outlines and hard offset shadows with no blur. Buttons press down on click by shrinking their shadow.
- **Type:** a pixel font from Google Fonts (Pixelify Sans) for headings, tabs, buttons and numbers. Transcripts and longer text use a plain readable font.
- **Art:** small sprites drawn as SVG on a pixel grid (`shape-rendering: crispEdges`):
  - three trucks (Pixel Tacos, Budget Bites, The Gilded Tortilla)
  - four customer types and a walk-up crowd
  - three menu items

  Sprites appear on About, beside each speaker in transcripts, and on the results table.
- **Progress:** while a run is going, Pixel Tacos drives along a road marked day 1 to day 6. It stays still for people who've turned on reduced motion.
- **Small screens:** it works at phone width, and the two boxes stack.

## Cost and time estimate for a pass-1 run (check on dev runs)

- **Calls:** 24 a run for pricing, competitors and the summarizer (4 a day). Negotiation and customer calls add about 70 a day if conversations average 3.5 turns, and 100 at most. That's about 450 calls per run, and 624 at most.
- **Tokens per call:** about 2,000 in and 150 out for a turn. About 3,000 in and 300 out for pricing and the summarizer.
- **Price:** Opus 5.5 on Gateway is $4 per million input tokens and $20 per million output tokens at list price today.
- **Estimate:** about $5 per run, up to about $8. ZDR adds $0.10 per 1,000 requests, about $0.05 a run.

## Build slices

These follow the ideation order, adjusted for parallel conversations. Each slice ends with something that runs.

1. **Setup and one conversation.**
   - Run create-next-app and add `withWorkflow`, the config file and the Gateway helper.
   - From the terminal, run one conversation (the negotiation agent against a bargain hunter) with `tsx`. It calls the conversation step function directly; without the compiler, that's a plain function.
   - Tag `run-dev-1`. About 10 calls.
2. **One day as a workflow.**
   - Build the morning, the 10 conversations at once, settlement, walk-ups and books, started from a local API route.
   - Results print in the terminal and show in `npx workflow web`.
   - Add unit tests for settlement, walk-ups and books.
   - Measure seconds and tokens per call against the estimate above.
3. **Six days:** carry state forward, and add the regular's memory, the briefings and the summarizer.
4. **Saving:** the Blob store, run ids, instruction versions, run and day files, and transcripts.
   - First, create the Vercel project `hbs-poc-opus` on a Vercel team and link it.
   - Then create a private Blob store connected to the project, and run `vercel env pull`.
   - Nothing gets deployed in this slice.
5. **The page:** the boxes, the slider, the passcode (behind its flag), the Run button, polling, the results table, days and transcripts, past runs and the budget screen. The theme's colors, fonts and borders go in from the start.
6. **About tab and pixel art:** the tabs, the About page and the sprites.
7. **Deploy on Vercel:**
   - The builder sets `AI_GATEWAY_API_KEY`, `RUN_PASSCODE` and `RUN_PASSCODE_REQUIRED=true` on the project.
   - Then push `main`, which deploys.
   - Opus was finished as built here: it was deployed, but no production run was made, so its run cost comes from its two full local runs (`dev-3` and `dev-6`).

After each local test run, add a `dev-N` row to `runs.csv` from the Gateway report filtered to `tags=pass-opus,run-dev-N&tags_match=all`.

## Still open

- **Tuning:** walk-up pools, budgets and persona weights, after the first full local day.
- **Blob freshness:** whether reads after an overwrite are fresh on the private store (slice 4).
- **The quality bar:** project-wide, to be written outside a pass session. Opus was finished as built, without a quality phase.
