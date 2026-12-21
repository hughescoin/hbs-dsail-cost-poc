import { connection } from 'next/server';
import { getRun } from 'workflow/api';
import { RUN_ID_RE } from '@/lib/env';
import { getRunRecord } from '@/lib/storage';

/** run.json, plus the Workflow status while the record still says running. */
export async function GET(_req: Request, ctx: RouteContext<'/api/runs/[id]'>) {
  await connection();
  const { id } = await ctx.params;
  if (!RUN_ID_RE.test(id)) return Response.json({ error: 'Unknown run.' }, { status: 404 });
  const record = await getRunRecord(id);
  if (!record || record.kind === 'terminal') return Response.json({ error: 'Unknown run.' }, { status: 404 });

  let workflowStatus: string | undefined;
  if (record.status === 'running' && record.workflowRunId) {
    try {
      workflowStatus = await getRun(record.workflowRunId).status;
    } catch {
      workflowStatus = 'unknown';
    }
    // The workflow ended without updating the record (it couldn't save): show it as failed.
    if (workflowStatus === 'failed' || workflowStatus === 'cancelled') {
      record.status = 'failed';
      record.statusMessage = `The workflow ${workflowStatus} before the run record was updated.`;
    }
  }
  return Response.json({ ...record, workflowStatus }, { headers: { 'Cache-Control': 'no-store' } });
}
