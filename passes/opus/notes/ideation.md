# Ideation notes: food stall pricing and negotiation simulator

Pass: opus · Phase: ideation · Session: opus-1 · Date: 2026-12-16
Source: `docs/hbs-project-prompt.md` (the HBS write-up).

These notes belong to the opus pass. Under rule 3 they are not copied to the other passes unless the same notes go to every pass and that is logged.

## Business problem

> A small food vendor makes two calls every day: what to charge and how much food to buy, and what to do when a customer pushes back on price. Get it wrong one way and you give away margin or throw out unsold food. Get it wrong the other way and customers walk to the truck next door. Testing strategies on real customers is slow and costly, so I'm building a simulated market. AI agents run my stall against AI competitors and AI customers for six days, so I can change the strategy and see whether profit goes up.

**Score:** total profit over the 6 days. Supporting numbers: revenue, units sold, average discount, waste.

**Why it's hard:** three trade-offs.
- Margin vs. volume (discounting)
- Waste vs. selling out (stocking)
- Time vs. payoff (some customers aren't worth negotiating with)

**Yours vs. the world:** the pricing and negotiation agents are the strategy being improved. Customers and competitors are the test conditions. Editing seller instructions changes the strategy; editing buyer instructions changes the test. Don't change both between two runs you want to compare.

## The market

- **Menu:** 3 items with different margins (for example tacos, burrito, drink).
- **Spoilage:** unsold food is thrown out at the end of each day.
- **Size (from the write-up):** 6 days, 10 customers a day, up to 5 turns per conversation.
- **Same lineup every run:** the 10 customers each day are drawn from the personas with a fixed random seed, so a change in profit comes from the instructions, not a luckier draw.
- **Day 1:** starts from a starting price sheet, since there is no yesterday.
- **Walk-up buyers:** besides the 10 negotiations, a simple formula in code (no model calls) splits extra walk-up buyers across all three stalls by price. Competitors also get the customers who walk away from you. Without the formula, competitors would only sell what you lose.

## Agents

The rule: agents make judgment calls; the harness does all math and record-keeping. Each agent replies with a short message plus a few filled-in fields (price, quantity, action) that code can read.

| Agent | Called | Decides |
|---|---|---|
| Pricing | once each morning | price per item, units to buy per item, lowest price the negotiator may accept (the floor) |
| Negotiation | every turn | a message plus one action: offer (item, qty, price), accept, hold, or end the conversation |
| Customers (4 personas) | every turn | a message plus one action: counteroffer, accept, or walk (to a named competitor, or buy nothing) |
| Competitors (2) | once each morning | posted prices for the day |
| Summarizer | once each evening | a short report on the day |

### Personas

- **Regular:** moderate budget. Haggles on loyalty ("c'mon man, I come here all the time") and usually gets a discount or two. Remembers the previous day in one line ("you gave me a dollar off yesterday").
- **Bargain hunter:** low budget, always counters, cites the competitor, walks easily.
- **Browser:** no plan, often leaves without buying.
- **Office lunch run:** wants a volume deal.

Persona details live in code, so the four customers stay the same between runs.

### Competitors

- **Discounter:** always a bit cheaper.
- **Premium stall:** higher prices, sells on quality.

Both make one call each morning to set posted prices. They never talk to customers and never haggle. Customers are told the other stalls don't haggle.

### Summarizer

Included. Its main job is to carry what customers *said* ("the truck next door has cheaper tacos") into the next morning. The pricing agent still gets the hard numbers from the harness, not just the summary.

### "Worth the time"

A judgment the negotiation agent makes and explains when it ends a conversation. Not a time budget, so the run size stays at the write-up's 5 turns.

## Who knows what

Negotiation only works because each side has private information. The harness enforces this by what it puts in each agent's input.

| Agent | Needs to know | Must not know |
|---|---|---|
| Pricing | menu and unit costs, yesterday's results (sold, revenue, discount, waste, sell-outs, profit), competitors' prices and results, days left, the summarizer's report, seller instructions | customers' budgets, today's customer lineup |
| Negotiation | today's prices and floor, current stock, competitor prices, this conversation so far, how the day is going, seller instructions | the customer's budget or persona |
| Customers | own persona, budget and wants, your prices, competitor prices, that competitors don't haggle, this conversation so far, buyer instructions; the regular also gets one line about yesterday | your costs, floor, stock |
| Competitors | own costs and style, own results yesterday, your prices yesterday | your floor, your transcripts |
| Summarizer | the day's numbers and transcripts | n/a |

## What the harness does each day

The harness is the referee and the bookkeeper. It's ordinary code, not an agent: agents propose, the harness checks and records.

**Morning**
1. Writes each vendor a briefing: yesterday's numbers, competitor prices and results, days left. A short, clear table with notes like "sold out of tacos by customer 6", not a raw data dump.
2. Competitors set their prices; the pricing agent sets prices, stock and floor. They decide at the same time from yesterday's information.
3. Checks the replies (prices positive, floor below the listed price, stock affordable), "buys" the stock and posts everyone's prices.

**Market hours**
4. Lines up the day's 10 customers (fixed seed).
5. Runs each conversation, up to 5 turns. After every reply it checks: is the item in stock, is the price at or above the floor, can the customer afford it. A sale happens only when both sides agree on the same item, quantity and price.
6. Records each outcome (sale and discount, walk to a named competitor, or no purchase), updates stock and saves the transcript.

**Evening**
7. Closes the books for you and the competitors: units sold, revenue, average discount, waste, sell-outs, profit. Applies the walk-up formula.
8. The summarizer writes the day's report. The harness saves state and the day's results row, and the page shows day N.
9. The next morning's briefing is built from this.

## Calls and time

- **Model calls:** each day is 1 pricing call, 2 competitor calls, up to 100 negotiation calls (10 customers × 5 turns × 2 sides) and 1 summarizer call. That's at most about 104 a day and 620 a run. Real runs come in lower when conversations end early. That's recorded, never capped.
- **Simulated time** is just the order of steps. The only kind of time that matters inside the simulation is the order of the customer line, because it decides who finds an item sold out.
- **Real time** comes from the model calls. Estimated at 2 to 6 seconds per call; measure it on the first run.

| Part of the day | Calls | Real time |
|---|---|---|
| Morning | 3, all at once | a few seconds |
| Market hours | up to 100, one after another | 3 to 10 minutes |
| Evening | 1 summarizer call, plus math in code | a few seconds |

Conversations run one at a time: 20 to 60 minutes per run. Run all 10 at once: under a minute per day, but whoever finishes first gets the last item, and that changes from run to run.

## Durability

Vercel function limits, from the docs (checked 2026-12-16; page last updated 2026-08-24):

| Plan | Default | Maximum you can set |
|---|---|---|
| Hobby | 300s (5 min) | 300s |
| Pro / Enterprise | 300s (5 min) | 800s; 1800s (30 min) in beta |

A function still running at its limit is stopped, and the request returns a 504 `FUNCTION_INVOCATION_TIMEOUT`.

- **If a whole run is one function call:** it's stopped partway through (around day 1 or 2 at the default), anything not yet saved is lost, the model calls already made are still billed, and the next try starts over from day 1. One failed model call anywhere in the ~600 has the same effect, even with time to spare.
- **So the run is durable.** The run is split into steps; each step is its own function call, its result is saved, and a failed step is retried so the run picks up where it left off. From the Workflow docs: a run has no time limit, but each step has the normal function limit (5 minutes by default).
- **Step size** is how much work goes in one step:

| One step = | Steps per run | Time per step | Trade-off |
|---|---|---|---|
| One day | 6 | 3 to 10 minutes | Too big: over the 5-minute limit, so the step is stopped every time it's tried |
| One conversation | about 90 | under a minute | Fits; a retry redoes at most one conversation (chosen) |
| One model call | about 620 | a few seconds | Fits, but about 1,900 workflow events per run; the docs say replay slows past 2,000, and events are billed |

- **Workflow's own costs:** Workflow bills events (3 per successful step), data written and data retained, on top of the function calls and the queue messages that start each step. They show up in Vercel usage, not in the AI Gateway report.
- **Build inside the durable framework from the first slice.** It runs locally too, so deploying isn't a rewrite.

### AI SDK with Workflow, or eve

Every eve session on Vercel runs as a workflow, so eve is built on Workflow, not an alternative to it. The choice is whether to write the harness directly on Workflow or use eve's agent framework on top.

- **AI SDK with Workflow (chosen):** the harness is code you write: a workflow that loops through days and customers, with each agent call as a step. That matches this design, where the harness is a fixed script and each agent answers one question at a time. The per-call Gateway settings in CLAUDE.md (ZDR, user, tags) are written for AI SDK.
- **eve:** built for agents that run their own loop, with sessions, tools, skills, subagents, channels and evals. Most of that would go unused here, since the harness decides what happens next.

Beta status is not a factor (the builder, 2026-12-16).

## The page

One page, as the write-up asks. Two large, editable text fields filled with the agents' instructions in plain English, a Run button, the results table, and each day's report and transcripts.

```
Food Stall Simulator

Seller instructions                     Buyer instructions
┌───────────────────────────────┐       ┌───────────────────────────────┐
│ You run a taco stall. Protect │       │ You're shopping for lunch.    │
│ your margin. Never go below   │       │ Never pay more than your      │
│ the floor. Regulars can get   │       │ budget. Compare prices with   │
│ a small discount...           │       │ the stalls next door...       │
└───────────────────────────────┘       └───────────────────────────────┘
                        [ Run simulation ]

Day  Revenue  Units  Avg discount  Waste  Profit     (numbers made up)
 1    $142     18       6%           3     $51
 2    ...
▸ Day 1 report and transcripts
```

- **Seller box:** instructions for the pricing and negotiation agents.
- **Buyer box:** rules every customer follows, whatever their persona.
- The page shows each day as it finishes, so a long run doesn't look stuck.

## Build order (after the spec)

Thin slices that each work from start to finish:

1. **One conversation, run from the terminal:** the negotiation agent against one bargain hunter, with the harness's checks. About 10 calls per test instead of 600.
2. **One full day:** morning, the line of 10 customers, evening bookkeeping. Results print in the terminal.
3. **Six days:** carry stock, results and the regular's memory forward; add briefings and the summarizer.
4. **Saving:** state, transcripts and the results table in Vercel storage.
5. **The page:** the two boxes, the Run button, the results table, the transcripts.
6. **Deploy and do a full run on Vercel.** (Opus was finished as built: it was deployed, but no production run was made.)

## Decisions settled

1. Score: total profit over 6 days.
2. Personas: regular, bargain hunter, browser, office lunch run.
3. Competitors: 2 agents (discounter, premium) that post prices and never haggle.
4. Competitor sales: customers who walk away from you, plus a walk-up formula.
5. Food spoils at the end of each day.
6. Menu: 3 items with different margins.
7. The regular remembers the previous day.
8. Page: seller box and buyer box; persona details in code.
9. "Worth the time" is the negotiation agent's judgment, not a time budget.

10. The run is durable, built with AI SDK and Vercel Workflow (not eve).
11. Step size: one conversation per step.

## Open for planning

- Conversations one at a time or all at once, and the rule for the last item in stock if all at once.
- One seller box, or split into pricing and negotiation.
- The walk-up formula, menu prices and unit costs, and the day-1 starting price sheet.
- Which Vercel storage product holds state, transcripts and results.
- Which ledger the local test runs from build steps 1 to 3 go in (the `env-` tag keeps them apart).
- The quality bar was project-wide, to be written outside a pass session. Opus was finished as built, without a quality phase.
