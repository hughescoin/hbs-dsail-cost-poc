# Build status: opus pass, building phase

Pass: opus · Phase: building · Session: opus-3 · Date: 2026-12-16
Follows `notes/build-goal.md` and `notes/spec.md`. Slices 1 to 6 are built and committed on `main`. Nothing was pushed or deployed when this was written; see "How the pass ended" at the end.

## What was built

| Slice | What runs | Commit |
|---|---|---|
| 1 | Next.js 16.5 app with `withWorkflow`, all market numbers in `lib/config.ts`, the Gateway call helper, and one conversation from the terminal (`scripts/one-conversation.ts`) | `b79fcc7` |
| 2 | One market day as a workflow: morning, 10 conversations at once, settlement in line order, walk-ups, books. Unit tests for settlement, walk-ups and books | `cc080a7` |
| 3 | Six days with carried state, the regular's memory, briefings as small text tables, and the summarizer | `1b9dfec` |
| 4 | Vercel project `hbs-poc-opus` on a Vercel team, linked, with a private Blob store. Run ids, instruction versions, `run.json`, day files, transcripts and the four API routes | `4ea7d54` |
| 5 | The Simulator page: boxes, walk-up slider, passcode field behind its flag, Run button, polling, results table, day details, transcripts, past runs and the budget screen, in the pixel theme | `1cd6cb2` |
| 6 | Simulator and About tabs, the About story page, and pixel sprites (3 trucks, 4 customers, a walk-up crowd, 3 menu items) | `ce9b74c` |

How it fits together:

- **The run** is the `simulation` workflow (`workflows/simulation.ts`): each day is a `morning` step, 10 `conversation` steps in parallel and an `evening` step, then a `finish` step. That's 73 steps per 6-day run. State lives in the workflow and goes to steps as plain data.
- **Every model call** goes through `lib/agent-call.ts`: one `generateText` with `Output.object` (a zod schema) and Gateway options `zeroDataRetention: true`, `user: student-opus` and tags `hbs-poc, pass-opus, run-<id>, agent-<role>, env-<env>`. The model is `anthropic/claude-opus-5.5` for all five roles. A unit test checks these options.
- **Harness checks** (`lib/checks.ts`) run after each reply. A failed check gets one repair call; if that fails too, the seller's action becomes `hold` and the customer's becomes `ask`. Morning checks fall back to yesterday's values. Calls are never capped.
- **Errors:** a Gateway 402 throws a `FatalError` marked `BUDGET_REACHED`, the run is saved as "stopped: budget reached", and the page shows the budget screen. Other 4xx errors fail the run with the message. For 429 and 5xx, the AI SDK retries, then Workflow retries the step.
- **Storage** is private Blob (`lib/storage.ts`): `runs/<id>/run.json`, `runs/<id>/day-<d>.json`, `runs/<id>/day-<d>/conv-<i>.json`, and `versions.json`.
- **Checks:** 24 unit tests (`npm test`) cover settlement, walk-ups, books, the harness checks, run ids and model-call error handling. Lint, type check and `npm run build` are clean.

## Measured time and cost, compared with the spec

Six dev runs, all with the default (v1) instructions. Costs are what the AI Gateway report charged; raw JSON for each run is in `../../ledger/data/`.

| Run | What | Calls | Time | Gateway cost |
|---|---|---|---|---|
| dev-1 | one conversation (terminal) | 5 | 17 s | $0.06 |
| dev-2 | one day (workflow) | 68 | 45 s | $0.87 |
| dev-3 | **full 6-day run** (terminal route) | 359 | 3.8 min | **$4.57** |
| dev-4 | one day through `POST /api/runs`, saved to Blob | 63 | 52 s | $0.82 |
| dev-5 | one day, passcode flag on | 65 | 58 s | $0.87 |
| dev-6 | **full 6-day run, started by clicking Run in Chrome** | 351 | 3.6 min | **$4.46** |
| | **total** | 911 | | **$11.65** |

