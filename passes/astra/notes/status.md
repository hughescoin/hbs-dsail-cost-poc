# Fold · Astra one-shot handoff · 2026-12-17 UTC

[Open production run 1](https://hbs-poc-astra.vercel.app/?run=1) · Source: the pass's source repo (private)

Production is password protected as provisioned. `vercel curl` returned 200 and the actual page content. This is a single shared simulation lab: anyone with app access can launch billed runs and read runs by ID. Use fictional inputs only.

## What shipped

[Business plan](business-plan.md) and [spec](spec.md) in `20da71a`; harness `4b5d2d0`, orchestration `a1e6d90`, UI `481d324`, CLI exclusions `c92967d`, checkpoint repair `c40effc`. The second CLI production deploy served `c40effc`; the handoff is documentation only. No material variance from the app spec. The one-shot brief calls for main pushes rather than PRs, one production run rather than the course's later iteration phase, and fallback deployment without connected Git.

The owner edits seller and buyer strategy on one page. The Fold planner buys prep and sets list price. Steam plans independently before seeing the new board. Four buyer profiles rotate through a fixed schedule, and the seller negotiates against a cost floor without seeing private ceilings. A visitor can buy, switch, bargain or leave. Only code settles sales in cents. Prepared boxes cost $3 even if wasted; $5 rush stock keeps late visits meaningful. The planners learn from both stalls' daily results. No summarizer consumes extra calls. Compare both ledgers or open a visit in the journal to inspect the dialogue.

Next.js 16 App Router, AI SDK 7 structured output and `openai/gpt-6.3-astra` through AI Gateway. The app requires the dedicated key (sensitive on production and preview), not Gateway OIDC. Every decision carries ZDR, user, role, environment and run tags. Team-wide ZDR was not changed or independently confirmed. Workflow 5 separates agent decisions into durable steps; private Blob stores the complete JSON state after each decision. A version check prevents stale writes. A model timeout is recorded and retried by Workflow; a 402 stops immediately and shows Budget reached. The 402 path was unit tested, not triggered against the real budget.

## Measured results

Gateway USD, not hosting charges. Wall time is reservation to final settlement. Mean model time is the sum of timed successful agent calls divided by saved decisions, not wall time divided by calls. On both full runs the Gateway call count equals saved decisions. All briefs stayed at v1.

| Run | Scope | Calls | USD | Wall seconds | USD/call | Mean model seconds |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| dev-1 | Failed negotiation | 8 | 0.036272 | 29.154 | 0.004534 | 2.357 (4 saved only) |
| dev-2 | Negotiation | 8 | 0.038368 | 20.723 | 0.004796 | 2.285 |
| dev-3 | Day | 58 | 0.286500 | 160.575 | 0.004940 | 2.431 |
| dev-4 | Full local | 286 | 1.463812 | 804.374 | 0.005118 | 2.446 |
| 1 | Full production | 289 | 1.482618 | 752.084 | 0.005130 | 2.411 |

Local app-key total **$1.824952** belongs to build testing, separate from the coding session. The single deployed run cost **$1.482618** in Gateway charges. These are two observations, not a forecast. Including orchestration, full-run wall seconds per call were 2.8125 local and 2.6024 production.

- `dev-4`, 20:15:23–20:28:48 UTC: 113,139 input, 10,750 output, 0 reported reasoning tokens. Fold sold 33, revenue $264.90, simulated profit $121.90; Steam sold 20, profit $1.00.
- `1`, 20:31:50–20:44:22 UTC: 114,186 input, 10,977 output, 0 reported reasoning tokens. Fold sold 40, revenue $296.69, simulated profit $123.69; Steam sold 14, profit −$39.31.
- Each saved six closes and 60 transcripts, verified both via API and directly from private `hbs-poc-astra-runs` paths `market/development/dev-4.json` and `market/production/1.json`. For every visit, checked dialogue order, length, and nonempty messages; reconciled each stall's sales, discounts and profit. Local Chrome reload showed six rows and 60 journal entries.
- The write-up's ~600 assumes 60 × 5 × 2 dialogue calls. Real dialogues ended early: 274 and 277 messages plus 12 opening decisions each, or 47.7% and 48.2% of 600. A five-round stub test reached 612. There is no global call cap.

All five rows were appended to `../../ledger/runs.csv`. Raw files: `../../ledger/data/astra-run-{dev-1,dev-2,dev-3,dev-4,1}-2026-12-17.json` (one file per ID). Source: Gateway `/v1/report`, grouped by model with both `pass-astra` and `run-<id>` required. No session row written by the app.

## How to verify the saved runs without starting another

- **Local `dev-4`.** The Next.js 16.5.2 log for `next dev --port 3489` shows `GET /api/runs?id=dev-4` returning 404 before reservation, then `POST /api/runs` returning 202 and 102 subsequent successful reads. This used the page's server route, not a standalone harness. The local Workflow inspector no longer found its temporary data directory after the production build. The private Blob checkpoint is independent of that directory. With local setup below, use `http://localhost:3000/?run=dev-4` to inspect the six results and expand the ten transcripts under each day.
- **Production `1`.** The same route returned 202 on production. Vercel Workflow history (run `wrun_41MA2V8ECV0GTJDTN7P9279KVS`, production) reports `completed`, 20:31:52.470–20:44:22.774 UTC. This measures workflow execution, whereas the table starts at run reservation. [Saved API response](https://hbs-poc-astra.vercel.app/api/runs?id=1) returned 200 with `status: complete`, `calls: 289` and no issues. Deployment protection applies.
- **Read-only cross-check.** With the dev server running and Vercel CLI authenticated, run the following from the linked repo. Each line queries an existing run; neither spends inference credits. Expect six tens in each `visits` array and 274 and 277 messages respectively. For both, adding two planning calls per day gives the tagged Gateway count. For all five IDs, the raw Gateway request count, input, output, reasoning and cost fields matched the Astra CSV rows exactly.

```sh
summary='{id,status,calls,visits:[.days[].visits | length],messages:([.days[].visits[].messages[]] | length),issues}'
curl -fsS 'http://localhost:3000/api/runs?id=dev-4' | jq "$summary"
vercel curl 'https://hbs-poc-astra.vercel.app/api/runs?id=1' --scope <team> -- -fsS | jq "$summary"
```

## Vercel evidence and limitations

- `hbs-poc-astra` on a Vercel team, Next.js preset, Node 26. Two CLI production deployments (`dpl_AMDWEGrgU7zLRMSQC5dpBj6V4iF1`, `dpl_EY8Q5Cu7ZYkia52Dgjt2H7DhwJGx`). Deployment API ready minus building timestamps: 25.568 and 13.095 seconds, 0.644 minutes combined, not billed build minutes.
- Final metrics export: `../../ledger/data/astra-functions-1-2026-12-17-1797540410552.json`. The earlier export was preliminary. Production CLI metrics rounded to 20:31–20:45 UTC: 67 function invocations, 757.584 s summed duration, 22.740 s active CPU and 334,432 fast origin transfer bytes. HTTP statuses: 65 × 200, 1 × 202, 1 expected 404 from confirming ID 1 was unused; zero HTTP 5xx. The window includes verification polling, not just inference. The CLI monitor read results about every 12 seconds versus the UI's four seconds. These counts are not a browser traffic projection.
- `market.starts`, `market.decisions`, `market.decision_ms` are registered. Deployment-filtered custom metrics returned only 159 decisions, not 289. Do not use them to price calls. Gateway and transcripts agree. Five final Blob snapshots occupied 102,537 bytes at inspection; this is not total transfer or storage over time. Team Usage billing and the coding session cost are separate from these run figures.

## Failures and checks

- The Mac's package age policy rejected `ai@7.1.13` (ETARGET); installed eligible releases and committed the lockfile. npm reported 17 moderate and 4 high advisories and an ESLint 9 deprecation. No forced downgrade or global policy change. Review dependencies before broader use. Browser tooling also reported an outdated local Chrome patch.
- `dev-1` failed when Brotli compression gave a weak ETag and Blob rejected conditional writes, including the failure marker. Gateway counted eight calls despite only four persisted decisions. Preserved the partial transcript and recorded failure from local workflow `wrun_01MA2STRA74C71CSXWJAC0R907`. The fix validates against the strong origin tag; subsequent runs had no recorded errors. No Gateway 402, model or function timeout occurred. Shell monitors exceeded foreground wait windows and continued in the background; the full simulations did not restart.
- `vercel git connect` failed to access the private repo. Both CLI deploys succeeded. Protection settings were left in place. `vercel curl` generated a project bypass token automatically for verification.
- `npm test` (10/10), `npm run lint`, `npm run typecheck`, `npm run build` passed on the shipped code. Local Chrome also verified reset, competitor switching, and a 390 px viewport. Next dev reported no compilation or session errors.

## Local use and follow-up

Use Node 26 and `npm ci`. From this folder, verify the link with `vercel project inspect --scope <team>`; if needed run `vercel link --project hbs-poc-astra --scope <team> --yes`. Pull storage only to `.env.local` with `vercel env pull .env.local --scope <team> --yes`. Keep the dedicated `AI_GATEWAY_API_KEY` in ignored `.env.development.local`; never pull over it. `npm run dev` unsets any inherited shell Gateway key before Next loads files. Open `http://localhost:3000/?run=dev-4` to review without spending. Run simulation starts a new billed run. The development-only diagnostic POST sizes are `negotiation` and `day` at `/api/runs`; default is full. Leave next dev running during a local simulation.

The handoff left four things for the builder: connecting Git (both deploys went through the CLI because the Vercel GitHub app had no access to the private source repo), capturing the project's billed Vercel usage separately for the cross-pass costing, confirming team-wide ZDR (ZDR is set on every call), and logging the session, which is row `astra,oneshot,1` in `ledger/sessions.csv`.
