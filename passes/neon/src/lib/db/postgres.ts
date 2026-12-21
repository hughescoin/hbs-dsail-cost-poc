import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { DEFAULT_V1_INSTRUCTIONS } from '@/lib/domain/catalog';
import { computeRunAggregates } from '@/lib/domain/math';
import type {
  InstructionVersion,
  ModelCallLogRecord,
  NegotiationRecord,
  NegotiationTurnRecord,
  RoleCallBreakdown,
  RunDayRecord,
  RunDetailPayload,
  RunEventRecord,
  RunEventType,
  RunMode,
  RunStatus,
  SimulationRunRecord,
} from '@/lib/domain/types';
import type {
  CreateInstructionInput,
  CreateRunInput,
  SimulationRepository,
  TranscriptFilter,
} from './repository';

type SqlClient = NeonQueryFunction<false, false>;

let cachedSql: SqlClient | null = null;
let schemaPromise: Promise<void> | null = null;

function getSql(): SqlClient {
  if (!cachedSql) {
    const url = process.env.DATABASE_URL?.trim();
    if (!url) {
      throw new Error('DATABASE_URL is not configured for PostgresSimulationRepository.');
    }
    cachedSql = neon(url);
  }
  return cachedSql;
}

async function runSchemaMigrations(sql: SqlClient): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS instruction_versions (
      id TEXT PRIMARY KEY,
      version_number INT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      change_notes TEXT NOT NULL DEFAULT '',
      pricing_instructions TEXT NOT NULL,
      negotiation_instructions TEXT NOT NULL,
      buyer_instructions TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS run_sequences (
      seq_key TEXT PRIMARY KEY,
      last_seq INT NOT NULL DEFAULT 0
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS simulation_runs (
      id TEXT PRIMARY KEY,
      env TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'full',
      is_stub BOOLEAN NOT NULL DEFAULT FALSE,
      workflow_run_id TEXT,
      instruction_version_id TEXT NOT NULL REFERENCES instruction_versions(id),
      model_id TEXT NOT NULL,
      status TEXT NOT NULL,
      current_day INT NOT NULL DEFAULT 0,
      current_negotiation INT NOT NULL DEFAULT 0,
      total_days INT NOT NULL DEFAULT 6,
      negotiations_per_day INT NOT NULL DEFAULT 10,
      max_turns_per_negotiation INT NOT NULL DEFAULT 5,
      total_revenue DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_list_revenue DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_discount_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_sold_cogs DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_spoilage_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_food_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_fixed_fees DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_gross_profit DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_net_profit DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_units_stocked INT NOT NULL DEFAULT 0,
      total_units_sold INT NOT NULL DEFAULT 0,
      total_units_spoiled INT NOT NULL DEFAULT 0,
      sell_through_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
      avg_discount_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
      deals_closed INT NOT NULL DEFAULT 0,
      walkaways INT NOT NULL DEFAULT 0,
      close_rate_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_model_calls INT NOT NULL DEFAULT 0,
      role_calls JSONB NOT NULL DEFAULT '{"pricing":0,"competitor":0,"negotiation":0,"customer":0,"summarizer":0}'::jsonb,
      total_input_tokens INT NOT NULL DEFAULT 0,
      total_output_tokens INT NOT NULL DEFAULT 0,
      total_reasoning_tokens INT NOT NULL DEFAULT 0,
      total_cache_read_tokens INT NOT NULL DEFAULT 0,
      error_code TEXT,
      error_message TEXT,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS run_days (
      run_id TEXT NOT NULL REFERENCES simulation_runs(id) ON DELETE CASCADE,
      day_number INT NOT NULL,
      status TEXT NOT NULL,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (run_id, day_number)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS negotiations (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES simulation_runs(id) ON DELETE CASCADE,
      day_number INT NOT NULL,
      negotiation_index INT NOT NULL,
      customer_persona_id TEXT NOT NULL,
      outcome TEXT NOT NULL,
      discount_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
      profit_contribution DOUBLE PRECISION NOT NULL DEFAULT 0,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (run_id, day_number, negotiation_index)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_negotiations_filter
    ON negotiations (run_id, day_number, customer_persona_id, outcome)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS negotiation_turns (
      id BIGSERIAL PRIMARY KEY,
      negotiation_id TEXT NOT NULL REFERENCES negotiations(id) ON DELETE CASCADE,
      run_id TEXT NOT NULL,
      day_number INT NOT NULL,
      turn_number INT NOT NULL,
      speaker TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (negotiation_id, turn_number, speaker)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS model_call_logs (
      call_key TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES simulation_runs(id) ON DELETE CASCADE,
      day_number INT NOT NULL,
      negotiation_index INT,
      agent_role TEXT NOT NULL,
      input_tokens INT NOT NULL DEFAULT 0,
      output_tokens INT NOT NULL DEFAULT 0,
      reasoning_tokens INT NOT NULL DEFAULT 0,
      cache_read_tokens INT NOT NULL DEFAULT 0,
      latency_ms INT NOT NULL DEFAULT 0,
      generation_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_model_call_logs_run
    ON model_call_logs (run_id, day_number)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS run_events (
      seq BIGSERIAL PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES simulation_runs(id) ON DELETE CASCADE,
      day_number INT,
      negotiation_index INT,
      event_type TEXT NOT NULL,
      payload JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_run_events_run_seq
    ON run_events (run_id, seq)
  `;

  // Auto-seed v1 instructions idempotently
  await sql`
    INSERT INTO instruction_versions (
      id, version_number, label, change_notes,
      pricing_instructions, negotiation_instructions, buyer_instructions
    ) VALUES (
      ${DEFAULT_V1_INSTRUCTIONS.id},
      ${DEFAULT_V1_INSTRUCTIONS.versionNumber},
      ${DEFAULT_V1_INSTRUCTIONS.label},
      ${DEFAULT_V1_INSTRUCTIONS.changeNotes},
      ${DEFAULT_V1_INSTRUCTIONS.pricingInstructions},
      ${DEFAULT_V1_INSTRUCTIONS.negotiationInstructions},
      ${DEFAULT_V1_INSTRUCTIONS.buyerInstructions}
    )
    ON CONFLICT (id) DO NOTHING
  `;
}

async function ensureSchema(): Promise<SqlClient> {
  const sql = getSql();
  if (!schemaPromise) {
    schemaPromise = runSchemaMigrations(sql).catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
  return sql;
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function toNullableIso(value: unknown): string | null {
  if (!value) return null;
  return toIso(value);
}

function mapInstructionRow(row: Record<string, unknown>): InstructionVersion {
  return {
    id: String(row.id),
    versionNumber: Number(row.version_number),
    label: String(row.label),
    changeNotes: String(row.change_notes ?? ''),
    pricingInstructions: String(row.pricing_instructions),
    negotiationInstructions: String(row.negotiation_instructions),
    buyerInstructions: String(row.buyer_instructions),
    createdAt: toIso(row.created_at),
  };
}

function mapRunRow(row: Record<string, unknown>): SimulationRunRecord {
  const startedAt = toIso(row.started_at);
  const completedAt = toNullableIso(row.completed_at);
  const durationMs = completedAt
    ? Math.max(0, new Date(completedAt).getTime() - new Date(startedAt).getTime())
    : null;
  const rawRoleCalls = (row.role_calls ?? {}) as Partial<RoleCallBreakdown>;

  return {
    id: String(row.id),
    env: String(row.env),
    mode: String(row.mode) as RunMode,
    isStub: Boolean(row.is_stub),
    workflowRunId: row.workflow_run_id ? String(row.workflow_run_id) : null,
    instructionVersionId: String(row.instruction_version_id),
    modelId: String(row.model_id),
    status: String(row.status) as RunStatus,
    currentDay: Number(row.current_day ?? 0),
    currentNegotiation: Number(row.current_negotiation ?? 0),
    totalDays: Number(row.total_days ?? 6),
    negotiationsPerDay: Number(row.negotiations_per_day ?? 10),
    maxTurnsPerNegotiation: Number(row.max_turns_per_negotiation ?? 5),
    totalRevenue: Number(row.total_revenue ?? 0),
    totalListRevenue: Number(row.total_list_revenue ?? 0),
    totalDiscountUsd: Number(row.total_discount_usd ?? 0),
    totalSoldCogs: Number(row.total_sold_cogs ?? 0),
    totalSpoilageCost: Number(row.total_spoilage_cost ?? 0),
    totalFoodCost: Number(row.total_food_cost ?? 0),
    totalFixedFees: Number(row.total_fixed_fees ?? 0),
    totalGrossProfit: Number(row.total_gross_profit ?? 0),
    totalNetProfit: Number(row.total_net_profit ?? 0),
    totalUnitsStocked: Number(row.total_units_stocked ?? 0),
    totalUnitsSold: Number(row.total_units_sold ?? 0),
    totalUnitsSpoiled: Number(row.total_units_spoiled ?? 0),
    sellThroughPct: Number(row.sell_through_pct ?? 0),
    avgDiscountPct: Number(row.avg_discount_pct ?? 0),
    dealsClosed: Number(row.deals_closed ?? 0),
    walkaways: Number(row.walkaways ?? 0),
    closeRatePct: Number(row.close_rate_pct ?? 0),
    totalModelCalls: Number(row.total_model_calls ?? 0),
    roleCalls: {
      pricing: Number(rawRoleCalls.pricing ?? 0),
      competitor: Number(rawRoleCalls.competitor ?? 0),
      negotiation: Number(rawRoleCalls.negotiation ?? 0),
      customer: Number(rawRoleCalls.customer ?? 0),
      summarizer: Number(rawRoleCalls.summarizer ?? 0),
    },
    totalInputTokens: Number(row.total_input_tokens ?? 0),
    totalOutputTokens: Number(row.total_output_tokens ?? 0),
    totalReasoningTokens: Number(row.total_reasoning_tokens ?? 0),
    totalCacheReadTokens: Number(row.total_cache_read_tokens ?? 0),
    errorCode: row.error_code ? String(row.error_code) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    startedAt,
    completedAt,
    updatedAt: toIso(row.updated_at),
    durationMs,
  };
}

export class PostgresSimulationRepository implements SimulationRepository {
  readonly kind = 'postgres' as const;

  async listInstructionVersions(): Promise<InstructionVersion[]> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT * FROM instruction_versions ORDER BY version_number ASC
    `;
    return rows.map((r) => mapInstructionRow(r as Record<string, unknown>));
  }

  async getInstructionVersion(id: string): Promise<InstructionVersion | null> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT * FROM instruction_versions WHERE id = ${id} LIMIT 1
    `;
    if (rows.length === 0) return null;
    return mapInstructionRow(rows[0] as Record<string, unknown>);
  }

  async createInstructionVersion(
    input: CreateInstructionInput,
  ): Promise<InstructionVersion> {
    const sql = await ensureSchema();
    const nextRows = await sql`
      SELECT COALESCE(MAX(version_number), 0) + 1 AS next_num FROM instruction_versions
    `;
    const versionNumber = Number((nextRows[0] as Record<string, unknown>).next_num);
    const id = `v${versionNumber}`;
    const label = input.label.trim() || `v${versionNumber} — Iteration ${versionNumber}`;
    const inserted = await sql`
      INSERT INTO instruction_versions (
        id, version_number, label, change_notes,
        pricing_instructions, negotiation_instructions, buyer_instructions
      ) VALUES (
        ${id}, ${versionNumber}, ${label}, ${input.changeNotes.trim()},
        ${input.pricingInstructions}, ${input.negotiationInstructions}, ${input.buyerInstructions}
      )
      RETURNING *
    `;
    return mapInstructionRow(inserted[0] as Record<string, unknown>);
  }

  async createRun(input: CreateRunInput): Promise<SimulationRunRecord> {
    const sql = await ensureSchema();
    const seqKey =
      input.env === 'production' && input.mode !== 'full'
        ? 'production_smoke'
        : input.env;

    const seqRows = await sql`
      INSERT INTO run_sequences (seq_key, last_seq)
      VALUES (${seqKey}, 1)
      ON CONFLICT (seq_key)
      DO UPDATE SET last_seq = run_sequences.last_seq + 1
      RETURNING last_seq
    `;
    const seqNum = Number((seqRows[0] as Record<string, unknown>).last_seq);

    let runId: string;
    if (input.env === 'production') {
      runId = input.mode === 'full' ? `${seqNum}` : `smoke-${seqNum}`;
    } else if (input.env === 'preview') {
      runId = `preview-${seqNum}`;
    } else {
      runId = `dev-${seqNum}`;
    }

    const inserted = await sql`
      INSERT INTO simulation_runs (
        id, env, mode, is_stub, instruction_version_id, model_id,
        status, total_days, negotiations_per_day, max_turns_per_negotiation
      ) VALUES (
        ${runId}, ${input.env}, ${input.mode}, ${input.isStub},
        ${input.instructionVersionId}, ${input.modelId},
        'queued', ${input.totalDays}, ${input.negotiationsPerDay}, ${input.maxTurnsPerNegotiation}
      )
      RETURNING *
    `;
    return mapRunRow(inserted[0] as Record<string, unknown>);
  }

  async listRuns(envFilter?: string): Promise<SimulationRunRecord[]> {
    const sql = await ensureSchema();
    const rows = envFilter && envFilter !== 'all'
      ? await sql`
          SELECT * FROM simulation_runs
          WHERE env = ${envFilter}
          ORDER BY started_at DESC
          LIMIT 100
        `
      : await sql`
          SELECT * FROM simulation_runs
          ORDER BY started_at DESC
          LIMIT 100
        `;
    return rows.map((r) => mapRunRow(r as Record<string, unknown>));
  }

  async getRun(runId: string): Promise<SimulationRunRecord | null> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT * FROM simulation_runs WHERE id = ${runId} LIMIT 1
    `;
    if (rows.length === 0) return null;
    return mapRunRow(rows[0] as Record<string, unknown>);
  }

  async getRunDetail(runId: string): Promise<RunDetailPayload | null> {
    const run = await this.getRun(runId);
    if (!run) return null;
    const [instructionVersion, days, negotiations] = await Promise.all([
      this.getInstructionVersion(run.instructionVersionId),
      this.listRunDays(runId),
      this.listNegotiations(runId, undefined, false),
    ]);
    if (!instructionVersion) return null;
    return { run, instructionVersion, days, negotiations };
  }

  async updateRunProgress(
    runId: string,
    patch: Partial<
      Pick<
        SimulationRunRecord,
        'status' | 'workflowRunId' | 'currentDay' | 'currentNegotiation'
      >
    >,
  ): Promise<void> {
    const sql = await ensureSchema();
    const current = await this.getRun(runId);
    if (!current) return;
    await sql`
      UPDATE simulation_runs
      SET
        status = ${patch.status ?? current.status},
        workflow_run_id = ${patch.workflowRunId !== undefined ? patch.workflowRunId : current.workflowRunId},
        current_day = ${patch.currentDay ?? current.currentDay},
        current_negotiation = ${patch.currentNegotiation ?? current.currentNegotiation},
        updated_at = NOW()
      WHERE id = ${runId}
    `;
  }

  async upsertRunDay(day: RunDayRecord): Promise<void> {
    const sql = await ensureSchema();
    const payload = JSON.stringify(day);
    await sql`
      INSERT INTO run_days (run_id, day_number, status, data, updated_at)
      VALUES (${day.runId}, ${day.dayNumber}, ${day.status}, ${payload}::jsonb, NOW())
      ON CONFLICT (run_id, day_number)
      DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()
    `;
  }

  async getRunDay(runId: string, dayNumber: number): Promise<RunDayRecord | null> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT data FROM run_days WHERE run_id = ${runId} AND day_number = ${dayNumber} LIMIT 1
    `;
    if (rows.length === 0) return null;
    return (rows[0] as { data: RunDayRecord }).data;
  }

  async listRunDays(runId: string): Promise<RunDayRecord[]> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT data FROM run_days WHERE run_id = ${runId} ORDER BY day_number ASC
    `;
    return rows.map((r) => (r as { data: RunDayRecord }).data);
  }

  async upsertNegotiation(neg: NegotiationRecord): Promise<void> {
    const sql = await ensureSchema();
    const { turns: _omitTurns, ...clean } = neg;
    void _omitTurns;
    const payload = JSON.stringify(clean);
    await sql`
      INSERT INTO negotiations (
        id, run_id, day_number, negotiation_index, customer_persona_id,
        outcome, discount_pct, profit_contribution, data, updated_at
      ) VALUES (
        ${neg.id}, ${neg.runId}, ${neg.dayNumber}, ${neg.negotiationIndex},
        ${neg.customerPersonaId}, ${neg.outcome}, ${neg.discountPct},
        ${neg.profitContribution}, ${payload}::jsonb, NOW()
      )
      ON CONFLICT (id)
      DO UPDATE SET
        outcome = EXCLUDED.outcome,
        discount_pct = EXCLUDED.discount_pct,
        profit_contribution = EXCLUDED.profit_contribution,
        data = EXCLUDED.data,
        updated_at = NOW()
    `;
  }

  async getNegotiation(negotiationId: string): Promise<NegotiationRecord | null> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT data FROM negotiations WHERE id = ${negotiationId} LIMIT 1
    `;
    if (rows.length === 0) return null;
    return (rows[0] as { data: NegotiationRecord }).data;
  }

  async listNegotiations(
    runId: string,
    filter?: TranscriptFilter,
    includeTurns = false,
  ): Promise<NegotiationRecord[]> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT data FROM negotiations
      WHERE run_id = ${runId}
      ORDER BY day_number ASC, negotiation_index ASC
    `;
    let items = rows.map((r) => (r as { data: NegotiationRecord }).data);

    if (includeTurns && items.length > 0) {
      const turnRows = await sql`
        SELECT negotiation_id, data FROM negotiation_turns
        WHERE run_id = ${runId}
        ORDER BY turn_number ASC, CASE WHEN speaker = 'customer' THEN 0 ELSE 1 END ASC, id ASC
      `;
      const byNeg = new Map<string, NegotiationTurnRecord[]>();
      for (const tr of turnRows) {
        const rec = tr as { negotiation_id: string; data: NegotiationTurnRecord };
        const arr = byNeg.get(rec.negotiation_id) ?? [];
        arr.push(rec.data);
        byNeg.set(rec.negotiation_id, arr);
      }
      items = items.map((item) => ({
        ...item,
        turns: byNeg.get(item.id) ?? [],
      }));
    }

    if (filter?.day) {
      items = items.filter((n) => n.dayNumber === filter.day);
    }
    if (filter?.persona) {
      items = items.filter((n) => n.customerPersonaId === filter.persona);
    }
    if (filter?.outcome) {
      items = items.filter((n) => n.outcome === filter.outcome);
    }
    if (filter?.q?.trim()) {
      const q = filter.q.trim().toLowerCase();
      items = items.filter((n) => {
        if (n.customerName.toLowerCase().includes(q)) return true;
        if (n.arrivalContext.toLowerCase().includes(q)) return true;
        if (n.turns?.some((t) => t.message.toLowerCase().includes(q))) return true;
        return false;
      });
    }

    if (filter?.sort === 'profit_desc') {
      items.sort((a, b) => b.profitContribution - a.profitContribution);
    } else if (filter?.sort === 'discount_desc') {
      items.sort((a, b) => b.discountPct - a.discountPct);
    }

    return items;
  }

  async saveTurnIdempotent(turn: NegotiationTurnRecord): Promise<void> {
    const sql = await ensureSchema();
    const payload = JSON.stringify(turn);
    await sql`
      INSERT INTO negotiation_turns (
        negotiation_id, run_id, day_number, turn_number, speaker, data
      ) VALUES (
        ${turn.negotiationId}, ${turn.runId}, ${turn.dayNumber},
        ${turn.turnNumber}, ${turn.speaker}, ${payload}::jsonb
      )
      ON CONFLICT (negotiation_id, turn_number, speaker) DO NOTHING
    `;
  }

  async listTurnsForNegotiation(
    negotiationId: string,
  ): Promise<NegotiationTurnRecord[]> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT data FROM negotiation_turns
      WHERE negotiation_id = ${negotiationId}
      ORDER BY turn_number ASC, CASE WHEN speaker = 'customer' THEN 0 ELSE 1 END ASC, id ASC
    `;
    return rows.map((r) => (r as { data: NegotiationTurnRecord }).data);
  }

  async recordModelCallIdempotent(call: ModelCallLogRecord): Promise<void> {
    const sql = await ensureSchema();
    await sql`
      INSERT INTO model_call_logs (
        call_key, run_id, day_number, negotiation_index, agent_role,
        input_tokens, output_tokens, reasoning_tokens, cache_read_tokens,
        latency_ms, generation_id
      ) VALUES (
        ${call.callKey}, ${call.runId}, ${call.dayNumber}, ${call.negotiationIndex},
        ${call.agentRole}, ${call.inputTokens}, ${call.outputTokens},
        ${call.reasoningTokens}, ${call.cacheReadTokens}, ${call.latencyMs},
        ${call.generationId}
      )
      ON CONFLICT (call_key) DO NOTHING
    `;
  }

  async settleNegotiationAndSyncDay(
    negotiation: NegotiationRecord,
    updatedDay: RunDayRecord,
  ): Promise<SimulationRunRecord> {
    const sql = await ensureSchema();
    const { turns: _omitTurns, ...cleanNeg } = negotiation;
    void _omitTurns;
    const negJson = JSON.stringify(cleanNeg);
    const dayJson = JSON.stringify(updatedDay);

    // Atomic transaction via Neon HTTP batch transaction (C3)
    await sql.transaction([
      sql`
        INSERT INTO negotiations (
          id, run_id, day_number, negotiation_index, customer_persona_id,
          outcome, discount_pct, profit_contribution, data, updated_at
        ) VALUES (
          ${negotiation.id}, ${negotiation.runId}, ${negotiation.dayNumber},
          ${negotiation.negotiationIndex}, ${negotiation.customerPersonaId},
          ${negotiation.outcome}, ${negotiation.discountPct},
          ${negotiation.profitContribution}, ${negJson}::jsonb, NOW()
        )
        ON CONFLICT (id)
        DO UPDATE SET
          outcome = EXCLUDED.outcome,
          discount_pct = EXCLUDED.discount_pct,
          profit_contribution = EXCLUDED.profit_contribution,
          data = EXCLUDED.data,
          updated_at = NOW()
      `,
      sql`
        INSERT INTO run_days (run_id, day_number, status, data, updated_at)
        VALUES (${updatedDay.runId}, ${updatedDay.dayNumber}, ${updatedDay.status}, ${dayJson}::jsonb, NOW())
        ON CONFLICT (run_id, day_number)
        DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data, updated_at = NOW()
      `,
    ]);

    return this.syncRunAggregates(negotiation.runId);
  }

  async syncRunAggregates(runId: string): Promise<SimulationRunRecord> {
    const sql = await ensureSchema();
    const [days, callRows] = await Promise.all([
      this.listRunDays(runId),
      sql`
        SELECT
          agent_role,
          COUNT(*)::int AS cnt,
          COALESCE(SUM(input_tokens), 0)::int AS input_sum,
          COALESCE(SUM(output_tokens), 0)::int AS output_sum,
          COALESCE(SUM(reasoning_tokens), 0)::int AS reasoning_sum,
          COALESCE(SUM(cache_read_tokens), 0)::int AS cache_sum
        FROM model_call_logs
        WHERE run_id = ${runId}
        GROUP BY agent_role
      `,
    ]);

    const agg = computeRunAggregates(days);
    const roleCalls: RoleCallBreakdown = {
      pricing: 0,
      competitor: 0,
      negotiation: 0,
      customer: 0,
      summarizer: 0,
    };
    let totalModelCalls = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalReasoningTokens = 0;
    let totalCacheReadTokens = 0;

    for (const row of callRows) {
      const r = row as Record<string, unknown>;
      const role = String(r.agent_role) as keyof RoleCallBreakdown;
      const cnt = Number(r.cnt ?? 0);
      if (role in roleCalls) roleCalls[role] = cnt;
      totalModelCalls += cnt;
      totalInputTokens += Number(r.input_sum ?? 0);
      totalOutputTokens += Number(r.output_sum ?? 0);
      totalReasoningTokens += Number(r.reasoning_sum ?? 0);
      totalCacheReadTokens += Number(r.cache_sum ?? 0);
    }

    const updated = await sql`
      UPDATE simulation_runs
      SET
        total_revenue = ${agg.totalRevenue},
        total_list_revenue = ${agg.totalListRevenue},
        total_discount_usd = ${agg.totalDiscountUsd},
        total_sold_cogs = ${agg.totalSoldCogs},
        total_spoilage_cost = ${agg.totalSpoilageCost},
        total_food_cost = ${agg.totalFoodCost},
        total_fixed_fees = ${agg.totalFixedFees},
        total_gross_profit = ${agg.totalGrossProfit},
        total_net_profit = ${agg.totalNetProfit},
        total_units_stocked = ${agg.totalUnitsStocked},
        total_units_sold = ${agg.totalUnitsSold},
        total_units_spoiled = ${agg.totalUnitsSpoiled},
        sell_through_pct = ${agg.sellThroughPct},
        avg_discount_pct = ${agg.avgDiscountPct},
        deals_closed = ${agg.dealsClosed},
        walkaways = ${agg.walkaways},
        close_rate_pct = ${agg.closeRatePct},
        total_model_calls = ${totalModelCalls},
        role_calls = ${JSON.stringify(roleCalls)}::jsonb,
        total_input_tokens = ${totalInputTokens},
        total_output_tokens = ${totalOutputTokens},
        total_reasoning_tokens = ${totalReasoningTokens},
        total_cache_read_tokens = ${totalCacheReadTokens},
        updated_at = NOW()
      WHERE id = ${runId}
      RETURNING *
    `;
    return mapRunRow(updated[0] as Record<string, unknown>);
  }

  async markRunTerminal(params: {
    runId: string;
    status: Extract<RunStatus, 'completed' | 'budget_reached' | 'failed'>;
    errorCode?: string | null;
    errorMessage?: string | null;
    onlyIfActive?: boolean;
  }): Promise<boolean> {
    const sql = await ensureSchema();
    const rows = params.onlyIfActive
      ? await sql`
          UPDATE simulation_runs
          SET
            status = ${params.status},
            error_code = ${params.errorCode ?? null},
            error_message = ${params.errorMessage ?? null},
            completed_at = COALESCE(completed_at, NOW()),
            updated_at = NOW()
          WHERE id = ${params.runId} AND status IN ('queued', 'running')
          RETURNING id
        `
      : await sql`
          UPDATE simulation_runs
          SET
            status = ${params.status},
            error_code = ${params.errorCode ?? null},
            error_message = ${params.errorMessage ?? null},
            completed_at = COALESCE(completed_at, NOW()),
            updated_at = NOW()
          WHERE id = ${params.runId}
          RETURNING id
        `;
    return rows.length > 0;
  }

  async appendEvent(params: {
    runId: string;
    dayNumber: number | null;
    negotiationIndex: number | null;
    eventType: RunEventType;
    payload: Record<string, unknown>;
  }): Promise<RunEventRecord> {
    const sql = await ensureSchema();
    const inserted = await sql`
      INSERT INTO run_events (run_id, day_number, negotiation_index, event_type, payload)
      VALUES (
        ${params.runId},
        ${params.dayNumber},
        ${params.negotiationIndex},
        ${params.eventType},
        ${JSON.stringify(params.payload)}::jsonb
      )
      RETURNING seq, run_id, day_number, negotiation_index, event_type, payload, created_at
    `;
    const row = inserted[0] as Record<string, unknown>;
    return {
      seq: Number(row.seq),
      runId: String(row.run_id),
      dayNumber: row.day_number === null ? null : Number(row.day_number),
      negotiationIndex:
        row.negotiation_index === null ? null : Number(row.negotiation_index),
      eventType: String(row.event_type) as RunEventType,
      payload: (row.payload ?? {}) as Record<string, unknown>,
      createdAt: toIso(row.created_at),
    };
  }

  async listEventsAfter(runId: string, afterSeq: number): Promise<RunEventRecord[]> {
    const sql = await ensureSchema();
    const rows = await sql`
      SELECT seq, run_id, day_number, negotiation_index, event_type, payload, created_at
      FROM run_events
      WHERE run_id = ${runId} AND seq > ${afterSeq}
      ORDER BY seq ASC
      LIMIT 200
    `;
    return rows.map((r) => {
      const row = r as Record<string, unknown>;
      return {
        seq: Number(row.seq),
        runId: String(row.run_id),
        dayNumber: row.day_number === null ? null : Number(row.day_number),
        negotiationIndex:
          row.negotiation_index === null ? null : Number(row.negotiation_index),
        eventType: String(row.event_type) as RunEventType,
        payload: (row.payload ?? {}) as Record<string, unknown>,
        createdAt: toIso(row.created_at),
      };
    });
  }
}
