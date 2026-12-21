// Pull one run's numbers from the AI Gateway report and (optionally) write its row
// to ../../ledger/runs.csv. Uses the app key from .env.development.local, never printed.
//
//   node scripts/ledger-run.mjs dev-1                       # show the numbers, save raw JSON
//   node scripts/ledger-run.mjs dev-1 --append --version v1 --notes "local; slice 1"
//
// Options: --start YYYY-MM-DD --end YYYY-MM-DD (UTC, inclusive; default yesterday..tomorrow)
//          --invocations N --duration S --errors N (function columns; blank for local runs)
import fs from 'node:fs';
import path from 'node:path';

process.loadEnvFile('.env.development.local');
const key = process.env.AI_GATEWAY_API_KEY;
if (!key) throw new Error('AI_GATEWAY_API_KEY is not set in .env.development.local');

const args = process.argv.slice(2);
const runId = args[0];
if (!runId) throw new Error('Pass a run id, e.g. dev-1');
const opt = (name, dflt = '') => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const has = (name) => args.includes(`--${name}`);

const PASS = 'opus';
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const start = opt('start', day(-1));
const end = opt('end', day(1));

const ledgerDir = path.resolve('../../ledger');
const dataDir = path.join(ledgerDir, 'data');
fs.mkdirSync(dataDir, { recursive: true });

async function report(groupBy) {
  const url = new URL('https://ai-gateway.vercel.sh/v1/report');
  url.searchParams.set('start_date', start);
  url.searchParams.set('end_date', end);
  url.searchParams.set('group_by', groupBy);
  url.searchParams.set('tags', `pass-${PASS},run-${runId}`);
  url.searchParams.set('tags_match', 'all');
  const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
  const text = await res.text();
  if (!res.ok) throw new Error(`Gateway report ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

const byModel = await report('model');
const byTag = await report('tag');
const stamp = new Date().toISOString().slice(0, 10);
const rawPath = path.join(dataDir, `${PASS}-run-${runId}-${stamp}.json`);
fs.writeFileSync(rawPath, JSON.stringify({ runId, start, end, pulledAt: new Date().toISOString(), byModel, byTag }, null, 2));

const rows = byModel.results ?? byModel.data ?? byModel.rows ?? [];
const sum = (k) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);
const totals = {
  model_calls: sum('request_count'),
  input_tokens: sum('input_tokens'),
  output_tokens: sum('output_tokens'),
  reasoning_tokens: sum('reasoning_tokens'),
  cached_input_tokens: sum('cached_input_tokens'),
  cost_usd: Math.round(sum('total_cost') * 10000) / 10000,
};
console.log(`run-${runId} (${start}..${end}):`, totals);
console.log(`raw JSON: ${path.relative(process.cwd(), rawPath)}`);
if (!rows.length) {
  console.log('No rows yet. Requests take a few minutes to reach the report; try again shortly.');
  process.exit(2);
}

if (has('append')) {
  const csvPath = path.join(ledgerDir, 'runs.csv');
  const header = 'pass,run,date,instructions_version,model_calls,input_tokens,output_tokens,reasoning_tokens,cost_usd,function_invocations,function_duration_s,errors,notes';
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const row = [
    PASS,
    runId,
    opt('date', new Date().toISOString().slice(0, 10)),
    opt('version', 'v1'),
    totals.model_calls,
    totals.input_tokens,
    totals.output_tokens,
    totals.reasoning_tokens,
    totals.cost_usd,
    opt('invocations'),
    opt('duration'),
    opt('errors', '0'),
    opt('notes', 'local'),
  ]
    .map(esc)
    .join(',');
  let lines = fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8').split('\n').filter(Boolean) : [header];
  if (lines[0] !== header) throw new Error(`Unexpected header in ${csvPath}`);
  // Replace an existing row for the same pass and run, so re-pulls don't duplicate.
  lines = lines.filter((l, i) => i === 0 || !l.startsWith(`${PASS},${runId},`));
  lines.push(row);
  fs.writeFileSync(csvPath, lines.join('\n') + '\n');
  console.log(`runs.csv: ${row}`);
}
