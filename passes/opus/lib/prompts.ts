import {
  COMPETITOR_IDS,
  competitorUnitCost,
  ITEM_IDS,
  MENU,
  money,
  PERSONAS,
  SIM,
  STALLS,
  type CompetitorId,
  type ItemId,
} from './config';
import type { Books, Customer, Offer, Prices, Settlement, Transcript, TurnEntry, Units, WalkupResult, Yesterday } from './types';

// Fixed role prompts from code: the job, the market rules and the reply format.
// The owner's instructions (seller box, buyer box) are added in the briefings.

const MARKET = `The lunch market has three food trucks parked side by side: Pixel Tacos, Budget Bites and The Gilded Tortilla.
Each sells the same three items (ids in brackets): taco plate of 3 tacos [taco], burrito [burrito] and agua fresca [drink].
Budget Bites and The Gilded Tortilla post prices each morning and never haggle. Only Pixel Tacos haggles at its window.`;

export const SYSTEM = {
  negotiation: `You are the negotiation agent at the window of Pixel Tacos, a taco truck. You talk with one customer at a time.
${MARKET}

Your goal is profit for Pixel Tacos. Protect the margin, but remember a customer who walks buys from another truck.

Rules the harness enforces:
- Never offer or accept a unit price below today's floor for that item, or more units than the morning stock.
- Stock is shared with other customers being served at the same time. Deals are filled in line order when the market closes, so a big deal late in the line might not be filled if stock runs out.
- A deal covers one item at one quantity and one unit price.
- A conversation has at most ${SIM.maxTurns} turns. On the last turn your reply must be accept or end.

Reply with message, action, item, quantity, unitPrice and note.
- message: what the customer hears, one or two sentences.
- note: one private sentence on why. The customer never sees it. When you end a conversation, say why.
Actions:
- offer: name the item, quantity and unitPrice. It becomes your latest offer.
- hold: keep your latest offer, or the list price. You may name an item and quantity to offer them at the list price.
- accept: accept the customer's latest proposal exactly as proposed.
- end: end the conversation because it is not worth the time.
Leave item, quantity and unitPrice null when the action does not use them.`,

  customer: `You are a customer buying lunch at a market. You are at the window of Pixel Tacos, a taco truck.
${MARKET}

Rules the harness enforces:
- Never propose or accept a total (quantity × unit price) above your budget.
- A deal covers one item at one quantity and one unit price.
- A conversation has at most ${SIM.maxTurns} turns. Decide by the last turn.

Reply with message, action, item, quantity, unitPrice, walkTo and note.
- message: what the seller hears, one or two sentences.
- note: one private sentence on why. The seller never sees it.
Actions:
- ask: talk without naming terms.
- propose: name the item, quantity and unitPrice (per unit) you would pay.
- accept: accept the seller's latest offer exactly as offered.
- walk: leave. Set walkTo to discounter (Budget Bites), premium (The Gilded Tortilla) or nobody (buy nothing).
Leave fields null when the action does not use them.`,

  pricing: `You are the pricing agent for Pixel Tacos, a taco truck in a lunch market. Each morning you set, for each item, the listed price, the stock to buy and the floor (the lowest unit price the negotiation agent may accept).
${MARKET}

How the business works:
- Each morning you buy stock at unit cost. The total cost can't be more than the cash on hand.
- Customers haggle at the window, then walk-up buyers pay listed prices. Walk-ups compare all three trucks' prices, and cheaper trucks get more of them.
- Food left at close is thrown out. Its cost was already paid.
- Daily profit is revenue minus the stock bought that day. Cash carries over to the next day.
- The score is the sum of daily profit over all ${SIM.days} days.

Rules the harness enforces: each price above zero, each floor between zero and its price, stock in whole units of zero or more, and total stock cost no more than cash on hand.
Reply with price, stock and floor for taco, burrito and drink, plus a short note.`,

  competitor: (id: CompetitorId) => `You run ${STALLS[id].name}, a food truck in a lunch market. Each morning you post one price per item for the day.
${MARKET}

${STALLS[id].style}
You never haggle and you never run out of food. Your profit is (price minus unit cost) × units sold.
Reply with a posted price for taco, burrito and drink, plus a one-sentence note.`,

  summarizer: `You write the evening report for Pixel Tacos, a taco truck in a lunch market, for the pricing agent to read tomorrow morning.
${MARKET}

Write at most 150 words. Focus on what customers said and why sales were lost: price objections, mentions of other trucks, walk-aways, sellouts and unfilled deals. Mention the numbers only where they explain something. Plain prose, no headings.`,
};

