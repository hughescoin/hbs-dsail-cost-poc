// Offline check of the day-2 briefings (no model calls): builds a synthetic
// day 1 with the pure market functions and prints what each agent would read.
import { DEFAULT_BUYER_BOX, DEFAULT_SELLER_BOX, SIM, STALLS } from '@/lib/config';
import { buildLineup } from '@/lib/lineup';
import { closeBooks, FIRST_DAY_MEMORY, regularMemory, settle, summarizeConversations, walkups } from '@/lib/market';
import { competitorBriefing, customerBriefing, pricingBriefing, summarizerBriefing } from '@/lib/prompts';
import type { ConversationOutcome, Transcript, Yesterday } from '@/lib/types';
import { emptyUsageByAgent } from '@/lib/usage';

const prices = { you: STALLS.you.day1Prices, discounter: STALLS.discounter.day1Prices, premium: STALLS.premium.day1Prices };
const comp = { discounter: prices.discounter, premium: prices.premium };
const stock = { taco: 20, burrito: 12, drink: 25 };
const lineup = buildLineup(SIM.defaultSeed, 1, FIRST_DAY_MEMORY);
const outcomes: ConversationOutcome[] = lineup.map((c, i) =>
  i % 3 === 2
    ? { kind: 'walk', to: 'discounter' }
    : { kind: 'deal', offer: { item: c.wantItem, quantity: c.wantQty, unitPrice: prices.you[c.wantItem] * 0.9 }, listPrice: prices.you[c.wantItem], discount: 0.1 },
);
const settlement = settle(lineup, outcomes, stock, comp);
const w = walkups(prices, settlement.stockAfterDeals, 1);
const books = closeBooks({ prices, stock, stockCost: 119, settlement, walkups: w, cashStart: 200 });
const pricing = { prices: prices.you, floors: { taco: 7.2, burrito: 8.8, drink: 2.8 }, stock, note: '', source: 'agent' as const, checks: [] };
const y: Yesterday = {
  day: 1,
  books,
  settlement,
  walkups: w,
  convSummary: summarizeConversations(outcomes),
  report: 'Customers said Budget Bites was cheaper.',
  pricing,
  competitorPrices: comp,
};
const transcripts: Transcript[] = lineup.map((c, i) => ({
  runId: 'preview',
  day: 1,
  index: c.index,
  customer: c,
  outcome: outcomes[i],
  calls: [],
  usage: emptyUsageByAgent(),
  repairs: 0,
  overrides: 0,
  stepAttempt: 1,
  ms: 0,
  turns: [{ turn: 1, side: 'customer', message: 'Hi, how much?', action: 'ask', note: '', checks: [], repaired: false, overridden: false, ms: 0 }],
}));

const mem = regularMemory(lineup, settlement, prices.you);
const day2 = buildLineup(SIM.defaultSeed, 2, mem);
const sam = day2.find((c) => c.persona === 'regular')!;
const ctx = { day: 2, days: 6, sellerBox: DEFAULT_SELLER_BOX, buyerBox: DEFAULT_BUYER_BOX, prices: prices.you, floors: pricing.floors, stock, competitorPrices: comp };

console.log('=== PRICING, day 2 ===\n' + pricingBriefing({ sellerBox: DEFAULT_SELLER_BOX, day: 2, days: 6, cash: books.you.cashEnd, yesterday: y }));
console.log('\n=== DISCOUNTER, day 2 ===\n' + competitorBriefing('discounter', 2, 6, y));
console.log('\n=== REGULAR, day 2 ===\n' + customerBriefing(ctx, sam, 1, [], null, null));
console.log('\n=== SUMMARIZER (first 40 lines) ===\n' + summarizerBriefing({ day: 1, days: 6, books, settlement, walkups: w, transcripts }).split('\n').slice(0, 40).join('\n'));
console.log('\nDay-2 lineup:', day2.map((c) => `${c.name} $${c.budget} ${c.wantQty}x${c.wantItem}`).join('; '));
