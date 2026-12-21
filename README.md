# HBS DSAIL cost-to-build POC

This repository holds everything behind the cost report for the DSAIL final project: three mock student projects, the full code for each, and the cost data from every build session and simulation run.

## Three projects, three kinds of student

We built the DSAIL instructors' example project three times. It's a food vendor pricing and negotiation simulation run by a team of AI agents; the write-up is in [`docs/hbs-project-prompt.md`](docs/hbs-project-prompt.md). Each build used a different model and way of working, to stand in for one group of HBS students:

| Project | Model | Stands in for | How it was built |
| --- | --- | --- | --- |
| [Astra](passes/astra) | GPT-6.3 Astra | Less technical students, about 70% | One prompt, one session |
| [Opus](passes/opus) | Claude Opus 5.5 | More technical students, about 25% | Planned and built in phases |
| [Neon](passes/neon) | Gemini 4 Neon | Power users, 1–5% | Heavy iteration: tests, pull requests, 8 production runs |

## What a student's project costs

It has two parts. Build cost is what the AI coding tool (Claude Code or Codex) spends writing the code. Run cost is what the models behind the app's agents spend each time the simulation runs. One full run is 6 simulated market days with 10 negotiations a day.

## Where the data is

- [`ledger/sessions.csv`](ledger/sessions.csv): build cost, one row per coding session
- [`ledger/runs.csv`](ledger/runs.csv): run cost, one row per simulation run
- [`ledger/data/`](ledger/data): the raw AI Gateway report behind every row
- [`showcase/ledger.json`](showcase/ledger.json): all of it in one file, the data the cost report is built from

Every number comes from AI Gateway's reports or Vercel's metrics. None were typed in by hand. The sections below walk through each file.

## Privacy

The repository has no personal data about students or HBS staff. The user id sent with each model call is a placeholder (`student-<pass>`), not a real person. The business data inside the simulations (vendors, menus, prices, customers) is made up, and so are the customer names in transcripts and screenshots. The cost figures are real amounts billed through AI Gateway.

Every app model call was sent with zero data retention on (`zeroDataRetention: true`), so AI Gateway routed it only to providers that don't keep prompts or outputs. The repository holds no API keys or tokens.

## What's in this repo

| Path | What it is |
| --- | --- |
| [`docs/hbs-project-prompt.md`](docs/hbs-project-prompt.md) | HBS's write-up of the example project |
| [`docs/oneshot-brief.md`](docs/oneshot-brief.md), [`docs/oneshot-brief-neon.md`](docs/oneshot-brief-neon.md) | The brief the Astra and the Neon sessions were given, edited for sharing |
| [`passes/`](passes) | The full code of each project, with its own notes (business plan, spec, status) under `passes/<pass>/notes/` |
| [`ledger/`](ledger) | The cost ledger, described below |
| [`showcase/`](showcase) | The one-page cost report site and its data |
| [`scripts/showcase-data.mjs`](scripts/showcase-data.mjs) | Rebuilds `showcase/ledger.json` from the ledger, offline |

## The three builds

Each build, called a pass, made the same project independently, in its own folder, from the same write-up. No pass saw another's code or plans. Every model call, from the coding tool and from the app's agents, went through Vercel AI Gateway.

