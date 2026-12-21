import raw from "@/data/ledger.json"

/* ------------------------------------------------------------------ */
/* Raw types (shape of data/ledger.json)                               */
/* ------------------------------------------------------------------ */

/** Phases of a phased pass, in order. */
export const PHASED_PHASES = ["ideation", "planning", "building", "quality"] as const

/** Known phases in display order; any other phase found in the data is appended after these. */
export const PHASES: readonly string[] = [...PHASED_PHASES, "oneshot"]

export type Phase = string

export const PHASE_LABELS: Record<string, string> = {
  ideation: "Ideation",
  planning: "Planning",
  building: "Building",
  quality: "Quality",
  oneshot: "One-shot",
}

export function phaseLabel(phase: Phase): string {
  return PHASE_LABELS[phase] ?? phase.charAt(0).toUpperCase() + phase.slice(1)
}

export type PassStatus = "not-started" | "building" | "complete"
export type PassMethod = "phased" | "one-shot"
export type RunKind = "local" | "production" | "preview"

export interface Pass {
  id: string
  number: number
  name: string
  builder: string
  appModel: string
  method: PassMethod
  status: PassStatus
  /** Id of the HBS student tier this pass stands for. */
  tier?: string
  appUrl?: string | null
  /** Card note; one-shot passes without one get the default one-shot note. */
  note?: string | null
}

/** HBS's student tiers: who the cohort is, and roughly what share of it. */
export interface StudentTier {
  id: string
  label: string
  share: string
}

export interface UsageLevel {
  id: string
  label: string
  runsMin: number
  runsMax: number
}

export type CostSource = "ai-gateway" | "ai-gateway-live" | "ccusage"

export interface ModelUsage {
  model: string
  requests: number
  costUsd: number
  inputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
}

export interface Session {
  id: string
  pass: string
  phase: Phase
  sessionNo: number
  date: string
  startedAt: string
  model: string | null
  inputTokens: number
  outputTokens: number
  reasoningTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  requests: number
  cacheHitPct: number
  costUsd: number
  costSource: CostSource
  deploys: number | null
  summary: string | null
  open: boolean
  note: string | null
  byModel?: ModelUsage[]
  liveAt?: string
}

/** A live session's total comes straight from the AI Gateway and is not logged yet. */
export function isLiveSession(session: Session): boolean {
  return session.costSource === "ai-gateway-live"
}

export interface AgentUsage {
  agent: string
  calls: number
  costUsd: number
}

export interface Run {
  id: string
  pass: string
  kind: RunKind
  countsAs: string
  fullRun: boolean
  date: string
  instructionsVersion: string
  modelCalls: number
  inputTokens: number
  outputTokens: number
  reasoningTokens: number
  costUsd: number
  /** The model that served the run's calls, from the Gateway report. */
  model?: string | null
  cacheReadTokens?: number
  cacheWriteTokens?: number
  functionInvocations: number | null
  functionDurationS: number | null
  errors: number
  notes: string
  byAgent: AgentUsage[]
}

/** Row shape for Vercel usage is not fixed yet, so every field except `pass` is optional. */
export interface VercelUsageRow {
  pass: string
  metric?: string
  label?: string
  quantity?: number | string | null
  unit?: string | null
  costUsd?: number | null
  note?: string | null
}

export interface Ledger {
  generatedAt: string
  title: string
  preparedFor: string
  preparedBy: string
  students: number
  usageLevels: UsageLevel[]
  tiers?: StudentTier[]
  passes: Pass[]
  sessions: Session[]
  runs: Run[]
  vercelUsage: VercelUsageRow[]
  method: Record<string, string>
  /** Shown under Method: how Gateway billing compares with Claude Code's own estimates. */
  gatewayNote?: string
}

export const ledger = raw as unknown as Ledger

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const mean = (values: number[]) => (values.length ? sum(values) / values.length : 0)
const roundMoney = (n: number) => Math.round(n * 1e6) / 1e6

export function sessionTokens(session: Session): number {
  return (
    session.inputTokens +
    session.outputTokens +
    session.reasoningTokens +
    session.cacheReadTokens +
    session.cacheWriteTokens
  )
}

/* ------------------------------------------------------------------ */
/* Per-pass derived numbers                                            */
/* ------------------------------------------------------------------ */

export interface TokenTotals {
  input: number
  output: number
  reasoning: number
  cacheRead: number
  cacheWrite: number
  total: number
}

