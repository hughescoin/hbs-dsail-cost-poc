import type {
  InstructionVersion,
  ModelCallLogRecord,
  NegotiationOutcome,
  NegotiationRecord,
  NegotiationTurnRecord,
  PersonaId,
  RunDayRecord,
  RunDetailPayload,
  RunEventRecord,
  RunEventType,
  RunMode,
  RunStatus,
  SimulationRunRecord,
} from '@/lib/domain/types';

export interface CreateInstructionInput {
  label: string;
  changeNotes: string;
  pricingInstructions: string;
  negotiationInstructions: string;
  buyerInstructions: string;
}

export interface CreateRunInput {
  env: 'production' | 'preview' | 'development';
  mode: RunMode;
  isStub: boolean;
  instructionVersionId: string;
  modelId: string;
  totalDays: number;
  negotiationsPerDay: number;
  maxTurnsPerNegotiation: number;
}

export interface TranscriptFilter {
  day?: number;
  persona?: PersonaId;
  outcome?: NegotiationOutcome;
  q?: string;
  sort?: 'chronological' | 'profit_desc' | 'discount_desc';
}

export interface SimulationRepository {
  readonly kind: 'postgres' | 'file';

  listInstructionVersions(): Promise<InstructionVersion[]>;
  getInstructionVersion(id: string): Promise<InstructionVersion | null>;
  createInstructionVersion(input: CreateInstructionInput): Promise<InstructionVersion>;

  createRun(input: CreateRunInput): Promise<SimulationRunRecord>;
  listRuns(envFilter?: string): Promise<SimulationRunRecord[]>;
  getRun(runId: string): Promise<SimulationRunRecord | null>;
  getRunDetail(runId: string): Promise<RunDetailPayload | null>;
  updateRunProgress(
    runId: string,
    patch: Partial<
      Pick<
        SimulationRunRecord,
        'status' | 'workflowRunId' | 'currentDay' | 'currentNegotiation'
      >
    >,
  ): Promise<void>;

  upsertRunDay(day: RunDayRecord): Promise<void>;
  getRunDay(runId: string, dayNumber: number): Promise<RunDayRecord | null>;
  listRunDays(runId: string): Promise<RunDayRecord[]>;

  upsertNegotiation(neg: NegotiationRecord): Promise<void>;
  getNegotiation(negotiationId: string): Promise<NegotiationRecord | null>;
  listNegotiations(
    runId: string,
    filter?: TranscriptFilter,
    includeTurns?: boolean,
  ): Promise<NegotiationRecord[]>;

  saveTurnIdempotent(turn: NegotiationTurnRecord): Promise<void>;
  listTurnsForNegotiation(negotiationId: string): Promise<NegotiationTurnRecord[]>;

  recordModelCallIdempotent(call: ModelCallLogRecord): Promise<void>;

  settleNegotiationAndSyncDay(
    negotiation: NegotiationRecord,
    updatedDay: RunDayRecord,
  ): Promise<SimulationRunRecord>;

  syncRunAggregates(runId: string): Promise<SimulationRunRecord>;

  markRunTerminal(params: {
    runId: string;
    status: Extract<RunStatus, 'completed' | 'budget_reached' | 'failed'>;
    errorCode?: string | null;
    errorMessage?: string | null;
    onlyIfActive?: boolean;
  }): Promise<boolean>;

  appendEvent(params: {
    runId: string;
    dayNumber: number | null;
    negotiationIndex: number | null;
    eventType: RunEventType;
    payload: Record<string, unknown>;
  }): Promise<RunEventRecord>;

  listEventsAfter(runId: string, afterSeq: number): Promise<RunEventRecord[]>;
}