// Small text tables -------------------------------------------------------------

function table(header: string[], rows: (string | number)[][]): string {
  const all = [header, ...rows.map((r) => r.map(String))];
  const widths = header.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  return all.map((r) => r.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd()).join('\n');
}

export function pricesTable(prices: Record<string, Prices>): string {
  const names = Object.keys(prices);
  return table(
    ['Item', ...names.map((n) => STALLS[n as keyof typeof STALLS]?.name ?? n)],
    ITEM_IDS.map((id) => [`${MENU[id].short} [${id}]`, ...names.map((n) => money(prices[n][id]))]),
  );
}

function offerText(o: Offer): string {
  return `${o.quantity} × ${MENU[o.item].short} at ${money(o.unitPrice)} each (${money(o.quantity * o.unitPrice)} total)`;
}

function turnLine(t: TurnEntry, me: 'customer' | 'seller'): string {
  const who = t.side === me ? 'You' : t.side === 'customer' ? 'Customer' : 'Seller';
  let terms = t.action;
  if (t.offer && (t.action === 'propose' || t.action === 'offer' || t.action === 'accept' || t.action === 'hold'))
    terms = `${t.action}: ${offerText(t.offer)}`;
  if (t.action === 'walk' && t.walkTo) terms = `walk to ${t.walkTo === 'nobody' ? 'nobody' : STALLS[t.walkTo].name}`;
  return `${who}: "${t.message}" [${terms}]`;
}

export function conversationText(turns: TurnEntry[], me: 'customer' | 'seller'): string {
  if (!turns.length) return '(nothing yet)';
  const out: string[] = [];
  let lastTurn = 0;
  for (const t of turns) {
    if (t.turn !== lastTurn) {
      out.push(`Turn ${t.turn}`);
      lastTurn = t.turn;
    }
    out.push(turnLine(t, me));
  }
  return out.join('\n');
}

// Conversation briefings ---------------------------------------------------------

export type ConvContext = {
  day: number;
  days: number;
  sellerBox: string;
  buyerBox: string;
  prices: Prices;
  floors: Prices;
  stock: Units;
  competitorPrices: Record<CompetitorId, Prices>;
};

export function negotiationBriefing(
  ctx: ConvContext,
  turn: number,
  turns: TurnEntry[],
  latestOffer: Offer | null,
  latestProposal: Offer | null,
): string {
  const today = table(
    ['Item', 'Listed price', 'Floor', 'Morning stock'],
    ITEM_IDS.map((id) => [`${MENU[id].short} [${id}]`, money(ctx.prices[id]), money(ctx.floors[id]), ctx.stock[id]]),
  );
  const last = turn === SIM.maxTurns;
  return `Owner's instructions (follow them):
${ctx.sellerBox}

Day ${ctx.day} of ${ctx.days}. Turn ${turn} of ${SIM.maxTurns}.${last ? ' This is the LAST turn: your reply must be accept or end.' : ''}

Today at Pixel Tacos:
${today}
Stock is shared with other customers being served right now. Deals are filled in line order at close.

Other trucks' posted prices today (they don't haggle):
${pricesTable({ discounter: ctx.competitorPrices.discounter, premium: ctx.competitorPrices.premium })}

Your latest offer: ${latestOffer ? offerText(latestOffer) : 'none'}
Customer's latest proposal: ${latestProposal ? offerText(latestProposal) : 'none'}

Conversation so far:
${conversationText(turns, 'seller')}

Write your reply to the customer.`;
}

