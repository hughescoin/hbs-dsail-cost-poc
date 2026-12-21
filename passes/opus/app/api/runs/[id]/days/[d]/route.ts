import { connection } from 'next/server';
import { SIM } from '@/lib/config';
import { RUN_ID_RE } from '@/lib/env';
import { getJson, paths } from '@/lib/storage';
import type { DayFile, Transcript } from '@/lib/types';

/** The day file and its transcripts. */
export async function GET(_req: Request, ctx: RouteContext<'/api/runs/[id]/days/[d]'>) {
  await connection();
  const { id, d } = await ctx.params;
  const day = Number(d);
  if (!RUN_ID_RE.test(id) || !Number.isInteger(day) || day < 1 || day > SIM.days) {
    return Response.json({ error: 'Unknown day.' }, { status: 404 });
  }
  const file = await getJson<DayFile>(paths.day(id, day));
  if (!file) return Response.json({ error: 'That day has not finished yet.' }, { status: 404 });
  const transcripts = await Promise.all(file.lineup.map((c) => getJson<Transcript>(paths.conv(id, day, c.index))));
  return Response.json(
    { day: file, transcripts: transcripts.filter((t): t is Transcript => !!t).sort((a, b) => a.index - b.index) },
    // A finished day never changes, so browsers may keep it.
    { headers: { 'Cache-Control': 'private, max-age=3600' } },
  );
}
