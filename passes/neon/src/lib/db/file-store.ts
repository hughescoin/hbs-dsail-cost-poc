import fs from 'node:fs/promises';
import path from 'node:path';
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
  RunStatus,
  SimulationRunRecord,
} from '@/lib/domain/types';
import type {
  CreateInstructionInput,
  CreateRunInput,
  SimulationRepository,
  TranscriptFilter,
} from './repository';

interface FileStoreData {
  instructions: InstructionVersion[];
  sequences: Record<string, number>;
  runs: Record<string, SimulationRunRecord>;
  days: Record<string, RunDayRecord>; // `${runId}:${dayNumber}`
  negotiations: Record<string, NegotiationRecord>;
  turns: Record<string, NegotiationTurnRecord>; // `${negId}:${turn}:${speaker}`
  modelCalls: Record<string, ModelCallLogRecord>;
  events: RunEventRecord[];
  lastEventSeq: number;
}

function emptyStore(): FileStoreData {
  return {
    instructions: [
      {
        ...DEFAULT_V1_INSTRUCTIONS,
        createdAt: new Date().toISOString(),
      },
    ],
    sequences: {},
    runs: {},
    days: {},
    negotiations: {},
    turns: {},
    modelCalls: {},
    events: [],
    lastEventSeq: 0,
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function withMutex<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

const storeCache = new Map<string, { mtimeMs: number; data: FileStoreData }>();

export class FileSimulationRepository implements SimulationRepository {
  readonly kind = 'file' as const;
  private readonly filePath: string;

  constructor(customPath?: string) {
    this.filePath =
      customPath ||
      process.env.SIMULATION_FILE_PATH ||
      path.join(process.cwd(), '.data', 'sim-store.json');
  }

  private async readStoreRaw(): Promise<FileStoreData> {
    try {
      const stat = await fs.stat(this.filePath);
      const cached = storeCache.get(this.filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        return cached.data;
      }
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as FileStoreData;
      if (!Array.isArray(parsed.instructions) || parsed.instructions.length === 0) {
        parsed.instructions = emptyStore().instructions;
      }
      storeCache.set(this.filePath, { mtimeMs: stat.mtimeMs, data: parsed });
      return parsed;
    } catch {
      const initial = emptyStore();
      await this.writeStore(initial);
      return initial;
    }
  }

  private async readStore(): Promise<FileStoreData> {
    try {
      const stat = await fs.stat(this.filePath);
      const cached = storeCache.get(this.filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        return cached.data;
      }
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as FileStoreData;
      if (!Array.isArray(parsed.instructions) || parsed.instructions.length === 0) {
        parsed.instructions = emptyStore().instructions;
      }
      storeCache.set(this.filePath, { mtimeMs: stat.mtimeMs, data: parsed });
      return parsed;
    } catch {
      return withMutex(() => this.readStoreRaw());
    }
  }

  private async writeStore(data: FileStoreData): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const nonce = Math.random().toString(36).slice(2, 10);
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.${nonce}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data), 'utf8');
    await fs.rename(tmp, this.filePath);
    const stat = await fs.stat(this.filePath).catch(() => null);
    if (stat) {
      storeCache.set(this.filePath, { mtimeMs: stat.mtimeMs, data });
    }
  }

  async listInstructionVersions(): Promise<InstructionVersion[]> {
    const store = await this.readStore();
    return [...store.instructions].sort((a, b) => a.versionNumber - b.versionNumber);
  }

  async getInstructionVersion(id: string): Promise<InstructionVersion | null> {
    const store = await this.readStore();
    return store.instructions.find((v) => v.id === id) ?? null;
  }

  async createInstructionVersion(
    input: CreateInstructionInput,
  ): Promise<InstructionVersion> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const maxNum = store.instructions.reduce(
        (m, v) => Math.max(m, v.versionNumber),
        0,
      );
      const versionNumber = maxNum + 1;
      const version: InstructionVersion = {
        id: `v${versionNumber}`,
        versionNumber,
        label: input.label.trim() || `v${versionNumber} — Iteration ${versionNumber}`,
        changeNotes: input.changeNotes.trim(),
        pricingInstructions: input.pricingInstructions,
        negotiationInstructions: input.negotiationInstructions,
        buyerInstructions: input.buyerInstructions,
        createdAt: new Date().toISOString(),
      };
      store.instructions.push(version);
      await this.writeStore(store);
      return version;
    });
  }

  async createRun(input: CreateRunInput): Promise<SimulationRunRecord> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const seqKey =
        input.env === 'production' && input.mode !== 'full'
          ? 'production_smoke'
          : input.env;
      const seqNum = (store.sequences[seqKey] ?? 0) + 1;
      store.sequences[seqKey] = seqNum;

      let runId: string;
      if (input.env === 'production') {
        runId = input.mode === 'full' ? `${seqNum}` : `smoke-${seqNum}`;
      } else if (input.env === 'preview') {
        runId = `preview-${seqNum}`;
      } else {
        runId = `dev-${seqNum}`;
      }

      const now = new Date().toISOString();
      const run: SimulationRunRecord = {
        id: runId,
        env: input.env,
        mode: input.mode,
        isStub: input.isStub,
        workflowRunId: null,
        instructionVersionId: input.instructionVersionId,
        modelId: input.modelId,
        status: 'queued',
        currentDay: 0,
        currentNegotiation: 0,
        totalDays: input.totalDays,
        negotiationsPerDay: input.negotiationsPerDay,
        maxTurnsPerNegotiation: input.maxTurnsPerNegotiation,
        totalRevenue: 0,
        totalListRevenue: 0,
        totalDiscountUsd: 0,
        totalSoldCogs: 0,
        totalSpoilageCost: 0,
        totalFoodCost: 0,
        totalFixedFees: 0,
        totalGrossProfit: 0,
        totalNetProfit: 0,
        totalUnitsStocked: 0,
        totalUnitsSold: 0,
        totalUnitsSpoiled: 0,
        sellThroughPct: 0,
        avgDiscountPct: 0,
        dealsClosed: 0,
        walkaways: 0,
        closeRatePct: 0,
        totalModelCalls: 0,
        roleCalls: {
          pricing: 0,
          competitor: 0,
          negotiation: 0,
          customer: 0,
          summarizer: 0,
        },
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalReasoningTokens: 0,
        totalCacheReadTokens: 0,
        errorCode: null,
        errorMessage: null,
        startedAt: now,
        completedAt: null,
        updatedAt: now,
        durationMs: null,
      };
      store.runs[runId] = run;
      await this.writeStore(store);
      return run;
    });
  }

  async listRuns(envFilter?: string): Promise<SimulationRunRecord[]> {
    const store = await this.readStore();
    let list = Object.values(store.runs);
    if (envFilter && envFilter !== 'all') {
      list = list.filter((r) => r.env === envFilter);
    }
    return list.sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    );
  }

  async getRun(runId: string): Promise<SimulationRunRecord | null> {
    const store = await this.readStore();
    return store.runs[runId] ?? null;
  }

  async getRunDetail(runId: string): Promise<RunDetailPayload | null> {
    const store = await this.readStore();
    const run = store.runs[runId];
    if (!run) return null;
    const instructionVersion = store.instructions.find(
      (v) => v.id === run.instructionVersionId,
    );
    if (!instructionVersion) return null;
    const days = Object.values(store.days)
      .filter((d) => d.runId === runId)
      .sort((a, b) => a.dayNumber - b.dayNumber);
    const negotiations = Object.values(store.negotiations)
      .filter((n) => n.runId === runId)
      .sort((a, b) =>
        a.dayNumber !== b.dayNumber
          ? a.dayNumber - b.dayNumber
          : a.negotiationIndex - b.negotiationIndex,
      );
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
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const run = store.runs[runId];
      if (!run) return;
      store.runs[runId] = {
        ...run,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await this.writeStore(store);
    });
  }

  async upsertRunDay(day: RunDayRecord): Promise<void> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      store.days[`${day.runId}:${day.dayNumber}`] = day;
      await this.writeStore(store);
    });
  }

  async getRunDay(runId: string, dayNumber: number): Promise<RunDayRecord | null> {
    const store = await this.readStore();
    return store.days[`${runId}:${dayNumber}`] ?? null;
  }

  async listRunDays(runId: string): Promise<RunDayRecord[]> {
    const store = await this.readStore();
    return Object.values(store.days)
      .filter((d) => d.runId === runId)
      .sort((a, b) => a.dayNumber - b.dayNumber);
  }

  async upsertNegotiation(neg: NegotiationRecord): Promise<void> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const { turns: _omit, ...clean } = neg;
      void _omit;
      store.negotiations[neg.id] = clean;
      await this.writeStore(store);
    });
  }

  async getNegotiation(negotiationId: string): Promise<NegotiationRecord | null> {
    const store = await this.readStore();
    return store.negotiations[negotiationId] ?? null;
  }

  async listNegotiations(
    runId: string,
    filter?: TranscriptFilter,
    includeTurns = false,
  ): Promise<NegotiationRecord[]> {
    const store = await this.readStore();
    let items = Object.values(store.negotiations)
      .filter((n) => n.runId === runId)
      .sort((a, b) =>
        a.dayNumber !== b.dayNumber
          ? a.dayNumber - b.dayNumber
          : a.negotiationIndex - b.negotiationIndex,
      );

    if (includeTurns) {
      const turnsByNeg = new Map<string, NegotiationTurnRecord[]>();
      for (const t of Object.values(store.turns)) {
        if (t.runId !== runId) continue;
        const arr = turnsByNeg.get(t.negotiationId) ?? [];
        arr.push(t);
        turnsByNeg.set(t.negotiationId, arr);
      }
      for (const arr of turnsByNeg.values()) {
        arr.sort((a, b) =>
          a.turnNumber !== b.turnNumber
            ? a.turnNumber - b.turnNumber
            : a.speaker === 'customer'
              ? -1
              : 1,
        );
      }
      items = items.map((n) => ({ ...n, turns: turnsByNeg.get(n.id) ?? [] }));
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
      items = items.filter(
        (n) =>
          n.customerName.toLowerCase().includes(q) ||
          n.arrivalContext.toLowerCase().includes(q) ||
          Boolean(n.turns?.some((t) => t.message.toLowerCase().includes(q))),
      );
    }
    if (filter?.sort === 'profit_desc') {
      items.sort((a, b) => b.profitContribution - a.profitContribution);
    } else if (filter?.sort === 'discount_desc') {
      items.sort((a, b) => b.discountPct - a.discountPct);
    }
    return items;
  }

  async saveTurnIdempotent(turn: NegotiationTurnRecord): Promise<void> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const key = `${turn.negotiationId}:${turn.turnNumber}:${turn.speaker}`;
      if (!store.turns[key]) {
        store.turns[key] = turn;
        await this.writeStore(store);
      }
    });
  }

  async listTurnsForNegotiation(
    negotiationId: string,
  ): Promise<NegotiationTurnRecord[]> {
    const store = await this.readStore();
    return Object.values(store.turns)
      .filter((t) => t.negotiationId === negotiationId)
      .sort((a, b) =>
        a.turnNumber !== b.turnNumber
          ? a.turnNumber - b.turnNumber
          : a.speaker === 'customer'
            ? -1
            : 1,
      );
  }

  async recordModelCallIdempotent(call: ModelCallLogRecord): Promise<void> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      if (!store.modelCalls[call.callKey]) {
        store.modelCalls[call.callKey] = call;
        await this.writeStore(store);
      }
    });
  }

  private recomputeRunOnStore(store: FileStoreData, runId: string): SimulationRunRecord {
    const run = store.runs[runId];
    const days = Object.values(store.days)
      .filter((d) => d.runId === runId)
      .sort((a, b) => a.dayNumber - b.dayNumber);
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

    for (const call of Object.values(store.modelCalls)) {
      if (call.runId !== runId) continue;
      roleCalls[call.agentRole] += 1;
      totalModelCalls += 1;
      totalInputTokens += call.inputTokens;
      totalOutputTokens += call.outputTokens;
      totalReasoningTokens += call.reasoningTokens;
      totalCacheReadTokens += call.cacheReadTokens;
    }

    const updated: SimulationRunRecord = {
      ...run,
      ...agg,
      totalModelCalls,
      roleCalls,
      totalInputTokens,
      totalOutputTokens,
      totalReasoningTokens,
      totalCacheReadTokens,
      updatedAt: new Date().toISOString(),
    };
    store.runs[runId] = updated;
    return updated;
  }

  async settleNegotiationAndSyncDay(
    negotiation: NegotiationRecord,
    updatedDay: RunDayRecord,
  ): Promise<SimulationRunRecord> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const { turns: _omit, ...clean } = negotiation;
      void _omit;
      store.negotiations[negotiation.id] = clean;
      store.days[`${updatedDay.runId}:${updatedDay.dayNumber}`] = updatedDay;
      const run = this.recomputeRunOnStore(store, negotiation.runId);
      await this.writeStore(store);
      return run;
    });
  }

  async syncRunAggregates(runId: string): Promise<SimulationRunRecord> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const run = this.recomputeRunOnStore(store, runId);
      await this.writeStore(store);
      return run;
    });
  }

  async markRunTerminal(params: {
    runId: string;
    status: Extract<RunStatus, 'completed' | 'budget_reached' | 'failed'>;
    errorCode?: string | null;
    errorMessage?: string | null;
    onlyIfActive?: boolean;
  }): Promise<boolean> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      const run = store.runs[params.runId];
      if (!run) return false;
      if (params.onlyIfActive && run.status !== 'queued' && run.status !== 'running') {
        return false;
      }
      const completedAt = run.completedAt ?? new Date().toISOString();
      const durationMs = Math.max(
        0,
        new Date(completedAt).getTime() - new Date(run.startedAt).getTime(),
      );
      store.runs[params.runId] = {
        ...run,
        status: params.status,
        errorCode: params.errorCode ?? null,
        errorMessage: params.errorMessage ?? null,
        completedAt,
        durationMs,
        updatedAt: new Date().toISOString(),
      };
      await this.writeStore(store);
      return true;
    });
  }

  async appendEvent(params: {
    runId: string;
    dayNumber: number | null;
    negotiationIndex: number | null;
    eventType: RunEventType;
    payload: Record<string, unknown>;
  }): Promise<RunEventRecord> {
    return withMutex(async () => {
      const store = await this.readStoreRaw();
      store.lastEventSeq += 1;
      const ev: RunEventRecord = {
        seq: store.lastEventSeq,
        runId: params.runId,
        dayNumber: params.dayNumber,
        negotiationIndex: params.negotiationIndex,
        eventType: params.eventType,
        payload: params.payload,
        createdAt: new Date().toISOString(),
      };
      store.events.push(ev);
      await this.writeStore(store);
      return ev;
    });
  }

  async listEventsAfter(runId: string, afterSeq: number): Promise<RunEventRecord[]> {
    const store = await this.readStore();
    return store.events
      .filter((e) => e.runId === runId && e.seq > afterSeq)
      .slice(0, 200);
  }
}