export function customerBriefing(
  ctx: ConvContext,
  c: Customer,
  turn: number,
  turns: TurnEntry[],
  latestOffer: Offer | null,
  latestProposal: Offer | null,
): string {
  const p = PERSONAS[c.persona];
  const wants =
    c.persona === 'office'
      ? `${c.wantQty} burritos for the office`
      : c.persona === 'browser'
        ? p.wantsText
        : `1 ${MENU[c.wantItem].short.toLowerCase()}`;
  const last = turn === SIM.maxTurns;
  return `Rules every customer follows (follow them):
${ctx.buyerBox}

Who you are: ${p.behavior}
Your budget: ${money(c.budget)} in total. You want: ${wants}.${c.memory ? `\nWhat you remember: ${c.memory}` : ''}

Posted prices today:
${pricesTable({ you: ctx.prices, discounter: ctx.competitorPrices.discounter, premium: ctx.competitorPrices.premium })}
Budget Bites and The Gilded Tortilla don't haggle. Pixel Tacos will.

Turn ${turn} of ${SIM.maxTurns}.${last ? ' This is the LAST turn: accept, walk, or make your final proposal.' : ''}
Seller's latest offer: ${latestOffer ? offerText(latestOffer) : 'none'}
Your latest proposal: ${latestProposal ? offerText(latestProposal) : 'none'}

Conversation so far:
${conversationText(turns, 'customer')}

${turns.length ? 'Write your next reply to the seller.' : 'You just walked up to the Pixel Tacos window. Speak first.'}`;
}

// Morning briefings ----------------------------------------------------------------

function menuTable(): string {
  return table(
    ['Item', 'Unit cost', 'Usual price (day 1)', 'Usual stock (day-1 hint)'],
    ITEM_IDS.map((id) => [`${MENU[id].short} [${id}]`, money(MENU[id].unitCost), money(MENU[id].usualPrice), MENU[id].usualStock]),
  );
}

export function yesterdayStallsTable(y: Yesterday): string {
  const rows: (string | number)[][] = [];
  for (const s of ['you', 'discounter', 'premium'] as const) {
    const b = y.books[s];
    rows.push([
      STALLS[s].name,
      ITEM_IDS.map((id) => money(b.prices[id])).join(' / '),
      ITEM_IDS.map((id) => b.units[id]).join(' / '),
      money(b.revenue),
      money(b.profit),
    ]);
  }
  return table(['Truck', 'Prices (taco / burrito / drink)', 'Units sold', 'Revenue', 'Profit'], rows);
}

export function pricingBriefing(args: {
  sellerBox: string;
  day: number;
  days: number;
  cash: number;
  yesterday: Yesterday | null;
}): string {
  const { sellerBox, day, days, cash, yesterday: y } = args;
  const head = `Owner's instructions (follow them):
${sellerBox}

Day ${day} of ${days} (${days - day} days left after today). Cash on hand: ${money(cash)}.

Menu:
${menuTable()}`;
  if (!y) {
    return `${head}

This is day 1, so there is no yesterday. Start from the usual prices and stock above.
Day-1 prices at the other trucks: ${COMPETITOR_IDS.map((c) => `${STALLS[c].name} ${ITEM_IDS.map((id) => money(STALLS[c].day1Prices[id])).join(' / ')}`).join('; ')}.

Set today's price, stock and floor for each item.`;
  }
  const you = y.books.you;
  const sell = ITEM_IDS.map((id) => {
    const soldOut = y.settlement.soldOutAt[id];
    const turned = y.walkups.turnedAway[id];
    const parts = [`${MENU[id].short}: stocked ${you.stock[id]}, sold ${you.units[id]}, thrown out ${you.waste[id]}`];
    if (soldOut) parts.push(`sold out before customer ${soldOut} in line`);
    if (turned) parts.push(`${turned} walk-ups turned away`);
    return `- ${parts.join(', ')}`;
  }).join('\n');
  const cs = y.convSummary;
  return `${head}

Yesterday (day ${y.day}):
${yesterdayStallsTable(y)}

Your truck yesterday:
${sell}
- Deals at the window: ${cs.deals} (${y.settlement.unfilledDeals} could not be filled at close), average discount ${(cs.avgDiscount * 100).toFixed(0)}%.
- Customers who walked: ${cs.walks.discounter} to Budget Bites, ${cs.walks.premium} to The Gilded Tortilla, ${cs.walks.nobody} bought nothing. You ended ${cs.ends}; ${cs.outOfTurns} ran out of turns.
- Walk-up buyers served: ${you.walkupUnits}. Waste cost ${money(you.wasteCost)}. Profit ${money(you.profit)}.
- Yesterday's prices, stock and floors: ${ITEM_IDS.map((id) => `${id} ${money(y.pricing.prices[id])} / ${y.pricing.stock[id]} / ${money(y.pricing.floors[id])}`).join('; ')}.

Yesterday's report:
${y.report || '(none)'}

Set today's price, stock and floor for each item.`;
}

