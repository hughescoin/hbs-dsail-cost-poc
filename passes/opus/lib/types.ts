import type { AgentRole, CompetitorId, ItemId, PersonaId, StallId } from './config';

export type Prices = Record<ItemId, number>;
export type Units = Record<ItemId, number>;

// Usage the harness counts per agent, from the AI SDK's usage numbers.
export type Usage = {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  ms: number;
};
export type UsageByAgent = Record<AgentRole, Usage>;

export type CallLog = {
  role: AgentRole;
  ms: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  repair: boolean;
  ok: boolean;
  error?: string;
};

// A customer in the day's line.
export type Customer = {
  index: number; // position in line, 0-based
  persona: PersonaId;
  name: string;
  budget: number;
  wantItem: ItemId;
  wantQty: number;
  memory?: string; // the regular's one line about yesterday
};

export type Offer = { item: ItemId; quantity: number; unitPrice: number };

export type SellerAction = 'offer' | 'hold' | 'accept' | 'end';
export type CustomerAction = 'ask' | 'propose' | 'accept' | 'walk';
export type WalkTo = CompetitorId | 'nobody';

export type SellerReply = {
  message: string;
  action: SellerAction;
  item: ItemId | null;
  quantity: number | null;
  unitPrice: number | null;
  note: string;
};

export type CustomerReply = {
  message: string;
  action: CustomerAction;
  item: ItemId | null;
  quantity: number | null;
  unitPrice: number | null;
  walkTo: WalkTo | null;
  note: string;
};

export type TurnEntry = {
  turn: number;
  side: 'customer' | 'seller';
  message: string;
  action: string;
  offer?: Offer; // the terms named (propose/offer/accept)
  walkTo?: WalkTo;
  note: string;
  checks: string[]; // problems found by the harness checks (first try, then repair)
  repaired: boolean; // a repair call was made
  overridden: boolean; // the harness changed the action after a failed repair
  ms: number;
};

export type ConversationOutcome =
  | { kind: 'deal'; offer: Offer; listPrice: number; discount: number }
  | { kind: 'walk'; to: WalkTo }
  | { kind: 'end' } // seller ended
  | { kind: 'out-of-turns' };

export type Transcript = {
  runId: string;
  day: number;
  index: number;
  customer: Customer;
  turns: TurnEntry[];
  outcome: ConversationOutcome;
  calls: CallLog[];
  usage: UsageByAgent;
  repairs: number;
  overrides: number;
  stepAttempt: number;
  ms: number;
};

export type PricingDecision = {
  prices: Prices;
  stock: Units;
  floors: Prices;
  note: string;
  source: 'agent' | 'repaired' | 'fallback';
  checks: string[];
};

export type CompetitorDecision = {
  prices: Prices;
  note: string;
  source: 'agent' | 'repaired' | 'fallback';
  checks: string[];
};

// What happened to each customer at close.
export type Fill = {
  index: number;
  persona: PersonaId;
  outcome: ConversationOutcome['kind'];
  filled: boolean; // a deal that was filled
  unfilled: boolean; // a deal that could not be filled at close (sellout)
  deal?: Offer;
  boughtAt?: StallId; // where the customer ended up buying
  item?: ItemId;
  quantity?: number;
  unitPrice?: number;
};

export type Settlement = {
  fills: Fill[];
  stockAfterDeals: Units;
  unfilledDeals: number;
  soldOutAt: Partial<Record<ItemId, number>>; // first line position that could not be filled
};

export type WalkupResult = {
  pool: Units; // walk-up buyers per item today
  share: Record<StallId, Units>; // split by weight before stock limits
  served: Record<StallId, Units>; // actually sold to walk-ups
  turnedAway: Units; // your share you could not serve
};

export type StallBooks = {
  prices: Prices;
  units: Units;
  totalUnits: number;
  revenue: number;
  cost: number; // you: stock bought; competitors: unit cost × units sold
  profit: number;
};

export type YourBooks = StallBooks & {
  stock: Units;
  waste: Units;
  wasteUnits: number;
  wasteCost: number;
  haggledUnits: number;
  haggledRevenue: number;
  avgDiscount: number; // units-weighted, on haggled (filled) deals
  walkupUnits: number;
  cashStart: number;
  cashEnd: number;
};

export type Books = { you: YourBooks; discounter: StallBooks; premium: StallBooks };

export type DayResultRow = {
  day: number;
  revenue: number;
  units: number;
  avgDiscount: number;
  waste: number;
  profit: number;
  competitorProfit: Record<CompetitorId, number>;
};

export type ConversationSummary = {
  deals: number;
  dealUnits: number;
  avgDiscount: number;
  walks: Record<WalkTo, number>;
  ends: number;
  outOfTurns: number;
};

// What the next morning needs to know about yesterday.
export type Yesterday = {
  day: number;
  books: Books;
  settlement: Settlement;
  walkups: WalkupResult;
  convSummary: ConversationSummary;
  report: string;
  pricing: PricingDecision;
  competitorPrices: Record<CompetitorId, Prices>;
};

export type RunStatus = 'running' | 'done' | 'stopped-budget' | 'failed';

export type RunSettings = {
  days: number;
  customersPerDay: number;
  maxTurns: number;
  seed: number;
  walkupScale: number;
};

export type RunRecord = {
  id: string;
  kind?: 'app' | 'terminal'; // terminal: a test from before saving existed (reserves the id only)
  createdAt: string;
  finishedAt?: string;
  status: RunStatus;
  statusMessage?: string;
  env: string;
  pass: string;
  model: string;
  instructions: { seller: string; buyer: string; walkupScale: number };
  instructionsVersion: string;
  instructionsHash: string;
  settings: RunSettings;
  workflowRunId?: string;
  daysDone: number;
  results: DayResultRow[];
  totals: {
    revenue: number;
    units: number;
    avgDiscount: number;
    waste: number;
    profit: number;
    competitorProfit: Record<CompetitorId, number>;
  };
  usage: UsageByAgent;
  modelCalls: number;
  repairs: number;
  overrides: number;
  stepRetries: number;
  errors: string[];
  elapsedMs?: number;
};

export type SimInput = {
  runId: string;
  seller: string;
  buyer: string;
  walkupScale: number;
  seed: number;
  days: number;
  instructionsVersion: string;
  instructionsHash: string;
  env: string;
  createdAt: string;
  save: boolean; // write to Blob (false only in terminal tests before slice 4)
};

export type MorningResult = {
  day: number;
  pricing: PricingDecision;
  competitors: Record<CompetitorId, CompetitorDecision>;
  briefings: { pricing: string; competitors: Record<CompetitorId, string> };
  stockCost: number;
  lineup: Customer[];
  calls: CallLog[];
  usage: UsageByAgent;
  stepAttempt: number;
};

export type DayFile = {
  runId: string;
  day: number;
  cashStart: number;
  briefings: MorningResult['briefings'];
  pricing: PricingDecision;
  competitors: Record<CompetitorId, CompetitorDecision>;
  lineup: Customer[];
  conversations: Array<{ index: number; persona: PersonaId; outcome: ConversationOutcome; turns: number }>;
  settlement: Settlement;
  walkups: WalkupResult;
  books: Books;
  convSummary: ConversationSummary;
  report: string;
  row: DayResultRow;
};