export interface PhaseCost {
  phase: Phase
  sessions: number
  cost: number
  /** Fraction of the pass's build cost (0 to 1). */
  share: number
}

export interface FullRunEstimate {
  costUsd: number
  modelCalls: number
  sampleSize: number
  /** True when derived from local full runs rather than production/preview runs. */
  preliminary: boolean
  source: "hosted" | "local"
}

export interface PassSummary {
  pass: Pass
  hasData: boolean
  sessions: Session[]
  /** Runs where countsAs === "build". */
  buildRuns: Run[]
  sessionCount: number
  runCount: number
  fullBuildRunCount: number
  openSessionCount: number
  liveSessionCount: number
  sessionCost: number
  localRunCost: number
  buildCost: number
  localRunShare: number
  requests: number
  tokens: TokenTotals
  phaseCosts: PhaseCost[]
  fullRun: FullRunEstimate | null
}

function summarizeTokens(sessions: Session[]): TokenTotals {
  const input = sum(sessions.map((s) => s.inputTokens))
  const output = sum(sessions.map((s) => s.outputTokens))
  const reasoning = sum(sessions.map((s) => s.reasoningTokens))
  const cacheRead = sum(sessions.map((s) => s.cacheReadTokens))
  const cacheWrite = sum(sessions.map((s) => s.cacheWriteTokens))
  return {
    input,
    output,
    reasoning,
    cacheRead,
    cacheWrite,
    total: input + output + reasoning + cacheRead + cacheWrite,
  }
}

function passIsComplete(passId: string): boolean {
  return ledger.passes.find((p) => p.id === passId)?.status === "complete"
}

function estimateFullRun(passId: string): FullRunEstimate | null {
  const passRuns = ledger.runs.filter((r) => r.pass === passId)
  const hosted = passRuns.filter(
    (r) => r.kind === "production" || r.kind === "preview",
  )
  if (hosted.length > 0) {
    return {
      costUsd: mean(hosted.map((r) => r.costUsd)),
      modelCalls: mean(hosted.map((r) => r.modelCalls)),
      sampleSize: hosted.length,
      preliminary: false,
      source: "hosted",
    }
  }
  const localFull = passRuns.filter((r) => r.kind === "local" && r.fullRun)
  if (localFull.length > 0) {
    return {
      costUsd: mean(localFull.map((r) => r.costUsd)),
      modelCalls: mean(localFull.map((r) => r.modelCalls)),
      sampleSize: localFull.length,
      // A completed pass with no production run is final as built, not waiting on one.
      preliminary: !passIsComplete(passId),
      source: "local",
    }
  }
  return null
}

function summarizePass(pass: Pass): PassSummary {
  const sessions = ledger.sessions
    .filter((s) => s.pass === pass.id)
    .sort((a, b) => a.sessionNo - b.sessionNo)
  const buildRuns = ledger.runs.filter(
    (r) => r.pass === pass.id && r.countsAs === "build",
  )
  const sessionCost = roundMoney(sum(sessions.map((s) => s.costUsd)))
  const localRunCost = roundMoney(sum(buildRuns.map((r) => r.costUsd)))
  const buildCost = roundMoney(sessionCost + localRunCost)

  const unknownPhases = [...new Set(sessions.map((s) => s.phase))].filter(
    (phase) => !PHASES.includes(phase),
  )
  const phaseCosts: PhaseCost[] = [...PHASES, ...unknownPhases].map((phase) => {
    const inPhase = sessions.filter((s) => s.phase === phase)
    const cost = roundMoney(sum(inPhase.map((s) => s.costUsd)))
    return {
      phase,
      sessions: inPhase.length,
      cost,
      share: buildCost > 0 ? cost / buildCost : 0,
    }
  })

  return {
    pass,
    hasData: sessions.length > 0 || buildRuns.length > 0,
    sessions,
    buildRuns,
    sessionCount: sessions.length,
    runCount: buildRuns.length,
    fullBuildRunCount: buildRuns.filter((r) => r.fullRun).length,
    openSessionCount: sessions.filter((s) => s.open).length,
    liveSessionCount: sessions.filter(isLiveSession).length,
    sessionCost,
    localRunCost,
    buildCost,
    localRunShare: buildCost > 0 ? localRunCost / buildCost : 0,
    requests: sum(sessions.map((s) => s.requests)),
    tokens: summarizeTokens(sessions),
    phaseCosts,
    fullRun: estimateFullRun(pass.id),
  }
}

