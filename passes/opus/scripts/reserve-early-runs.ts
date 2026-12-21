// dev-1 to dev-3 ran from the terminal before saving existed (slices 1-3). Write a
// small run.json for each so the next local run id continues from dev-4. The page and
// API hide these (kind: "terminal"); their numbers are in ../../ledger/runs.csv.
// Usage: npx tsx scripts/reserve-early-runs.ts
process.loadEnvFile('.env.local');

import { DEFAULT_BUYER_BOX, DEFAULT_SELLER_BOX, SIM, WALKUP_SLIDER } from '@/lib/config';
import { finalize, newRecord } from '@/lib/record';
import { getRunRecord, saveRun } from '@/lib/storage';
import { DEFAULT_HASH } from '@/lib/versions';

const early = [
  { id: 'dev-1', days: 0, note: 'Slice 1 terminal test: one conversation.' },
  { id: 'dev-2', days: 1, note: 'Slice 2 terminal test: one day as a workflow.' },
  { id: 'dev-3', days: 6, note: 'Slice 3 terminal test: full 6-day run, score $818.06.' },
];

async function main() {
  for (const e of early) {
    if (await getRunRecord(e.id)) {
      console.log(`${e.id}: already reserved`);
      continue;
    }
    const base = newRecord({
      runId: e.id,
      seller: DEFAULT_SELLER_BOX,
      buyer: DEFAULT_BUYER_BOX,
      walkupScale: WALKUP_SLIDER.default,
      seed: SIM.defaultSeed,
      days: e.days,
      instructionsVersion: 'v1',
      instructionsHash: DEFAULT_HASH,
      env: 'development',
      createdAt: '2026-12-17T03:30:00.000Z',
      save: false,
    });
    const record = { ...finalize(base, 'done', new Date('2026-12-17T03:45:00.000Z')), kind: 'terminal' as const, statusMessage: `${e.note} Numbers in runs.csv.` };
    await saveRun(record);
    console.log(`${e.id}: reserved`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
