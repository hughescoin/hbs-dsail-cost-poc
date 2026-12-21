export type MenuItemId =
  | 'bao_set'
  | 'chili_noodles'
  | 'scallion_pancake'
  | 'yuzu_tea';

export const MENU_ITEM_IDS: readonly MenuItemId[] = [
  'bao_set',
  'chili_noodles',
  'scallion_pancake',
  'yuzu_tea',
] as const;

export const HOT_KITCHEN_ITEM_IDS: readonly MenuItemId[] = [
  'bao_set',
  'chili_noodles',
  'scallion_pancake',
] as const;

export type PriceMap = Record<MenuItemId, number>;
export type StockMap = Record<MenuItemId, number>;

export interface MenuItemSpec {
  id: MenuItemId;
  name: string;
  shortName: string;
  category: 'main' | 'side' | 'beverage';
  isHotKitchen: boolean;
  unitCogs: number;
  salvageValue: number;
  baselinePrice: number;
  minPrice: number;
  maxPrice: number;
  maxDailyStock: number;
}

export type CompetitorId = 'square_bowl' | 'gilded_ladle';

export interface CompetitorCatalog {
  id: CompetitorId;
  name: string;
  positioning: 'value' | 'craft';
  description: string;
  itemNames: Record<MenuItemId, string>;
  unitCogs: PriceMap;
  baselinePrices: PriceMap;
  minPrices: PriceMap;
  maxPrices: PriceMap;
  logitAlpha: number;
}

export type PersonaId =
  | 'loyal_regular'
  | 'bargain_hunter'
  | 'casual_browser'
  | 'time_crunched_exec'
  | 'group_orderer';

export interface PersonaProfile {
  id: PersonaId;
  label: string;
  shortLabel: string;
  archetypeSummary: string;
  brandAffinityVsRivals: Record<CompetitorId, number>;
  impulseToleranceUsd: number;
  maxPatienceTurns: number;
}

export type ServiceWindow = 'early' | 'peak' | 'late';

export interface OrderLine {
  itemId: MenuItemId;
  qty: number;
}

export interface CustomerScenario {
  dayNumber: number;
  negotiationIndex: number; // 1..10
  slotWindow: ServiceWindow;
  personaId: PersonaId;
  customerName: string;
  arrivalContext: string;
  desiredBasket: OrderLine[];
  itemWtp: PriceMap; // private per-item willingness-to-pay across all 4 SKUs
  maxBudgetUsd: number; // combo-aware wallet ceiling
  patienceTurns: number;
}

export type WeatherKind = 'sunny' | 'rainy' | 'festival' | 'cloudy' | 'breezy';

export interface DayMarketSignal {
  dayNumber: number;
  dayName: string;
  label: string;
  weather: WeatherKind;
  tempF: number;
  trafficMultiplier: number;
  wtpShiftPct: number;
  publicForecast: string;
  plazaBulletin: string | null;
}

export interface InstructionVersion {
  id: string; // 'v1', 'v2', ...
  versionNumber: number;
  label: string;
  changeNotes: string;
  pricingInstructions: string;
  negotiationInstructions: string;
  buyerInstructions: string;
  createdAt: string;
}

export type RunMode = 'full' | 'single_day' | 'single_negotiation';
export type RunStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'budget_reached'
  | 'failed';

export type DayStatus =
  | 'pending'
  | 'setup'
  | 'negotiating'
  | 'summarizing'
  | 'completed'
  | 'halted';

export type NegotiationOutcome =
  | 'in_progress'
  | 'deal'
  | 'walkaway'
  | 'sold_out'
  | 'halted';

export type WalkawayReason =
  | 'PRICE_TOO_HIGH'
  | 'STOCKOUT'
  | 'PATIENCE_EXCEEDED'
  | 'VENDOR_WALKED'
  | 'TURN_LIMIT_EXPIRED';

export type CustomerAction =
  | 'INQUIRE'
  | 'COUNTER_OFFER'
  | 'ACCEPT_VENDOR_OFFER'
  | 'WALK_AWAY';

export type VendorAction =
  | 'OFFER'
  | 'HOLD_PRICE'
  | 'ACCEPT_CUSTOMER_PROPOSAL'
  | 'WALK_AWAY';

export type VendorTacticTag =
  | 'HOLD_FIRM'
  | 'BUNDLE_UPSELL'
  | 'MODEST_CONCESSION'
  | 'VOLUME_TIER'
  | 'CLEARANCE'
  | 'SUBSTITUTE'
  | 'WALK_AWAY';

export interface VendorMenuDecision {
  prices: PriceMap;
  stock: StockMap;
  strategyNotes: string;
  rationale: string;
}

export interface CompetitorMenuDecision {
  competitorId: CompetitorId;
  name: string;
  prices: PriceMap;
  dailyPromoTagline: string;
  rationale: string;
}

export interface DaySummaryBrief {
  headline: string;
  executiveSummary: string;
  wins: string[];
  leaksAndMistakes: string[];
  tomorrowWatchlist: string[];
}

export interface MarketShareSnapshot {
  brattleSharePct: number;
  squareBowlSharePct: number;
  gildedLadleSharePct: number;
  brattleBenchmarkPrice: number;
  brattleRealizedPrice: number;
  squareBowlBenchmarkPrice: number;
  gildedLadleBenchmarkPrice: number;
  defectionsToSquareBowl: number;
  defectionsToGildedLadle: number;
  defectionsNone: number;
}