export const passSummaries: PassSummary[] = [...ledger.passes]
  .sort((a, b) => a.number - b.number)
  .map(summarizePass)

export const passesWithData = passSummaries.filter((p) => p.hasData)
export const passesWithFullRun = passSummaries.filter((p) => p.fullRun !== null)
export const leadPass: PassSummary | null = passesWithData[0] ?? null

export const hostedRuns: Run[] = ledger.runs.filter(
  (r) => r.kind === "production" || r.kind === "preview",
)

export function tierOf(pass: Pass): StudentTier | null {
  return ledger.tiers?.find((t) => t.id === pass.tier) ?? null
}

/** The short name a pass goes by on the page: its student tier, or its number if it has none. */
export function passTag(pass: Pass): string {
  return tierOf(pass)?.label ?? `Pass ${pass.number}`
}

export function passLabel(passId: string): string {
  const pass = ledger.passes.find((p) => p.id === passId)
  return pass ? passTag(pass) : passId
}

export function passName(passId: string): string {
  return ledger.passes.find((p) => p.id === passId)?.name ?? passId
}

/* ------------------------------------------------------------------ */
/* Cache insight (section 3 callout)                                   */
/* ------------------------------------------------------------------ */

export interface CacheInsight {
  /** Fraction of all session tokens that were cache reads (0 to 1), across every pass. */
  cacheShare: number
  largest: Session
  largestTokens: number
}

export function cacheInsight(): CacheInsight | null {
  const all = passSummaries.flatMap((p) => p.sessions)
  const totals = summarizeTokens(all)
  if (all.length === 0 || totals.total === 0) return null
  const largest = all.reduce((best, s) => (sessionTokens(s) > sessionTokens(best) ? s : best))
  return {
    cacheShare: totals.cacheRead / totals.total,
    largest,
    largestTokens: sessionTokens(largest),
  }
}

/* ------------------------------------------------------------------ */
/* Latest full run, by agent (section 4)                               */
/* ------------------------------------------------------------------ */

export interface AgentBreakdown {
  run: Run
  agents: (AgentUsage & { callShare: number; costShare: number })[]
  /** The two agents with the highest cost. */
  topTwo: { names: [string, string]; callShare: number; costShare: number } | null
}

export function latestFullRunBreakdown(summary: PassSummary): AgentBreakdown | null {
  const full = summary.buildRuns.filter((r) => r.fullRun && r.byAgent.length > 0)
  if (full.length === 0) return null
  const run = full.reduce((latest, r) => (r.date >= latest.date ? r : latest))
  const totalCalls = sum(run.byAgent.map((a) => a.calls))
  const totalCost = sum(run.byAgent.map((a) => a.costUsd))
  const agents = [...run.byAgent]
    .sort((a, b) => b.costUsd - a.costUsd)
    .map((a) => ({
      ...a,
      callShare: totalCalls > 0 ? a.calls / totalCalls : 0,
      costShare: totalCost > 0 ? a.costUsd / totalCost : 0,
    }))
  const topTwo =
    agents.length >= 2
      ? {
          names: [agents[0].agent, agents[1].agent] as [string, string],
          callShare: agents[0].callShare + agents[1].callShare,
          costShare: agents[0].costShare + agents[1].costShare,
        }
      : null
  return { run, agents, topTwo }
}

/** Run notes without the leading "local; " marker. */
export function runDescription(run: Run): string {
  return run.notes.replace(/^local;\s*/i, "")
}

/* ------------------------------------------------------------------ */
/* Projections (section 5)                                             */
/* ------------------------------------------------------------------ */

export interface LevelProjection {
  level: UsageLevel
  runsLabel: string
  isRange: boolean
  perStudentMin: number
  perStudentMax: number
  cohortMin: number
  cohortMax: number
}

export function projectLevels(
  costPerRun: number,
  students: number = ledger.students,
): LevelProjection[] {
  return ledger.usageLevels.map((level) => ({
    level,
    isRange: level.runsMin !== level.runsMax,
    runsLabel:
      level.runsMin === level.runsMax
        ? `${level.runsMin}`
        : `${level.runsMin} to ${level.runsMax}`,
    perStudentMin: level.runsMin * costPerRun,
    perStudentMax: level.runsMax * costPerRun,
    cohortMin: level.runsMin * costPerRun * students,
    cohortMax: level.runsMax * costPerRun * students,
  }))
}

