import { get, list, put } from '@vercel/blob';
import type { DayFile, RunRecord, Transcript } from './types';

// Private Vercel Blob store. Paths are fixed, so a retried step overwrites its
// files instead of duplicating them.
//
//   runs/<id>/run.json
//   runs/<id>/day-<d>.json
//   runs/<id>/day-<d>/conv-<i>.json
//   versions.json            instruction hash -> version label

export const paths = {
  run: (id: string) => `runs/${id}/run.json`,
  day: (id: string, d: number) => `runs/${id}/day-${d}.json`,
  conv: (id: string, d: number, i: number) => `runs/${id}/day-${d}/conv-${i}.json`,
  versions: 'versions.json',
};

export async function putJson(pathname: string, data: unknown): Promise<void> {
  await put(pathname, JSON.stringify(data), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
}

/** Read JSON, bypassing the CDN cache so an overwrite is seen right away. */
export async function getJson<T>(pathname: string): Promise<T | null> {
  const res = await get(pathname, { access: 'private', useCache: false });
  if (!res || res.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text()) as T;
}

export async function saveTranscript(t: Transcript): Promise<void> {
  await putJson(paths.conv(t.runId, t.day, t.index), t);
}

export async function saveDay(d: DayFile): Promise<void> {
  await putJson(paths.day(d.runId, d.day), d);
}

export async function saveRun(r: RunRecord): Promise<void> {
  await putJson(paths.run(r.id), r);
}

export async function getRunRecord(id: string): Promise<RunRecord | null> {
  return getJson<RunRecord>(paths.run(id));
}

/** Run ids that have a folder under runs/. */
export async function listRunIds(): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: 'runs/', mode: 'folded', cursor, limit: 1000 });
    for (const f of page.folders) ids.push(f.replace(/^runs\//, '').replace(/\/$/, ''));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return ids;
}

/** Run-id prefix for this environment: dev-N locally, N on production, preview-N on previews. */
export function runIdPrefix(env: string): string {
  if (env === 'production') return '';
  if (env === 'preview') return 'preview-';
  return 'dev-';
}

export function nextRunId(existing: string[], env: string): string {
  const prefix = runIdPrefix(env);
  const re = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const id of existing) {
    const m = id.match(re);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${max + 1}`;
}
