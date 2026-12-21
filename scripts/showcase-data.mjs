#!/usr/bin/env node
// Builds showcase/ledger.json, the data behind the cost report site, from the ledger:
// ledger/sessions.csv, ledger/runs.csv, the raw AI Gateway reports in ledger/data/ and
// showcase/passes.json. It works offline: no network calls and no keys.
// Usage: node scripts/showcase-data.mjs            -> writes showcase/ledger.json
//        node scripts/showcase-data.mjs --stdout   -> prints it instead
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LEDGER = join(ROOT, "ledger");
const DATA = join(LEDGER, "data");

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const readCsv = (name) => {
  const p = join(LEDGER, name);
  return existsSync(p) ? parseCsv(readFileSync(p, "utf8")) : [];
};
const num = (v) => (v === "" || v == null ? null : Number(v));
const round = (v, d = 6) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

// Latest raw Gateway file for a prefix, e.g. "opus-session-3-" or "opus-run-dev-6-".
function latestRaw(prefix) {
  const files = readdirSync(DATA).filter((f) => f.startsWith(prefix) && f.endsWith(".json")).sort();
  if (!files.length) return null;
  try { return JSON.parse(readFileSync(join(DATA, files.at(-1)), "utf8")); } catch { return null; }
}

const config = JSON.parse(readFileSync(join(ROOT, "showcase", "passes.json"), "utf8"));
const open = new Set(config.openSessions ?? []);

const sessions = readCsv("sessions.csv").map((s) => {
  const key = `${s.pass}-${s.session_no}`;
  const rawRows = latestRaw(`${s.pass}-session-${s.session_no}-`)?.results ?? [];
  const rawRequests = rawRows.reduce((a, r) => a + (r.request_count ?? 0), 0);
  return {
    id: key,
    pass: s.pass,
    phase: s.phase,
    sessionNo: Number(s.session_no),
    date: s.date,
    startedAt: null,
    model: s.model,
    inputTokens: num(s.input_tokens),
    outputTokens: num(s.output_tokens),
    reasoningTokens: num(s.reasoning_tokens),
    cacheReadTokens: num(s.cache_read_tokens),
    cacheWriteTokens: num(s.cache_write_tokens),
    requests: rawRequests || null,
    cacheHitPct: rawRequests ? round(rawRows.reduce((a, r) => a + (r.cache_hit_pct ?? 0) * (r.request_count ?? 0), 0) / rawRequests, 1) : null,
    ...(rawRows.length > 1 ? { byModel: rawRows.map((r) => ({
      model: r.model, requests: r.request_count, costUsd: round(r.total_cost),
      inputTokens: r.input_tokens ?? 0, outputTokens: r.output_tokens ?? 0, reasoningTokens: r.reasoning_tokens ?? 0,
      cacheReadTokens: r.cached_input_tokens ?? 0, cacheWriteTokens: r.cache_creation_input_tokens ?? 0,
    })) } : {}),
    costUsd: round(num(s.est_cost_usd)),
    costSource: s.cost_source,
    deploys: num(s.deploys),
    summary: s.what_was_built,
    open: open.has(key),
    note: config.sessionNotes?.[key] ?? null,
  };
});

const runs = readCsv("runs.csv").map((r) => {
  const local = r.run.startsWith("dev-");
  const raw = latestRaw(`${r.pass}-run-${r.run}-`);
  const byAgent = (raw?.byTag?.results ?? [])
    .filter((t) => t.tag.startsWith("agent-"))
    .map((t) => ({ agent: t.tag.slice(6), calls: t.request_count, costUsd: round(t.total_cost) }));
  const runModels = raw?.byModel?.results ?? raw?.results ?? [];
  const fullRun = /full 6-day run|\b6 day\(s\) complete|\b6 days complete/i.test(r.notes);
  return {
    id: r.run,
    pass: r.pass,
    kind: local ? "local" : r.run.startsWith("preview-") ? "preview" : "production",
    countsAs: local ? "build" : "run",
    fullRun: local ? fullRun : true,
    date: r.date,
    instructionsVersion: r.instructions_version,
    modelCalls: num(r.model_calls),
    inputTokens: num(r.input_tokens),
    outputTokens: num(r.output_tokens),
    reasoningTokens: num(r.reasoning_tokens),
    costUsd: round(num(r.cost_usd)),
    model: runModels.map((m) => m.model).join(", ") || null,
    cacheReadTokens: runModels.reduce((a, m) => a + (m.cached_input_tokens ?? 0), 0),
    cacheWriteTokens: runModels.reduce((a, m) => a + (m.cache_creation_input_tokens ?? 0), 0),
    functionInvocations: num(r.function_invocations),
    functionDurationS: num(r.function_duration_s),
    errors: num(r.errors),
    notes: r.notes,
    byAgent,
  };
});

const vercelUsage = readCsv("vercel-usage.csv");

// A pass with sessions or runs is under way even if passes.json still says not-started.
const passes = config.passes.map((p) =>
  p.status === "not-started" && (sessions.some((s) => s.pass === p.id) || runs.some((r) => r.pass === p.id))
    ? { ...p, status: "building" }
    : p,
);

const out = {
  generatedAt: new Date().toISOString(),
  title: config.title,
  preparedFor: config.preparedFor,
  preparedBy: config.preparedBy,
  students: config.students,
  usageLevels: config.usageLevels,
  tiers: config.tiers ?? [],
  passes,
  sessions,
  runs,
  vercelUsage,
  gatewayNote: config.gatewayNote ?? null,
  method: {
    costSource: "AI Gateway report, filtered by request tags (hbs-poc, pass-<pass>, session-<pass>-<n>, run-<id>, agent-<role>).",
    zdr: "Every app model call sets zeroDataRetention: true.",
    buildCost: "Build cost = Claude Code session tokens + local test runs made while building.",
    runCost: "Run cost = the deployed app's model calls per simulation run (what a student's credit limit covers), plus Vercel usage.",
    listPrices: "Claude Opus 5.5: $4 input / $20 output per million tokens (checked 2026-12-16). GPT-6.3 Astra: $8 input / $40 output per million tokens up to 272K tokens of context, double above that (checked 2026-12-17). Source: AI Gateway models API.",
    tokens: "Tokens are counted once per type: input, cache reads, cache writes, output and reasoning (reported separately from output). Priced at each model's list rates, with reasoning at the output rate, they reproduce AI Gateway's list-price cost to the cent; checked on the Opus building session and run dev-6, and on the Astra one-shot session and production run 1.",
    ...(sessions.some((x) => x.costSource === "ai-gateway-live") ? { live: "Sessions marked Live are still running or not yet logged; their totals come straight from the AI Gateway report by session tag, and the logged row replaces them when the session closes." } : {}),
    backgroundModels: "Claude Code also sends requests to a second Claude model (Haiku or Sonnet). They are included in each session's cost and shown in its per-model split. Usually they are a small share, but in the Neon session Sonnet 5 accounted for almost half the cost.",
  },
};

const json = JSON.stringify(out, null, 2) + "\n";
if (process.argv.includes("--stdout")) process.stdout.write(json);
else {
  writeFileSync(join(ROOT, "showcase", "ledger.json"), json);
  console.log(`wrote showcase/ledger.json: ${sessions.length} sessions, ${runs.length} runs, ${config.passes.length} passes`);
}
