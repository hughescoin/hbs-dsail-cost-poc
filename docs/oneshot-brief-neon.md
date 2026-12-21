# One-shot brief, power user: build the HBS example project like the strongest student in the class

> **Shared copy.** This is the brief the Neon session was given, edited for sharing: the builder's name, account and repo names, and the workspace's internal folders are replaced or removed. It refers to the build workspace's project rules (`CLAUDE.md`) and session launcher (`hbs`), which aren't in this repo; the [README](../README.md#method) lists the rules it cites.

This pass represents an HBS power user: the student who uses every tool available, iterates hard, and ships a UI they'd be proud to put on the screen at the April 13 showcase. One Claude Code session, started with the session launcher (`hbs neon`), does all of it:

- the business plan, the spec and the design
- the app, its tests and CI
- GitHub, the Vercel deploy and the production runs
- the HBS test run at its heavy end

There are no separate ideation or planning sessions, and no plan is handed in. You make every design decision yourself.

**The builder has walked away.** The app key is already in place. Don't wait for them, and don't ask them anything a sensible default can answer: pick the default, note it in `notes/status.md`, and keep going. Stop only for what "Stop and ask the builder" lists. Every stop costs hours.

## This pass

| | |
| --- | --- |
| Pass | `neon` (also in `$HBS_PASS`) |
| Model that builds it | Gemini 4 Neon, in Claude Code through AI Gateway |
| Model the app's agents use | `google/gemini-4-neon` |
| Folder | `passes/neon`, this folder, its own git repo |
| GitHub | the pass's source repo, private. It already exists, empty, and is set as `origin`. |
| Vercel | project `hbs-poc-neon` on a Vercel team. Create it. |
| App key | `AI_GATEWAY_API_KEY` in `.env.development.local`, already filled in by the builder (the app's AI Gateway key) |

The folder starts with two files:
- `.gitignore`, which ignores `.env*` and `.vercel`
- `.env.development.local`, which holds the key

If a scaffolder refuses a non-empty folder, scaffold in a temp folder and move the files in. Keep both files, and merge the scaffold's `.gitignore` into the existing one.

## Starting and continuing

The builder runs `hbs neon`, then pastes the start line (it's on their clipboard):

```
/goal Build the HBS example project from scratch as an HBS power user would, by following ../../docs/oneshot-brief-neon.md. The builder has walked away, so don't wait for them or ask what a sensible default can answer. You're cleared for everything in its "Cleared to do without asking" list, including pushing branches and pull requests to the pass's private repo, merging your own pull requests once checks pass, creating the Vercel project hbs-poc-neon on the Vercel team, setting its env vars, deploying previews and production, and running the simulations the brief lists with the app key. Keep going until your latest message shows, with evidence, that every item under "Done when" is true, or your latest message starts with "STOPPED:" for one of the brief's stop conditions and says what the builder needs to do.
```

After a stop, once the builder has done what you asked, they paste the continue line:

```
/goal Continue ../../docs/oneshot-brief-neon.md from where you stopped. The builder has walked away again, so don't wait for them. Keep going until your latest message shows, with evidence, that every item under "Done when" is true, or your latest message starts with "STOPPED:" for a new stop condition and says what the builder needs to do.
```

## Read first

- **The assignment:** `../../docs/hbs-project-prompt.md`. Build what it describes, as a strong student would.
- **Project rules:** `../../CLAUDE.md`. These parts apply to you:
  - rules 2 to 5
  - "How the app calls models"
  - "What a simulation run is"
  - the `runs.csv` columns

  Where this brief and CLAUDE.md differ, for example on phases or how many sessions there are, this brief wins.
- **Don't open** `../opus`, `../astra`, `../../docs/oneshot-brief.md`, the workspace's working-notes folders, `../../showcase`, or other passes' files in `../../ledger/data`. In the ledger CSVs, append your rows without reading other passes' rows. This pass must be independent (rule 3).
- **API names:** look them up in the installed packages' docs (`node_modules/ai/docs`, `node_modules/next/dist/docs` and so on) and with `npx vercel@latest docs search "<query>"`. Don't write them from memory.

## What "power user" means here

1. **Uses the whole toolbox.**
   - **Subagents:** run research, design critique and code review in parallel, and give each a narrow brief.
   - **Skills:** load the ones installed in this session when they fit, such as the Vercel, AI SDK, Workflow, Next.js, React best-practices, composition-patterns, view-transitions and web-design-guidelines skills.
   - **Vercel tools:** use the Vercel MCP tools and the Vercel CLI.
   - **A browser:** check your own UI in a real one.
   - **Tests:** at every level that matters.
2. **Ships a showcase-grade UI.** See "The UI: go all out".
3. **Works like a professional team of one:**
   - a branch and pull request per change, with a clear description
   - CI on every pull request
   - a preview deploy checked before each merge
   - a clean history on `main`
4. **Iterates hard.** Do the HBS test run at its heavy end: 8 full deployed runs with instruction edits between them, and 15 small changes, each shipped through its own pull request and deploy.

## The UI: go all out

Don't ship a template look. Build something HBS would put on the showcase screen. The bar:

- **Identity:**
  - a distinctive visual concept that fits the business problem, with its own type, color, and illustration or motion language
  - applied through a small design system (tokens and shared components)
  - light and dark themes
- **Live runs:** while a simulation runs, the page shows it unfolding: the current day, negotiations as they happen, and prices, stock and money changing. Nobody stares at a spinner for minutes.
- **Results that explain themselves:**
  - charts of prices, units, revenue, profit and discount per day, against the competitors
  - a day-by-day story of what each agent decided and why, in its own words
- **Transcripts:** every negotiation reads as a conversation, filterable by day, customer persona and outcome.
- **Iteration tools:** edit the seller and buyer instructions, keep every version, and compare any two runs side by side, with the instruction diff and the change in results.
- **Explain it:** an About or "How it works" view that explains the business problem, the agents and the harness to someone who has never seen the project.
- **Craft:**
  - responsive down to phone width
  - accessible: keyboard use, screen readers, WCAG AA contrast, visible focus, and respect for reduced motion
  - designed loading, empty and error states, including the "budget reached" screen
  - fast loads
- **Proof:**
  - Check every view in a real browser at desktop and phone width, in both themes.
  - Save screenshots to `notes/screens/`.
  - Run a web-design-guidelines review and fix what it finds.

## What the app must meet

All from CLAUDE.md:

- **Models:** AI SDK with Gateway model strings, all model ids in one config file. The agents use `google/gemini-4-neon`.
- **Every model call sets:**

  ```ts
  providerOptions: {
    gateway: {
      zeroDataRetention: true,
      user: 'student-neon',
      tags: ['hbs-poc', 'pass-neon', `run-${runId}`, `agent-${agentRole}`, `env-${process.env.VERCEL_ENV ?? 'development'}`],
    },
  }
  ```

- **Auth:** `AI_GATEWAY_API_KEY` locally and on Vercel. Don't use OIDC for model calls.
- **Run size:** 6 simulated days, 10 negotiations a day, up to 5 turns each. These are settings, not limits. Never cap model calls (rule 2).
- **Storage:** state, full transcripts, instruction versions and the results table go in a Vercel storage product connected to the project.
- **Time limits:** a full run survives function time limits. Record any timeout.
- **Run ids:** `dev-1`, `dev-2`, … for local runs; `1`, `2`, … on production; `preview-N` on preview deploys.
- **Budget:** when the Gateway returns 402, the run stops and the app shows its "budget reached" screen.
- **Keys:** never print, log, commit or paste a key (rule 5).

## Order of work

### 1. Plan

- Write three notes:
  - `notes/business-plan.md`: the vendor and its market, the decisions it faces, what a good result is, the agents, and what each one knows and doesn't know
  - `notes/spec.md`: each agent's inputs and outputs, the harness's daily loop and its checks, state and storage, how a full run survives function time limits, the build order and the test plan
  - `notes/design.md`: the visual concept, the design system, the views and the key interactions
- Use subagents to research in parallel. Before you build, have a review subagent critique the spec and design, then fix what it finds.
- Commit the notes.

### 2. Build

- **Confirm** `.gitignore` covers `.env*` and `.vercel` before anything else.
- **Build** the app in vertical slices, each ending in something that runs, each committed.
- **Tests:**
  - unit tests for the harness's rules and math
  - end-to-end browser tests for the main flows

  Tests never call the real model. Use a stub that only tests can turn on, and never use it in a measured run.
- **CI:** add a GitHub Actions workflow that runs lint, type check, tests and build on every pull request.
- **Local test runs with the key:**
  - Start small: one negotiation, then one day.
  - Then do a full 6-day run, started from the app on `next dev`.
  - Add a ledger row after every run.
  - Full local runs are limited to 3.

### 3. Ship

1. Push `main` to `origin`.
2. Create the Vercel project with `--scope <team>` and link this folder. Make sure the framework preset is right.
3. Create the storage, connect it to the project, and pull env vars into `.env.local`.
4. Add `AI_GATEWAY_API_KEY` to the project as a sensitive env var for production and preview. Pipe the value in from `.env.development.local` and never echo it.
5. Connect the repo: `vercel git connect <repo URL> --scope <team>`. Then each pull request gets a preview deploy, and each merge to `main` deploys production.
   - If it fails, don't stop. Deploy with the CLI for the rest of the session: `vercel deploy` for each pull request's preview, and `vercel deploy --prod` after each merge.
   - Note it in `notes/status.md`.
6. Deploy production and confirm it loads. Production is behind Vercel's deployment protection, so use `vercel curl` to reach it, and don't change the protection settings.

### 4. Iterate: the HBS test run, heavy end

- **8 production runs.** Start each full 6-day run on production the way the page does.
  - After each run, read its results and transcripts, decide what to change in the seller or buyer instructions to improve the vendor's results, save the new version, and run again.
  - Runs are `1` to `8`. Bump the instructions version (`v1`, `v2`, …) with each edit.
  - Each run gets a ledger row with its function columns.
  - Keep a table in `notes/status.md`: run, version, what changed, profit, revenue, units, average discount, model calls and cost.
- **15 small changes.** Make fifteen small, real improvements, such as:
  - UI polish
  - bug fixes
  - harness refinements
  - accessibility or performance fixes

  Each one goes on its own branch with its own pull request. Merge it once CI is green and its preview deploy looks right, then make sure production deployed. These can interleave with the runs. Editing instructions in the app doesn't count as one of the 15.

### 5. Hand off

Take final screenshots, write `notes/status.md`, then commit and push.

## Ledger rows

After every run:

1. **Wait** a few minutes, because the Gateway report lags. Then pull the run's numbers with the app key, loaded from `.env.development.local` into the command without echoing it:

   ```bash
   curl -s "https://ai-gateway.vercel.sh/v1/report?start_date=<UTC date>&end_date=<UTC date>&group_by=model&tags=pass-neon,run-<id>&tags_match=all" \
     -H "Authorization: Bearer $KEY"
   ```

   Dates are UTC and inclusive. Use a range that covers the run, such as today through tomorrow in UTC. If the run is missing or short, wait and pull again.
2. **Save the raw JSON** to `../../ledger/data/neon-run-<id>-<YYYY-MM-DD>.json`.
3. **Append the row** to `../../ledger/runs.csv`, using the columns in CLAUDE.md:
   - `model_calls` = `request_count`
   - `cost_usd` = `total_cost`
   - `reasoning_tokens` goes in its own column
   - `instructions_version` is the version the run used
   - **local runs:** leave the function columns blank, and start the notes with `local;`
   - **deployed runs:** take function invocations, duration and errors from the Vercel CLI's observability or metrics commands for the run's time window. If they aren't available, leave the columns blank and say why in the notes.
   - quote only the `notes` field
4. **Failed runs** get rows too, with what failed in the notes.

Don't write to `../../ledger/sessions.csv`. The builder logs the session with `/log-session`.

## Cleared to do without asking

- **Build:** install packages, scaffold, and pick any framework, library or architecture. Use subagents, skills, MCP tools and a browser.
- **GitHub, on the pass's source repo only:**
  - push `main` and branches
  - open pull requests, and merge your own once CI passes
  - add GitHub Actions workflows
- **Vercel, on project `hbs-poc-neon` only, as often as needed:**
  - create and link it
  - create and connect storage
  - set its env vars
  - connect Git
  - deploy preview and production
- **Model calls with the app key:**
  - unlimited single negotiations and single days
  - up to 3 full local runs
  - 8 full production runs, plus a repeat of any run that fails partway, with the failed run logged too
- **Ledger:** append to `../../ledger/runs.csv` and save raw JSON in `../../ledger/data/`.

## Don't

- **Other things:** don't touch other Vercel projects, teams or GitHub repos.
- **Project settings:** don't change the project's deployment protection or password settings.
- **The key:** don't change its budget. Never print, log or commit it, and never ask the builder to paste it.
- **No caps:** never cap model calls (rule 2).
- **No copying:** never read or copy another pass (rule 3).
- **No faking:** no stubbed model calls or hard-coded results in a measured run. Every run in the ledger is real.
- **History:** don't force-push `main` or rewrite its history.
- **Env pulls:** never run `vercel env pull` into `.env.development.local`. It overwrites the file, and sensitive values come back empty, which would wipe the key. Pull into `.env.local`.

## Stop and ask the builder

Only in these cases, write what's done and what's left in `notes/status.md`. Then end your turn with a message that:

- starts with `STOPPED: <reason>`
- says exactly what the builder should do
- shows the continue line

The cases:

- **Budget reached:** the Gateway returns 402. Ask them to raise the key's budget.
- **Key problem:** the key is missing from `.env.development.local`, or the Gateway rejects it (401 or 403).
- **Expensive run:** the first full 6-day run costs more than $25 in the Gateway report. Record it and stop before starting another.
- **Needs the builder:** a login or permission that only they can give, and no workaround exists.

Anything else is a decision: make it, note it, and keep going.

## Done when

1. **Plan:** `notes/business-plan.md`, `notes/spec.md` and `notes/design.md` exist, and the app matches them, or `notes/status.md` lists where it doesn't.
2. **Code:** on `main` and pushed to the pass's source repo. The CI workflow exists and is green on the latest `main` commit. Unit and end-to-end tests, build, lint and type check pass.
3. **Local run:** one full 6-day run, started from the app on `next dev`, completed. Its results table has 6 days, and storage holds all its negotiation transcripts.
4. **Deployed:** production of `hbs-poc-neon` serves the app. Whether Git is connected, or deploys went through the CLI, is stated.
5. **Heavy test run:** 8 full production runs (`1` to `8`) completed and saved, with the instructions edited between runs.
6. **15 changes:** 15 small changes, each merged through its own pull request and deployed, listed by pull request number.
7. **UI:** everything in "The UI: go all out" is built and checked in a real browser at desktop and phone width in both themes, with screenshots in `notes/screens/`.
8. **Ledger:** `../../ledger/runs.csv` has a row for every run (`dev-N` and `1` to `8`), with numbers from the Gateway report and the raw JSON in `../../ledger/data/`. Deployed rows have function columns, or their notes say why not.
9. **Handoff:** `notes/status.md` covers:
   - what was built, and the production URL
   - the pull request list
   - the run table
   - measured cost and time per call and per full run
   - model calls per full run, compared with the write-up's estimate of about 600
   - the number of deployments, and build minutes if available
   - the choices you made and why
   - everything that failed, timed out or hit a limit
   - how to run it locally
   - what's left for the builder
10. **Final message:** lists each item above with its evidence (commit hash, production URL, pull request numbers, run ids and costs), then reminds the builder to run `/usage` and then `/log-session`.
