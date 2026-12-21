// Check a saved run: its record, and how many day files and transcripts Blob holds.
// Usage: npx tsx scripts/count-blobs.ts dev-6
process.loadEnvFile('.env.local');

import { list } from '@vercel/blob';
import { getRunRecord } from '@/lib/storage';

async function main() {
  const id = process.argv[2];
  if (!id) throw new Error('Pass a run id, e.g. dev-6');
  const names: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: `runs/${id}/`, cursor, limit: 1000 });
    names.push(...page.blobs.map((b) => b.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  const r = await getRunRecord(id);
  console.log(
    JSON.stringify({
      id,
      status: r?.status,
      results: r?.results.length,
      daysDone: r?.daysDone,
      modelCalls: r?.modelCalls,
      runJson: names.includes(`runs/${id}/run.json`),
      dayFiles: names.filter((n) => /day-\d+\.json$/.test(n)).length,
      transcripts: names.filter((n) => /conv-\d+\.json$/.test(n)).length,
      elapsedMin: ((r?.elapsedMs ?? 0) / 60000).toFixed(1),
      errors: r?.errors,
      repairs: r?.repairs,
      overrides: r?.overrides,
      stepRetries: r?.stepRetries,
      score: r?.totals.profit,
    }),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