Per call, from dev-6. The time is the call's own duration, and tokens are the AI SDK's counts, where output includes reasoning:

| Agent | Calls per run | Seconds per call | Tokens in per call | Tokens out per call (of which reasoning) |
|---|---|---|---|---|
| Pricing | 6 | 4.3 | 2,350 | 388 (199) |
| Competitor | 12 | 2.0 | 882 | 122 (33) |
| Negotiation | 151 | 3.6 | 1,932 | 288 (151) |
| Customer | 176 | 2.5 | 1,753 | 179 (40) |
| Summarizer | 6 | 5.3 | 5,797 | 421 (82) |
| **All** | **351** | **3.0** | **1,880** | **232** |

Against the spec's estimate:

| | Spec estimate | Measured |
|---|---|---|
| Calls per full run | about 450 (624 at most) | 351 and 359. Conversations average 2.9 turns, not 3.5 (dev-6: 59 of 60 ended in a deal), and the 24 morning and evening calls are as expected |
| Tokens per turn call | about 2,000 in, 150 out | about 1,750 to 1,950 in, 180 to 290 out (including reasoning) |
| Tokens per pricing / summarizer call | about 3,000 in, 300 out | pricing 2,350 in, 390 out; summarizer 5,800 in, 420 out (it reads all 10 transcripts) |
| Cost per call | about $0.011 | **$0.0127** on Gateway (both full runs) |
| Cost per full run | about $5, up to about $8 | **$4.46 and $4.57** |
| Longest conversation step | 20 to 60 s | 38 to 47 s (well under the 300 s function limit) |
| One day | 1 to 1.5 min | 45 to 62 s |
| Full run | 6 to 9 min | **3.6 and 3.8 min** locally |
| Page polls per run | about 100 | 42 (at 5 s over 3.6 min) |

Gateway reports `output_tokens` without reasoning and `reasoning_tokens` separately; `runs.csv` uses the Gateway numbers. The first full run cost under the $10 stop line. I used 2 of the 3 allowed full local runs.

## Defaults I picked

Where the spec didn't decide something, or a rule needed a reading:

1. **workflow 5.11.0 instead of 5.13.** 5.13.0 came out today, and this Mac's npm `min-release-age=2` setting blocks it. I kept the setting. ai 7.1.5, @vercel/blob 2.9.0, zod 4.6.7 and next 16.5.1 match the spec. `@types/node` is ^24 because vitest 5 needs it.
2. **No market tuning.** The first full day behaved as designed: walk-ups were about 57% of units and haggling about 43%, and the walk-up split at day-1 prices is exactly 8 / 5 / 9 as in the spec. All numbers are unchanged in `lib/config.ts`.
3. **Your truck's quality weight is 1.0.** The spec gives only the rivals' weights; 1.0 reproduces its 8 / 5 / 9 example.
4. **Walk-up pool limits are relative to the slider-scaled base**, so 0× means no walk-ups, as the spec says.
5. **Competitors make a model call on day 1 too**, with their day-1 prices as their usual prices. That keeps the spec's 24 morning and evening calls per run.
6. **`hold`** keeps the seller's latest offer. Naming an item with `hold` offers it at the list price. With no offer yet but a customer proposal, `hold` stands at the list price for that item and quantity, so the customer can accept it.
7. **Last turn:** a seller reply other than `accept` or `end` becomes `end` with no repair call, recorded as an override.
8. **Buying elsewhere:** a customer who walks to a named truck, or whose deal ends or goes unfilled, buys the wanted quantity at the posted price, or as many as the budget allows. If none fit, they buy nothing. A browser who walks to a named truck buys their seeded item (taco plate or agua fresca).
9. **Schemas have no numeric bounds.** The harness checks ranges and asks for a repair, which keeps the schemas inside every provider's structured-output support.
10. **The summarizer reads messages and actions, not private notes**, so private reasons stay private even from the report.
11. **dev-1 to dev-3 ran before saving existed.** Small `run.json` stubs (`kind: "terminal"`) reserve their ids so local ids continue at dev-4. The page hides them, and their numbers are in `runs.csv`.
12. **Instruction versions** live in `versions.json` in Blob, with the defaults seeded as v1.
13. **Passcode responses:** wrong or missing passcode gets 401. Flag on with `RUN_PASSCODE` unset gets 503 ("runs are blocked"). The comparison is timing-safe.
14. **`POST /api/runs` takes `days` only in development**, for single-day tests. Deployed runs are always 6 days.
15. **The Run button is disabled while the open run is still running.** This guards against double clicks; it doesn't limit calls.
16. **Numbers use the VT323 pixel font.** Pixelify Sans draws 5 almost like S (`$151` read as `$1S1`). Pixelify Sans stays for headings, tabs and buttons, and VT323 supplies digits everywhere through `unicode-range`. VT323 is self-hosted under the OFL (`app/fonts/`).
17. **The run estimate on the page and on About** uses the measured numbers: 350 to 620 calls, 4 to 9 minutes, about $5.
18. **Blob freshness:** reads use `get(..., { useCache: false })`. `scripts/blob-check.ts` saw the latest write 3 of 3 times right after an overwrite, which answers the spec's open question for local reads.

