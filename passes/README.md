# Pass code

Each folder is a full copy of one pass's code: the tracked files of that pass's own repository (private) at the commit below. All three built the same project, the HBS example in [`../docs/hbs-project-prompt.md`](../docs/hbs-project-prompt.md), independently from the same write-up.

| Folder | Model that built it, in Claude Code | Model the app's agents use | How it was built | Commit |
| --- | --- | --- | --- | --- |
| [`opus/`](opus) | Claude Opus 5.5 | `anthropic/claude-opus-5.5` | In phases: ideation, planning, building | `5da8168`, 2026-12-16 |
| [`astra/`](astra) | GPT-6.3 Astra | `openai/gpt-6.3-astra` | One session from one prompt | `53996ba`, 2026-12-17 |
| [`neon/`](neon) | Gemini 4 Neon | `google/gemini-4-neon` | One session, working as a power user | `1a2a313`, 2026-12-18 |

Each pass's own notes are under `<pass>/notes/`:

- **opus:** `ideation.md`, `spec.md`, `build-goal.md` (the building session's goal) and `build-status.md` (its handoff). Opus was finished as built: it was deployed, with no production run, so its run cost comes from its two full local runs (`dev-3` and `dev-6`).
- **astra:** `business-plan.md`, `spec.md` and `status.md` (the handoff, with measured costs)
- **neon:** `business-plan.md`, `spec.md`, `design.md`, `status.md` (the handoff, with the run table and pull request list) and `screens/` (screenshots)

Each app's own README or notes say how to run it locally. It needs its own AI Gateway key and storage, which aren't included.

To check a copy, run `npm ci`, then `npm run typecheck` and `npm test`, in its folder. In `opus/`, run `npx next typegen` before the typecheck: its typecheck uses the route and layout types that Next.js generates into `.next/types`, which aren't committed. (Astra's typecheck script runs `next typegen` itself.)
