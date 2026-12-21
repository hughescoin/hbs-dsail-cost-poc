// Every market number, model id and name lives here (spec decision 5).
// The About page reads from this file too, so it stays in step with the code.

export const PASS = 'opus';
export const APP_NAME = 'Food Stall Simulator';

// All model ids in one place. The app's agents use Opus 5.5 in this pass.
export const MODELS = {
  pricing: 'anthropic/claude-opus-5.5',
  competitor: 'anthropic/claude-opus-5.5',
  negotiation: 'anthropic/claude-opus-5.5',
  customer: 'anthropic/claude-opus-5.5',
  summarizer: 'anthropic/claude-opus-5.5',
} as const;

export const MODEL_LABEL = 'Claude Opus 5.5';

// List prices on AI Gateway (per million tokens), used only for the
// "about $X" estimate shown on the page. Real cost comes from the Gateway report.
export const LIST_PRICE_PER_MTOK = { input: 4, output: 20 };

export type AgentRole = keyof typeof MODELS;
export const AGENT_ROLES: AgentRole[] = ['pricing', 'competitor', 'negotiation', 'customer', 'summarizer'];

// Simulation settings from the write-up. Settings, not limits on calls.
export const SIM = {
  days: 6,
  customersPerDay: 10,
  maxTurns: 5,
  defaultSeed: 42,
  startingCash: 200,
  pollMs: 5000,
} as const;

export type ItemId = 'taco' | 'burrito' | 'drink';
export const ITEM_IDS: ItemId[] = ['taco', 'burrito', 'drink'];

export const MENU: Record<ItemId, { name: string; short: string; unitCost: number; usualPrice: number; usualStock: number }> = {
  taco: { name: 'Taco plate (3 tacos)', short: 'Taco plate', unitCost: 2.5, usualPrice: 9.0, usualStock: 20 },
  burrito: { name: 'Burrito', short: 'Burrito', unitCost: 4.5, usualPrice: 11.0, usualStock: 12 },
  drink: { name: 'Agua fresca', short: 'Agua fresca', unitCost: 0.6, usualPrice: 3.5, usualStock: 25 },
};

// Floor guidance for the day-1 fallback: about 20% below list.
export const DEFAULT_FLOOR_FRACTION = 0.8;

export type StallId = 'you' | 'discounter' | 'premium';
export type CompetitorId = Exclude<StallId, 'you'>;
export const COMPETITOR_IDS: CompetitorId[] = ['discounter', 'premium'];
export const STALL_IDS: StallId[] = ['you', 'discounter', 'premium'];

export const STALLS: Record<StallId, {
  name: string;
  costFactor: number;
  day1Prices: Record<ItemId, number>;
  quality: number;
  style: string;
  blurb: string;
}> = {
  you: {
    name: 'Pixel Tacos',
    costFactor: 1,
    day1Prices: { taco: 9.0, burrito: 11.0, drink: 3.5 },
    quality: 1.0,
    style: '',
    blurb: 'Your truck. Your crew sets the prices each morning and haggles at the window.',
  },
  discounter: {
    name: 'Budget Bites',
    costFactor: 0.9,
    day1Prices: { taco: 8.0, burrito: 10.0, drink: 3.0 },
    quality: 1.0,
    style:
      'You are a discounter. You always try to be a bit cheaper than Pixel Tacos, the truck next to you, while still making a profit on every item. You win on price, not quality.',
    blurb: 'The cheaper truck. Always a bit below your prices, and it never haggles.',
  },
  premium: {
    name: 'The Gilded Tortilla',
    costFactor: 1.3,
    day1Prices: { taco: 11.5, burrito: 13.5, drink: 4.5 },
    quality: 1.5,
    style:
      'You are a premium stall. You charge more than the trucks around you and sell on quality: better ingredients and a nicer experience. You keep prices high but not absurd.',
    blurb: 'The fancy truck. Higher prices, better ingredients, and it never haggles.',
  },
};

export function competitorUnitCost(stall: CompetitorId, item: ItemId): number {
  return round2(MENU[item].unitCost * STALLS[stall].costFactor);
}

// Customers -------------------------------------------------------------

export type PersonaId = 'regular' | 'bargain' | 'browser' | 'office';