## Known issues

- **Customers are agreeable in v1.** In dev-6, 59 of 60 conversations ended in a deal and 1 was ended by the seller; nobody walked away, and 2 deals went unfilled at close. Browsers rarely leave without buying. Bargain hunters do push prices down every day (average discount about 5 to 14%). This is a test condition (buyer box and personas) for the quality phase, not a harness bug.
- **Summarizer length isn't enforced.** Reports sometimes run a little over 150 words; nothing checks the word count.
- **Failed attempts aren't in the app's call count.** If a model call fails even after the AI SDK's retries, the step is retried. The app counts step retries, but not the failed attempts, which Gateway still bills. None happened in the dev runs (0 step retries).
- **Run id allocation isn't atomic.** Two runs started in the same instant could pick the same id. The window is small, and the passcode limits who can start runs.
- **`GET /api/runs` reads every run's `run.json`.** That's fine for dozens of runs; hundreds would need an index file.
- **Not yet checked on Vercel:** the 402 path is covered by a unit test, and the budget screen was checked in the browser with an intercepted response, but not with a real $1 key; no budget demo was run for this pass. Blob freshness on the deployed store is also unchecked.
- **Small sprites** in the results table's rivals rows are drawn at half scale and look a little soft.
- **Team-wide ZDR** on the Vercel team wasn't confirmed. ZDR is set on every call.

## How to start the app locally

```bash
cd passes/opus
npm install
vercel env pull                  # writes .env.local with BLOB_READ_WRITE_TOKEN (the folder is already linked)
                                 # AI_GATEWAY_API_KEY stays in .env.development.local; env pull doesn't touch it
npm run dev                      # http://localhost:3000 (Simulator) and /about
```

- **Checks:** `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
- **Inspect workflow runs:** `npx workflow web`, or `npx workflow inspect runs`. Local workflow data is in `.next/workflow-data`.
- **Test the passcode locally:** `RUN_PASSCODE_REQUIRED=true RUN_PASSCODE=<anything> npm run dev`.
- **Ledger row for a dev run:** `node scripts/ledger-run.mjs dev-N --append --version vN --notes "local; …"`. It pulls the Gateway report filtered to `pass-opus,run-dev-N` and saves the raw JSON in `../../ledger/data/`.
- **Check a saved run:** `npx tsx scripts/count-blobs.ts dev-N` shows the record status, day files and transcripts.
- **Redraw the sprites:** `python3 scripts/sprites.py --png /tmp/sprites.png` rewrites `components/sprite-data.ts` and a preview sheet.

## How the pass ended

Later in this session, the builder set the project's env vars, pushed `main` to the pass's source repo (private) and deployed production from GitHub: https://hbs-poc-opus.vercel.app. Opus was then finished as built. It has no production run, quality phase or budget demo, so its run cost comes from its two full local runs, `dev-3` and `dev-6`.