export function projectCustom(runsPerStudent: number, students: number, costPerRun: number) {
  const perStudent = runsPerStudent * costPerRun
  return { perStudent, cohort: perStudent * students }
}

/** Slider bounds for the estimator. */
export const ESTIMATOR = { minRuns: 1, maxRuns: 15, defaultRuns: 6 } as const

/* ------------------------------------------------------------------ */
/* Tokens (billing line item)                                          */
/* ------------------------------------------------------------------ */

/** The five token types AI Gateway reports. Each token is counted in exactly one of them. */
export interface TokenCounts {
  input: number
  cacheRead: number
  cacheWrite: number
  output: number
  reasoning: number
  total: number
  requests: number
  costUsd: number
}

export const TOKEN_TYPES = [
  { key: "input", label: "Input" },
  { key: "cacheRead", label: "Cache reads" },
  { key: "cacheWrite", label: "Cache writes" },
  { key: "output", label: "Output" },
  { key: "reasoning", label: "Reasoning" },
] as const

export type TokenCategory = "sessions" | "localRuns" | "deployedRuns"

export const TOKEN_CATEGORY_LABELS: Record<TokenCategory, string> = {
  sessions: "Claude Code sessions",
  localRuns: "Local test runs",
  deployedRuns: "Deployed runs",
}

const TOKEN_CATEGORIES: TokenCategory[] = ["sessions", "localRuns", "deployedRuns"]

function counts(
  input: number,
  cacheRead: number,
  cacheWrite: number,
  output: number,
  reasoning: number,
  requests: number,
  costUsd: number,
): TokenCounts {
  return {
    input,
    cacheRead,
    cacheWrite,
    output,
    reasoning,
    total: input + cacheRead + cacheWrite + output + reasoning,
    requests,
    costUsd,
  }
}

const zeroCounts = (): TokenCounts => counts(0, 0, 0, 0, 0, 0, 0)

function addCounts(a: TokenCounts, b: TokenCounts): TokenCounts {
  return counts(
    a.input + b.input,
    a.cacheRead + b.cacheRead,
    a.cacheWrite + b.cacheWrite,
    a.output + b.output,
    a.reasoning + b.reasoning,
    a.requests + b.requests,
    roundMoney(a.costUsd + b.costUsd),
  )
}

const sumCounts = (list: TokenCounts[]) => list.reduce(addCounts, zeroCounts())

function sessionCounts(s: Session): TokenCounts {
  return counts(
    s.inputTokens ?? 0,
    s.cacheReadTokens ?? 0,
    s.cacheWriteTokens ?? 0,
    s.outputTokens ?? 0,
    s.reasoningTokens ?? 0,
    s.requests ?? 0,
    s.costUsd ?? 0,
  )
}

function runCounts(r: Run): TokenCounts {
  return counts(
    r.inputTokens ?? 0,
    r.cacheReadTokens ?? 0,
    r.cacheWriteTokens ?? 0,
    r.outputTokens ?? 0,
    r.reasoningTokens ?? 0,
    r.modelCalls ?? 0,
    r.costUsd ?? 0,
  )
}

function runCategory(r: Run): TokenCategory {
  return r.countsAs === "build" ? "localRuns" : "deployedRuns"
}

/** Cost per million tokens, blended across every token type in the counts. */
export function costPerMillion(c: TokenCounts): number | null {
  return c.total > 0 ? (c.costUsd / c.total) * 1e6 : null
}

export interface PassTokenRow {
  category: TokenCategory
  counts: TokenCounts
}

export interface PassTokens {
  pass: Pass
  rows: PassTokenRow[]
  total: TokenCounts
}

/** Every pass with any sessions or runs, split into the categories that have tokens. */
export const passTokens: PassTokens[] = [...ledger.passes]
  .sort((a, b) => a.number - b.number)
  .map((pass) => {
    const byCategory: Record<TokenCategory, TokenCounts> = {
      sessions: sumCounts(ledger.sessions.filter((s) => s.pass === pass.id).map(sessionCounts)),
      localRuns: zeroCounts(),
      deployedRuns: zeroCounts(),
    }
    for (const r of ledger.runs.filter((run) => run.pass === pass.id)) {
      byCategory[runCategory(r)] = addCounts(byCategory[runCategory(r)], runCounts(r))
    }
    const rows = TOKEN_CATEGORIES.filter((c) => byCategory[c].requests > 0 || byCategory[c].total > 0).map(
      (category) => ({ category, counts: byCategory[category] }),
    )
    return { pass, rows, total: sumCounts(rows.map((r) => r.counts)) }
  })
  .filter((p) => p.rows.length > 0)

