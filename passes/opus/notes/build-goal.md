# Build goal: opus pass, building phase

Start the building session (pass `opus`, phase `building`), then run:

```
/goal Build the app in notes/spec.md by following notes/build-goal.md, until every item under "Done when" is true.
```

## Read first

- **Spec:** `notes/spec.md` is the spec, and `notes/ideation.md` is background.
- **Precedence:** where they disagree with `../../CLAUDE.md`, this file and spec decision 11 win. That covers the repo, the Vercel team, the Gateway key, and not using OIDC.
- **API names:** look them up in `node_modules/ai/docs`, `node_modules/workflow/docs` and `npx vercel@latest docs search "<query>"`. Don't write them from memory.
- **Theme image:** `notes/theme-reference.png` is a mood reference only. Draw all art fresh.

## Work

Build slices 1 to 6 of the spec, in order. Each slice ends with something that runs. Commit each slice on `main` with a clear message before starting the next.

## Cleared to do without asking

- **Setup:** install npm packages and scaffold the Next.js app. The folder isn't empty, so scaffold in a temp folder, move the files in, and merge the scaffold's `.gitignore` with the existing one.
- **Test runs:** make model calls with the `AI_GATEWAY_API_KEY` in `.env.development.local`. Run single conversations and single days as often as needed, and up to 3 full 6-day local runs.
- **Slice 4 setup:**
  - Create the Vercel project `hbs-poc-opus` on a Vercel team and link this folder to it.
  - Create a private Blob store connected to the project, then run `vercel env pull`.
- **Ledger:** after every dev run, add its row to `../../ledger/runs.csv`. If the file is missing, create it with the header from CLAUDE.md. Pull the numbers from the Gateway report with the same key, filtered to `tags=pass-opus,run-dev-N&tags_match=all`. Requests take a few minutes to show up, so wait and pull again if a run is missing. Save the raw JSON in `../../ledger/data/`. Leave the function columns blank and put "local" in the notes.
- **Commits:** commit to `main`.

## Don't

- **No deploys:** don't push to GitHub, deploy, or set Vercel env vars. The Blob store adding its own token when it's connected is fine. The builder does slice 7.
- **No keys in the open:** never print, log or commit a key. Load the key from `.env.development.local` into commands without echoing it.
- **No caps:** don't cap model calls (rule 2), and don't touch the key's budget.
- **No copying:** don't copy anything from another pass (rule 3).

## Stop and leave a note when

- **Budget reached:** Gateway returns 402. Stop, write what's done and what's left in `notes/build-status.md`, and wait.
- **Expensive first run:** the first full local run costs more than $10 in the Gateway report. Record it and stop before running another.
- **Needs the builder:** something needs a login, a permission, or a decision the spec doesn't cover and no sensible default fits. Otherwise, pick a sensible default and note it.

## Done when

1. **Code:** slices 1 to 6 are built and committed on `main`, and nothing is pushed.
2. **Full run:** one full 6-day simulation, started through the app on `next dev`, completes. Its record says done, the results table has 6 days, and Blob holds the 6 day files and 60 transcripts.
3. **Checks pass:** the unit tests for settlement, walk-ups and books, `npm run build`, lint and type checks.
4. **Look:** the Simulator and About tabs and the pixel theme work, checked in a real browser at desktop and phone width.
5. **Passcode flag:** `RUN_PASSCODE_REQUIRED` is off, and it has been tested both ways locally.
6. **Ledger:** `../../ledger/runs.csv` has a row for every dev run, with real numbers from the Gateway report.
7. **Handoff:** `notes/build-status.md` covers:
   - what was built
   - measured seconds and cost per call and per full run, compared with the spec's estimate
   - the defaults you picked
   - known issues
   - how to start the app locally
   - the slice-7 checklist for the builder: set `AI_GATEWAY_API_KEY`, `RUN_PASSCODE` and `RUN_PASSCODE_REQUIRED=true` on the project, then push `main`

Then remind the builder to run `/usage` and `/log-session`.
