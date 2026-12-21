import { getStepMetadata } from "workflow";
import { readRun, save } from "../lib/store";
import { advance } from "../lib/market";
import { recordFailure } from "../lib/failures";
import { decide } from "../lib/agents";

async function decision(id: string, cursor: number) {
  "use step";
  const state = await readRun(id);
  if (!state) throw new Error("Checkpoint unavailable");
  const { run, etag } = state;
  if (run.status !== "running") return null;
  if (run.calls > cursor) return run.calls;
  if (run.calls < cursor) throw new Error("Checkpoint behind workflow");
  const { attempt, maxAttempts } = getStepMetadata();
  if (attempt > 1)
    run.issues.push(
      `Decision ${cursor + 1}: workflow retry ${attempt} after error or interruption`,
    );
  let retry = false;
  try {
    await advance(run, cursor, (t) => decide(id, t));
  } catch (error) {
    recordFailure(run, error, attempt >= maxAttempts);
    retry = run.status === "running";
  }
  await save(run, etag);
  if (retry) throw new Error("Transient model error");
  return run.status === "running" ? run.calls : null;
}
async function interrupted(id: string) {
  "use step";
  const state = await readRun(id);
  if (state?.run.status === "running") {
    state.run.status = "failed";
    state.run.finished = Date.now();
    state.run.issues.push(
      "Workflow interrupted. Check step logs for storage errors or timeouts.",
    );
    await save(state.run, state.etag);
  }
}
export async function lunch(id: string) {
  "use workflow";
  let cursor: number | null = 0;
  try {
    while (cursor !== null) cursor = await decision(id, cursor);
  } catch {
    await interrupted(id);
    throw new Error("Market workflow interrupted");
  }
}