/** All passes combined, per category and overall. */
export const tokenTotals = {
  byCategory: Object.fromEntries(
    TOKEN_CATEGORIES.map((category) => [
      category,
      sumCounts(passTokens.flatMap((p) => p.rows.filter((r) => r.category === category).map((r) => r.counts))),
    ]),
  ) as Record<TokenCategory, TokenCounts>,
  all: sumCounts(passTokens.map((p) => p.total)),
  /** The app's own calls: local test runs plus deployed runs. */
  appRuns: sumCounts(
    passTokens.flatMap((p) => p.rows.filter((r) => r.category !== "sessions").map((r) => r.counts)),
  ),
}

export type TokenUse = "Claude Code" | "App"

export interface ModelTokens {
  model: string
  use: TokenUse
  counts: TokenCounts
}

/** Tokens per model and use, since each model has its own prices. */
export const modelTokens: ModelTokens[] = (() => {
  const map = new Map<string, ModelTokens>()
  const add = (model: string, use: TokenUse, c: TokenCounts) => {
    const key = `${use}|${model}`
    const prev = map.get(key)
    map.set(key, { model, use, counts: prev ? addCounts(prev.counts, c) : c })
  }
  for (const s of ledger.sessions) {
    const parts = s.byModel?.filter((m) => m.inputTokens !== undefined) ?? []
    if (parts.length > 0) {
      for (const m of parts) {
        add(
          m.model,
          "Claude Code",
          counts(
            m.inputTokens ?? 0,
            m.cacheReadTokens ?? 0,
            m.cacheWriteTokens ?? 0,
            m.outputTokens ?? 0,
            m.reasoningTokens ?? 0,
            m.requests ?? 0,
            m.costUsd ?? 0,
          ),
        )
      }
    } else {
      add(s.model ?? "unknown model", "Claude Code", sessionCounts(s))
    }
  }
  for (const r of ledger.runs) {
    const appModel = ledger.passes.find((p) => p.id === r.pass)?.appModel
    add(r.model ?? appModel ?? "unknown model", "App", runCounts(r))
  }
  return [...map.values()].sort((a, b) =>
    a.use === b.use ? b.counts.total - a.counts.total : a.use === "Claude Code" ? -1 : 1,
  )
})()

export interface FullRunTokens {
  counts: TokenCounts
  sampleSize: number
  preliminary: boolean
  /** True when the sample is local full runs (the pass has no production run). */
  local: boolean
}

/** Average tokens per full run, from the same runs as `costPerFullRun`. */
export function tokensPerFullRun(passId: string): FullRunTokens | null {
  const passRuns = ledger.runs.filter((r) => r.pass === passId)
  const hosted = passRuns.filter((r) => r.kind === "production" || r.kind === "preview")
  const sample = hosted.length > 0 ? hosted : passRuns.filter((r) => r.kind === "local" && r.fullRun)
  if (sample.length === 0) return null
  const total = sumCounts(sample.map(runCounts))
  const n = sample.length
  return {
    counts: counts(
      total.input / n,
      total.cacheRead / n,
      total.cacheWrite / n,
      total.output / n,
      total.reasoning / n,
      total.requests / n,
      total.costUsd / n,
    ),
    sampleSize: n,
    preliminary: hosted.length === 0 && !passIsComplete(passId),
    local: hosted.length === 0,
  }
}

export interface TokenLevelProjection {
  level: UsageLevel
  runsLabel: string
  perStudentMin: number
  perStudentMax: number
  cohortMin: number
  cohortMax: number
}

export function projectTokenLevels(
  tokensPerRun: number,
  students: number = ledger.students,
): TokenLevelProjection[] {
  return ledger.usageLevels.map((level) => ({
    level,
    runsLabel:
      level.runsMin === level.runsMax ? `${level.runsMin}` : `${level.runsMin} to ${level.runsMax}`,
    perStudentMin: level.runsMin * tokensPerRun,
    perStudentMax: level.runsMax * tokensPerRun,
    cohortMin: level.runsMin * tokensPerRun * students,
    cohortMax: level.runsMax * tokensPerRun * students,
  }))
}