export interface RunDayRecord {
  runId: string;
  dayNumber: number;
  status: DayStatus;
  marketSignal: DayMarketSignal;
  vendorMenu: VendorMenuDecision;
  competitorMenus: CompetitorMenuDecision[];
  remainingInventory: StockMap;
  revenue: number;
  listRevenue: number;
  discountUsd: number;
  avgDiscountPct: number;
  soldCogs: number;
  spoilageCost: number;
  totalFoodCost: number;
  fixedFee: number;
  grossProfit: number;
  netProfit: number;
  unitsStocked: number;
  unitsSold: number;
  unitsSpoiled: number;
  sellThroughPct: number;
  dealsClosed: number;
  walkaways: number;
  soldOutCount: number;
  stockoutAffectedCustomers: number;
  closeRatePct: number;
  marketShare: MarketShareSnapshot | null;
  summary: DaySummaryBrief | null;
  warnings: string[];
  modelCalls: number;
  startedAt: string;
  completedAt: string | null;
}

export interface NegotiationTurnRecord {
  id?: number;
  negotiationId: string;
  runId: string;
  dayNumber: number;
  turnNumber: number; // 1..5
  speaker: 'customer' | 'seller';
  action: CustomerAction | VendorAction;
  tacticTag: VendorTacticTag | null;
  proposedOrder: OrderLine[];
  proposedTotal: number | null;
  message: string;
  internalReasoning: string;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  latencyMs: number;
  generationId: string | null;
  createdAt: string;
}

export interface NegotiationRecord {
  id: string; // `${runId}-d${day}-n${idx}`
  runId: string;
  dayNumber: number;
  negotiationIndex: number;
  slotWindow: ServiceWindow;
  customerPersonaId: PersonaId;
  customerName: string;
  arrivalContext: string;
  desiredBasket: OrderLine[];
  customerItemWtp: PriceMap;
  customerMaxBudget: number;
  customerDesiredWtp: number;
  acceptedOrder: OrderLine[];
  listValue: number;
  finalTotal: number | null;
  discountUsd: number;
  discountPct: number;
  unitsSold: number;
  soldCogs: number;
  profitContribution: number;
  outcome: NegotiationOutcome;
  walkawayReason: WalkawayReason | null;
  defectedTo: CompetitorId | 'none' | null;
  stockoutAffected: boolean;
  turnsCount: number;
  guardrailNotes: string[];
  startedAt: string;
  completedAt: string | null;
  turns?: NegotiationTurnRecord[];
}

export type AgentRole =
  | 'pricing'
  | 'competitor'
  | 'negotiation'
  | 'customer'
  | 'summarizer';

export interface RoleCallBreakdown {
  pricing: number;
  competitor: number;
  negotiation: number;
  customer: number;
  summarizer: number;
}

export interface SimulationRunRecord {
  id: string;
  env: string;
  mode: RunMode;
  isStub: boolean;
  workflowRunId: string | null;
  instructionVersionId: string;
  modelId: string;
  status: RunStatus;
  currentDay: number;
  currentNegotiation: number;
  totalDays: number;
  negotiationsPerDay: number;
  maxTurnsPerNegotiation: number;
  totalRevenue: number;
  totalListRevenue: number;
  totalDiscountUsd: number;
  totalSoldCogs: number;
  totalSpoilageCost: number;
  totalFoodCost: number;
  totalFixedFees: number;
  totalGrossProfit: number;
  totalNetProfit: number;
  totalUnitsStocked: number;
  totalUnitsSold: number;
  totalUnitsSpoiled: number;
  sellThroughPct: number;
  avgDiscountPct: number;
  dealsClosed: number;
  walkaways: number;
  closeRatePct: number;
  totalModelCalls: number;
  roleCalls: RoleCallBreakdown;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalReasoningTokens: number;
  totalCacheReadTokens: number;
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
  durationMs: number | null;
}

export type RunEventType =
  | 'run_started'
  | 'day_setup_completed'
  | 'negotiation_started'
  | 'turn_completed'
  | 'negotiation_completed'
  | 'day_completed'
  | 'run_completed'
  | 'budget_reached'
  | 'run_failed';

export interface RunEventRecord {
  seq: number;
  runId: string;
  dayNumber: number | null;
  negotiationIndex: number | null;
  eventType: RunEventType;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface ModelCallLogRecord {
  callKey: string;
  runId: string;
  dayNumber: number;
  negotiationIndex: number | null;
  agentRole: AgentRole;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  latencyMs: number;
  generationId: string | null;
  createdAt: string;
}

export interface RunDetailPayload {
  run: SimulationRunRecord;
  instructionVersion: InstructionVersion;
  days: RunDayRecord[];
  negotiations: NegotiationRecord[];
}

export interface DiffLine {
  type: 'context' | 'added' | 'removed';
  text: string;
  lineNumberA: number | null;
  lineNumberB: number | null;
}

export interface ComparePayload {
  runA: RunDetailPayload;
  runB: RunDetailPayload;
  identicalInstructions: boolean;
  diffs: {
    pricingInstructions: DiffLine[];
    negotiationInstructions: DiffLine[];
    buyerInstructions: DiffLine[];
  };
}