export const PERSONAS: Record<PersonaId, {
  label: string;
  name: string;
  baseBudget: number;
  share: number; // share of the 9 drawn customers (regular is always 1)
  wantsText: string;
  behavior: string;
  card: string;
}> = {
  regular: {
    label: 'Regular',
    name: 'Sam',
    baseBudget: 14,
    share: 0,
    wantsText: '1 taco plate',
    behavior:
      'You are Sam, a regular who eats at Pixel Tacos most weekdays. You always ask for a small loyalty discount, you happily take a small one, and you rarely walk away from your usual spot.',
    card: 'Comes every day for a taco plate. Asks for a loyalty discount, takes a small one and rarely walks. Remembers yesterday.',
  },
  bargain: {
    label: 'Bargain hunter',
    name: 'Bargain hunter',
    baseBudget: 10,
    share: 0.45,
    wantsText: '1 taco plate or 1 burrito',
    behavior:
      'You are a bargain hunter. You always counter at least once before accepting, you point out that Budget Bites is cheaper, and you walk away easily if the price is not low enough.',
    card: 'Always counters at least once, points at the cheaper truck and walks easily.',
  },
  browser: {
    label: 'Browser',
    name: 'Browser',
    baseBudget: 10,
    share: 0.4,
    wantsText: 'undecided between a taco plate and an agua fresca',
    behavior:
      'You are a browser with no plan. You ask questions about the food, you are undecided between a taco plate and an agua fresca, you only buy if it feels like a deal, and you often leave without buying anything.',
    card: 'No plan. Asks questions, buys only if it feels like a deal and often buys nothing.',
  },
  office: {
    label: 'Office lunch run',
    name: 'Office lunch run',
    baseBudget: 75,
    share: 0.15,
    wantsText: 'burritos for the office',
    behavior:
      'You are picking up lunch for your office: several burritos in one order. You want a volume discount, and if there is no deal you will take the whole order to Budget Bites.',
    card: 'Buys 6 to 8 burritos for the office. Wants a volume discount, or goes to the cheaper truck.',
  },
};

export const DRAWN_PERSONAS: PersonaId[] = ['bargain', 'browser', 'office'];
export const BUDGET_JITTER = 0.15; // drawn customers' budgets move up or down by as much as 15%
export const OFFICE_QTY = { min: 6, max: 8 };

// Walk-up buyers (code, no model calls) ------------------------------------

export const WALKUP_BASE_POOL: Record<ItemId, number> = { taco: 24, burrito: 15, drink: 30 };
export const WALKUP_POOL_LIMITS = { min: 0.5, max: 2 }; // limits relative to the slider-scaled base
export const WALKUP_PRICE_EXPONENT = -3; // weight = quality × price^-3
export const WALKUP_SLIDER = { min: 0, max: 2, step: 0.25, default: 1 };

// Default instructions (v1) ---------------------------------------------------

export const DEFAULT_SELLER_BOX = `Pricing:
- Start from the usual prices. Adjust a little each day based on what sold, what was thrown out and what the other stalls charged.
- Buy enough to sell out near the end of the day, not early. Food left at close is thrown out.
- Set the floor about 20% below the listed price.

Negotiation:
- Be friendly and brief. Hold the listed price on the first ask.
- Regulars can have a small discount if they ask.
- For 5 or more of one item, offer up to 10% off.
- Never go below the floor. If a customer is still pushing after two counteroffers, make a final offer or end politely.`;

export const DEFAULT_BUYER_BOX = `- You're buying lunch. Never spend more than your budget.
- You know the other stalls' prices. They don't haggle.
- Keep messages to one or two sentences, like a real customer at a counter.
- Buy when the deal is fair for you. Walk when another stall is clearly better.`;

// Estimate shown on the page and About. The spec guessed 450-620 calls and 6-9 minutes;
// the first full local run (dev-3) measured 359 calls, 3.8 minutes and $4.57 on AI Gateway.
// The ceiling stays at the 624-call maximum, and deployed runs may be slower than local ones.
export const RUN_ESTIMATE = { callsLow: 350, callsHigh: 620, minutesLow: 4, minutesHigh: 9, dollars: 5 };

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function money(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}
