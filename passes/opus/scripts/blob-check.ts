// Slice 4 check: does a read right after an overwrite return the new run.json on the
// private store? Writes checks/freshness.json three times, reading after each write,
// with useCache: false (what the app uses) and with the default cached read.
// Usage: npx tsx scripts/blob-check.ts
process.loadEnvFile('.env.local');

import { del, get } from '@vercel/blob';
import { getJson, putJson } from '@/lib/storage';

async function cachedRead(pathname: string): Promise<unknown> {
  const res = await get(pathname, { access: 'private' });
  if (!res || res.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text());
}

async function main() {
  const p = 'checks/freshness.json';
  let freshOk = 0;
  let cachedOk = 0;
  for (let n = 1; n <= 3; n++) {
    await putJson(p, { n });
    const fresh = await getJson<{ n: number }>(p);
    const cached = (await cachedRead(p)) as { n: number } | null;
    if (fresh?.n === n) freshOk++;
    if (cached?.n === n) cachedOk++;
    console.log(`write ${n}: useCache:false read ${fresh?.n}, default read ${cached?.n}`);
  }
  await del(p);
  console.log(`\nuseCache:false saw the latest write ${freshOk}/3 times; default (cached) read ${cachedOk}/3.`);
  process.exit(freshOk === 3 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