| Pass | Model (builds it, and runs the app's agents) | How it was built | Simulation runs | Demo |
| --- | --- | --- | --- | --- |
| `opus` | Claude Opus 5.5 | In phases (ideation, planning, building), each in its own Claude Code session | Local test runs, two of them full runs | https://hbs-poc-opus.vercel.app |
| `astra` | GPT-6.3 Astra | One prompt and one session, like a baseline student | Local test runs and 1 production run | https://hbs-poc-astra.vercel.app |
| `neon` | Gemini 4 Neon | One session, working as a power user: tests and CI, a pull request and a deploy per change | Local test runs and 8 production runs, with instruction edits between them | https://hbs-poc-neon.vercel.app |

Opus was finished as built: it was deployed, and its run cost comes from its two full local runs, `dev-3` and `dev-6`.

The demos are password protected; ask your Vercel contact for the password. [`passes/README.md`](passes/README.md) lists the commit each copy of the code comes from.

## The ledger

### `ledger/sessions.csv`: build cost, one row per Claude Code session

What the coding agent spent while building. Every request a session sent to AI Gateway carried tags for its pass, phase and session, and the row was pulled from the Gateway report by those tags.

| Column | Meaning |
| --- | --- |
| `pass`, `phase`, `session_no` | Which build and step. Phases are `ideation`, `planning` and `building`, or `oneshot` for the single-session builds. |
| `session_id`, `date` | Claude Code's session id, and the start date |
| `model` | The model or models that served the session, as AI Gateway ids. Claude Code also sends some requests to a second Claude model in the background, so a session can list two. |
| `input_tokens`, `output_tokens`, `reasoning_tokens`, `cache_read_tokens`, `cache_write_tokens` | Token counts from the Gateway report |
| `est_cost_usd` | What AI Gateway charged for the session |
| `cost_source` | `ai-gateway` (billed, from the report), or `ccusage` (Claude Code's own estimate, used only if the tags never reached the Gateway) |
| `deploys` | Vercel deploys the session triggered |
| `what_was_built` | Two or three sentences on what came out of the session |

The Opus building session shared its Gateway tag with later setup work in the same Claude Code process. Its row is its share of that tag; [`ledger/data/opus-session-3-split-2026-12-18.json`](ledger/data/opus-session-3-split-2026-12-18.json) shows the split.

### `ledger/runs.csv`: run cost, one row per simulation run

What the app's own agents spent. One full run is 6 simulated market days with 10 negotiations a day, each up to 5 turns: about 600 model calls at most.

| Column | Meaning |
| --- | --- |
| `pass` | Which build |
| `run` | `dev-N` is a local test run made during the build, so it counts toward build cost. `1`, `2`, … are production runs. |
| `date`, `instructions_version` | When, and which version of the agents' instructions it used (`v1`, `v2`, …) |
| `model_calls`, `input_tokens`, `output_tokens`, `reasoning_tokens`, `cost_usd` | From the AI Gateway report, filtered to that run's tag |
| `function_invocations`, `function_duration_s`, `errors` | Vercel Functions usage during a production run's time window. Local runs leave these blank. |
| `notes` | What the run was for, and anything that went wrong |

A row whose notes say "logged after the fact from the Gateway report" was added later, from the same report, rather than by the session that made the run.

### `ledger/data/`: the raw data behind every row

- `<pass>-session-<n>-<date>.json`: the AI Gateway report for a session
- `<pass>-run-<id>-<date>.json`: the AI Gateway report for a run
- `astra-functions-1-*.json`: Vercel metrics for the time window of Astra's production run
- `opus-session-3-split-2026-12-18.json`: the split of the Opus building session's tag, described above
- `opus-screens/`: screenshots of the Opus app. `budget-screen-SIMULATED-402.png` shows the app's "Budget reached" screen with a 402 simulated in a browser test, not a real budget stop.

When a run or session has two files from two pulls, the later one is behind the row.

### Reading the numbers

- **Build cost vs. run cost:** a student on a Claude or ChatGPT subscription doesn't pay build tokens through HBS. What HBS meters per student is run cost plus Vercel usage. The ledger keeps the two apart so either can be modeled.
- **Local runs:** `dev-N` runs were made while building, so they count as build cost. Where a pass has no production run, as with Opus, its full local runs stand in for run cost.
- **Gateway vs. estimates:** the AI Gateway figures are what was billed. Claude Code's own estimates come out lower, mostly because they count cache writes differently. This repo uses the Gateway figure.
- **Calls per run:** the write-up estimates about 600 model calls per full run. Real full runs made about 250 to 360, because most negotiations end before the fifth turn. No app caps its calls.

## Method

- **Source of every cost:** the AI Gateway report (`/v1/report`), filtered by the tags on each request: `hbs-poc`, `pass-<pass>`, `phase-<phase>` and `session-<pass>-<n>` on coding sessions, and `run-<id>`, `agent-<role>` and `env-<env>` on the app's calls. Gateway bills at list prices; the passes ran from December 16 to 18, 2026.
- **Zero data retention** on every app model call, as described under Privacy.
- **No call caps:** each app makes as many model calls as a run needs, and the ledger records the real count.
- **Independent passes:** each pass started in an empty folder from the same write-up and never read another pass's code, specs or prompts.
- **Function columns** come from Vercel's metrics for each production run's time window.
- **Rules cited in the notes:** the passes' notes and briefs sometimes cite the build workspace's project rules file (`CLAUDE.md`, with numbered rules) or its session launcher (`hbs`). Neither is in this repo. The rules they cite are: rule 2, no call caps; rule 3, passes are independent; rule 4, every app model call goes through AI Gateway with zero data retention; rule 5, keys never appear in code, logs or the repo.

## The cost report site

[`showcase/`](showcase) holds the one-page cost report and its data. [`showcase/README.md`](showcase/README.md) says how to run it and how to refresh the numbers.
