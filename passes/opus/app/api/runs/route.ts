import { connection } from 'next/server';
import { start } from 'workflow/api';
import { DEFAULT_BUYER_BOX, DEFAULT_SELLER_BOX, SIM, WALKUP_SLIDER } from '@/lib/config';
import { appEnv } from '@/lib/env';
import { checkPasscode, passcodeRequired } from '@/lib/passcode';
import { finalize, newRecord } from '@/lib/record';
import { getRunRecord, listRunIds, nextRunId, saveRun } from '@/lib/storage';
import type { RunRecord, SimInput } from '@/lib/types';
import { instructionsHash, versionLabel } from '@/lib/versions';
import { simulation } from '@/workflows/simulation';

const MAX_BOX = 4000;
const noStore = { 'Cache-Control': 'no-store' };

/** Past runs (id, date, version, status, total profit), plus what the page needs to open. */
export async function GET() {
  await connection();
  const ids = await listRunIds();
  const records = await Promise.all(ids.map((id) => getRunRecord(id).catch(() => null)));
  const runs = records
    .filter((r): r is RunRecord => !!r && r.kind !== 'terminal')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 50);
  return Response.json(
    {
      runs: runs.map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        version: r.instructionsVersion,
        status: r.status,
        profit: r.totals.profit,
        daysDone: r.daysDone,
        days: r.settings.days,
        walkupScale: r.settings.walkupScale,
      })),
      latest: runs[0]?.instructions ?? null,
      defaults: { seller: DEFAULT_SELLER_BOX, buyer: DEFAULT_BUYER_BOX, walkupScale: WALKUP_SLIDER.default },
      passcodeRequired: passcodeRequired(),
      env: appEnv(),
    },
    { headers: noStore },
  );
}

/** Check the passcode, start a run with the two boxes and the slider value, return the run id. */
export async function POST(request: Request) {
  let body: { seller?: unknown; buyer?: unknown; walkupScale?: unknown; passcode?: unknown; days?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Send JSON.' }, { status: 400 });
  }

  const pass = checkPasscode(body.passcode);
  if (!pass.ok) return Response.json({ error: pass.error }, { status: pass.status });

  const seller = typeof body.seller === 'string' ? body.seller : '';
  const buyer = typeof body.buyer === 'string' ? body.buyer : '';
  if (!seller.trim() || !buyer.trim()) return Response.json({ error: 'Both instruction boxes need some text.' }, { status: 400 });
  if (seller.length > MAX_BOX || buyer.length > MAX_BOX)
    return Response.json({ error: `Each box can hold up to ${MAX_BOX} characters.` }, { status: 400 });
  const rawScale = typeof body.walkupScale === 'number' ? body.walkupScale : WALKUP_SLIDER.default;
  const walkupScale = Math.min(WALKUP_SLIDER.max, Math.max(WALKUP_SLIDER.min, Math.round(rawScale / WALKUP_SLIDER.step) * WALKUP_SLIDER.step));

  const env = appEnv();
  // Shorter runs only for local tests; a deployed run is always the full 6 days.
  const days = env === 'development' && typeof body.days === 'number' ? Math.min(SIM.days, Math.max(1, Math.round(body.days))) : SIM.days;

  const hash = instructionsHash(seller, buyer, walkupScale);
  const [version, ids] = await Promise.all([versionLabel(hash), listRunIds()]);
  const runId = nextRunId(ids, env);
  const input: SimInput = {
    runId,
    seller,
    buyer,
    walkupScale,
    seed: SIM.defaultSeed,
    days,
    instructionsVersion: version,
    instructionsHash: hash,
    env,
    createdAt: new Date().toISOString(),
    save: true,
  };

  // Reserve the id and let the page start polling right away.
  const record = newRecord(input);
  await saveRun(record);
  try {
    const run = await start(simulation, [input]);
    await saveRun({ ...record, workflowRunId: run.runId });
    return Response.json({ id: runId, version, workflowRunId: run.runId }, { headers: noStore });
  } catch (err) {
    const message = `Could not start the run: ${err instanceof Error ? err.message : String(err)}`;
    await saveRun(finalize(record, 'failed', new Date(), message));
    return Response.json({ error: message }, { status: 500 });
  }
}
