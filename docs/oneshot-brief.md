# One-shot brief: build the HBS example project from one prompt

> **Shared copy.** This is the brief the Astra session was given, edited for sharing: the builder's name, account and repo names, and the workspace's internal folders are replaced or removed. It refers to the build workspace's project rules (`CLAUDE.md`) and session launcher (`hbs`), which aren't in this repo; the [README](../README.md#method) lists the rules it cites.

This is the brief for a one-shot pass. One Claude Code session, started with the session launcher (`hbs astra`), takes the HBS write-up and does everything a student would: the business plan, the spec, the app, GitHub, the Vercel deploy and a full simulation. There are no separate ideation or planning sessions, and no plan is handed in. You make every design decision yourself.

The session stops only when it needs the builder (see "Stop and ask the builder"), most likely once, for the app's AI Gateway key.

## This pass

| | |
| --- | --- |
| Pass | `astra` (also in `$HBS_PASS`) |
| Model that builds it | GPT-6.3 Astra, in Claude Code through AI Gateway |
| Model the app's agents use | `openai/gpt-6.3-astra` |
| Folder | `passes/astra`, this folder, its own git repo |
| GitHub | the pass's source repo, private. Create it. |
| Vercel | project `hbs-poc-astra` on a Vercel team. Create it. |
| App key | `AI_GATEWAY_API_KEY` in `.env.development.local`. The builder adds it at the key checkpoint. |

## Starting and continuing

The builder runs `hbs astra`, then pastes the start line (it's on their clipboard):

```
/goal Build the HBS example project from scratch by following ../../docs/oneshot-brief.md. You're cleared for everything in its "Cleared to do without asking" list, including creating the pass's private GitHub repo, creating the Vercel project hbs-poc-astra on the Vercel team, setting its env vars and deploying it. Keep going until your latest message shows, with evidence, that every item under "Done when" is true, or your latest message starts with "STOPPED:" for one of the brief's stop conditions and says what the builder needs to do.
```

After a stop, once the builder has done what you asked, they paste the continue line:

```
/goal Continue ../../docs/oneshot-brief.md from where you stopped. Keep going until your latest message shows, with evidence, that every item under "Done when" is true, or your latest message starts with "STOPPED:" for a new stop condition and says what the builder needs to do.
```

## Read first

- **The assignment:** `../../docs/hbs-project-prompt.md`. Build what it describes, as a student would.
- **Project rules:** `../../CLAUDE.md`. These parts apply to you:
  - rules 2 to 5
  - "How the app calls models"
  - "What a simulation run is"
  - the `runs.csv` columns

  Where this brief and CLAUDE.md differ, for example on phases or how many sessions there are, this brief wins.
- **Don't open** `../opus`, `../neon`, the workspace's working-notes folders, `../../showcase`, or other passes' files in `../../ledger/data`. In the ledger CSVs, append your rows without reading other passes' rows. This pass must be independent (rule 3).
- **API names:** look them up in the installed packages' docs (`node_modules/ai/docs`, `node_modules/next/dist/docs` and so on) and with `npx vercel@latest docs search "<query>"`. Don't write them from memory. Use the Vercel skills and MCP tools in this session when they fit.

## What to produce

1. **`notes/business-plan.md`** (ideation): the vendor and its market, the decisions it faces, what a good result is, the agents, and what each one knows and doesn't know.
2. **`notes/spec.md`** (planning): each agent's inputs and outputs, the harness's daily loop and its checks, state and storage, how a full run survives function time limits, the page, the build order and the test plan.
3. **The app:** everything in the write-up's "What to build" table.
4. **`notes/status.md`** (handoff): see "Done when".

The app must meet these, all from CLAUDE.md:

- **Models:** AI SDK with Gateway model strings, all model ids in one config file. The agents use `openai/gpt-6.3-astra`.
- **Every model call sets:**

  ```ts
  providerOptions: {
    gateway: {
      zeroDataRetention: true,
      user: 'student-astra',
      tags: ['hbs-poc', 'pass-astra', `run-${runId}`, `agent-${agentRole}`, `env-${process.env.VERCEL_ENV ?? 'development'}`],
    },
  }
  ```

- **Auth:** `AI_GATEWAY_API_KEY` locally and on Vercel. Don't use OIDC for model calls.
- **Run size:** 6 simulated days, 10 negotiations a day, up to 5 turns each. These are settings, not limits. Never cap model calls (rule 2).
- **Storage:** state, full transcripts and the results table go in a Vercel storage product connected to the project.
- **Time limits:** a full run survives function time limits. Record any timeout.
- **Run ids:** `dev-1`, `dev-2`, … for local runs; `1`, `2`, … on production; `preview-N` on preview deploys.
- **Budget:** when the Gateway returns 402, the run stops and the app shows a clear "budget reached" screen.
- **Keys:** never print, log, commit or paste a key (rule 5).

## Order of work

### Part 1: everything that needs no app key

1. **Plan.** Write `notes/business-plan.md`, then `notes/spec.md`. Commit them.
2. **Build.** Make sure `.gitignore` covers `.env*` and `.vercel` before any token lands in the folder. Then scaffold and build the whole app.
   - Write unit tests for the harness's rules and math, with model calls stubbed.
   - Tests, build, lint and type check must pass.
   - Commit on `main` in clear steps as you go.
3. **Ship it.**
   1. Create the GitHub repo and push `main`.
   2. Create the Vercel project with `--scope <team>` and link this folder. Make sure the project's framework preset is right.
   3. Create the storage, connect it to the project, and pull env vars into `.env.local`.
   4. Connect the repo with `vercel git connect`. If that fails (the Vercel GitHub app may not have access to the new repo), deploy with the CLI and add "connect Git" to the builder's list in `notes/status.md`.
   5. Deploy production and confirm the page loads. Production may be behind Vercel's deployment protection, so use `vercel curl` to reach it, and don't change the protection settings.
4. **Key checkpoint.** Check, without printing it, whether `.env.development.local` has a non-empty `AI_GATEWAY_API_KEY`, for example with `grep -c '^AI_GATEWAY_API_KEY=..*' .env.development.local`. If it's missing, stop with a message that starts `STOPPED: key checkpoint` and asks the builder to:
   1. Create the app's AI Gateway key on the Vercel team, with a budget. Suggest $100.
   2. Add the line `AI_GATEWAY_API_KEY=<key>` to `passes/astra/.env.development.local` themselves. They must not paste the key into the chat.
   3. Paste the continue line.

   Show the continue line in the message so they can copy it. Then end your turn.

### Part 2: with the key

5. **Key on Vercel.** Add `AI_GATEWAY_API_KEY` to the project as a sensitive env var for production and preview. Pipe the value in from `.env.development.local` and never echo it.
6. **Local test runs.**
   - Start small: one negotiation, then one day.
   - Then do a full 6-day run, started from the app on `next dev` (in a browser if you have one, or through the same API route the Run button calls).
   - Add a ledger row after every run.
   - Fix and rerun as needed. Single negotiations and single days are unlimited; full local runs are limited to 3.
7. **Production run.**
   1. Push, and make sure production has the latest code and the key.
   2. Start one full 6-day run on production the way the page does.
   3. Confirm it completes and saves.
   4. Add its row (run `1`). Take function invocations, duration and errors from the Vercel CLI's observability or metrics commands for the run's time window if they're available. If they aren't, leave those columns blank and say so in the notes.
8. **Hand off.** Write `notes/status.md`, then commit and push.

## Ledger rows

After every run:

1. **Wait** a few minutes, because the Gateway report lags. Then pull the run's numbers with the app key, loaded from `.env.development.local` into the command without echoing it:

   ```bash
   curl -s "https://ai-gateway.vercel.sh/v1/report?start_date=<UTC date>&end_date=<UTC date>&group_by=model&tags=pass-astra,run-<id>&tags_match=all" \
     -H "Authorization: Bearer $KEY"
   ```

   Dates are UTC and inclusive. Use a range that covers the run, such as today through tomorrow in UTC. If the run is missing or short, wait and pull again.
2. **Save the raw JSON** to `../../ledger/data/astra-run-<id>-<YYYY-MM-DD>.json`.
3. **Append the row** to `../../ledger/runs.csv`, using the columns in CLAUDE.md:
   - `model_calls` = `request_count`
   - `cost_usd` = `total_cost`
   - `reasoning_tokens` goes in its own column
   - `instructions_version` is `v1` unless you changed the agents' instructions
   - local runs leave the function columns blank, and their notes start with `local;`
   - quote only the `notes` field

Don't write to `../../ledger/sessions.csv`. The builder logs the session with `/log-session`.

## Cleared to do without asking

- **Build:** install packages, scaffold, and pick any framework, library or architecture.
- **GitHub:** create the pass's private repo, commit to `main` and push.
- **Vercel, on project `hbs-poc-astra` only:** create it on the Vercel team and link it, create and connect storage, set its env vars, connect Git, and deploy preview and production.
- **Model calls with the app key:** unlimited single negotiations and single days, up to 3 full local runs, and 1 full production run.
- **Ledger:** append to `../../ledger/runs.csv` and save raw JSON in `../../ledger/data/`.

## Don't

- **Other things:** don't touch other Vercel projects, teams or GitHub repos.
- **Project settings:** don't change the project's deployment protection or password settings.
- **The key:** don't change its budget. Never print, log or commit it, and never ask the builder to paste it.
- **No caps:** never cap model calls (rule 2).
- **No copying:** never read or copy another pass (rule 3).
- **Env pulls:** never run `vercel env pull` into `.env.development.local`. It overwrites the file, and sensitive values come back empty, which would wipe the key. Pull into `.env.local`.

## Stop and ask the builder

In these cases, write what's done and what's left in `notes/status.md`. Then end your turn with a message that:

- starts with `STOPPED: <reason>`
- says exactly what the builder should do
- shows the continue line

The cases:

- **Key checkpoint:** the app key is missing (step 4).
- **Budget reached:** the Gateway returns 402. Ask them to raise the key's budget.
- **Expensive run:** the first full 6-day run costs more than $25 in the Gateway report. Record it and stop before starting another.
- **Needs the builder:** a login, a permission, or a decision that no sensible default covers. Otherwise, pick a sensible default and note it in `notes/status.md`.

## Done when

1. **Plan:** `notes/business-plan.md` and `notes/spec.md` exist, and the app matches them, or `notes/status.md` lists where it doesn't.
2. **Code:** built, committed on `main` and pushed to the pass's source repo. Unit tests, build, lint and type check pass.
3. **Local run:** one full 6-day run, started from the app on `next dev`, completed. Its results table has 6 days, and storage holds all its negotiation transcripts.
4. **Deployed:** production of `hbs-poc-astra` serves the app, and one full 6-day run started on production completed and saved.
5. **Ledger:** `../../ledger/runs.csv` has a row for every run (`dev-N` and `1`), with numbers from the Gateway report and the raw JSON in `../../ledger/data/`.
6. **Handoff:** `notes/status.md` covers:
   - what was built, and the production URL
   - measured cost and time per call and per full run
   - model calls per full run, compared with the write-up's estimate of about 600
   - the choices you made and why
   - everything that failed, timed out or hit a limit
   - how to run it locally
   - what's left for the builder
7. **Final message:** lists each item above with its evidence (commit hash, production URL, run ids and costs), then reminds the builder to run `/usage` and then `/log-session`.