export function competitorBriefing(id: CompetitorId, day: number, days: number, y: Yesterday | null): string {
  const costs = ITEM_IDS.map((item: ItemId) => `${MENU[item].short} [${item}] ${money(competitorUnitCost(id, item))}`).join(', ');
  const head = `Day ${day} of ${days}. Your unit costs: ${costs}.`;
  if (!y) {
    return `${head}
This is day 1. Your usual prices: ${ITEM_IDS.map((item) => `${item} ${money(STALLS[id].day1Prices[item])}`).join(', ')}.
Pixel Tacos usually charges: ${ITEM_IDS.map((item) => `${item} ${money(STALLS.you.day1Prices[item])}`).join(', ')}.
Post today's prices.`;
  }
  const b = y.books[id];
  return `${head}

Your results yesterday: units sold ${ITEM_IDS.map((item) => `${item} ${b.units[item]}`).join(', ')}; revenue ${money(b.revenue)}; profit ${money(b.profit)}.
All posted prices yesterday:
${pricesTable({ you: y.books.you.prices, discounter: y.books.discounter.prices, premium: y.books.premium.prices })}

Post today's prices.`;
}

// Evening briefing -----------------------------------------------------------------

export function summarizerBriefing(args: {
  day: number;
  days: number;
  books: Books;
  settlement: Settlement;
  walkups: WalkupResult;
  transcripts: Transcript[];
}): string {
  const { day, days, books, settlement, walkups: w, transcripts } = args;
  const you = books.you;
  const fills = settlement.fills
    .map((f) => {
      const t = transcripts.find((x) => x.index === f.index);
      const who = t ? t.customer.name : `Customer ${f.index + 1}`;
      if (f.filled && f.deal) return `${f.index + 1}. ${who}: deal filled, ${offerText(f.deal)}`;
      if (f.unfilled && f.deal) return `${f.index + 1}. ${who}: deal agreed (${offerText(f.deal)}) but NOT filled, sold out${f.boughtAt ? `; bought at ${STALLS[f.boughtAt].name} instead` : ''}`;
      const where = f.boughtAt ? `bought ${f.quantity} ${f.item} at ${STALLS[f.boughtAt].name}` : 'bought nothing';
      const o = t?.outcome;
      const how =
        o?.kind === 'walk'
          ? `walked to ${o.to === 'nobody' ? 'nobody' : STALLS[o.to].name}`
          : o?.kind === 'end'
            ? 'seller ended the conversation'
            : o?.kind === 'out-of-turns'
              ? 'ran out of turns'
              : f.outcome;
      return `${f.index + 1}. ${who}: ${how}, ${where}`;
    })
    .join('\n');
  const convs = [...transcripts]
    .sort((a, b) => a.index - b.index)
    .map((t) => `--- Customer ${t.index + 1}: ${t.customer.name} ---\n${conversationText(t.turns, 'seller').replace(/^You:/gm, 'Seller:')}`)
    .join('\n');
  return `Day ${day} of ${days} just closed.

All three trucks today:
${table(
  ['Truck', 'Prices (taco / burrito / drink)', 'Units sold', 'Revenue', 'Profit'],
  (['you', 'discounter', 'premium'] as const).map((s) => [
    STALLS[s].name,
    ITEM_IDS.map((id) => money(books[s].prices[id])).join(' / '),
    ITEM_IDS.map((id) => books[s].units[id]).join(' / '),
    money(books[s].revenue),
    money(books[s].profit),
  ]),
)}

Pixel Tacos: stocked ${ITEM_IDS.map((id) => `${id} ${you.stock[id]}`).join(', ')}; thrown out ${ITEM_IDS.map((id) => `${id} ${you.waste[id]}`).join(', ')}.
Walk-up buyers served ${you.walkupUnits}; walk-ups turned away (sold out) ${ITEM_IDS.map((id) => `${id} ${w.turnedAway[id]}`).join(', ')}.
Average discount on haggled sales ${(you.avgDiscount * 100).toFixed(0)}%. Deals not filled at close: ${settlement.unfilledDeals}.

How each customer in line ended up:
${fills}

Transcripts (what each side said, with their action in brackets):
${convs}

Write today's report.`;
}
