import { describe, expect, it } from 'vitest';
import { MENU, STALLS, type CompetitorId, type StallId } from '@/lib/config';
import { closeBooks, largestRemainder, regularMemory, settle, summarizeConversations, walkupPool, walkups } from '@/lib/market';
import type { ConversationOutcome, Customer, Prices, Units } from '@/lib/types';

const day1: Record<StallId, Prices> = {
  you: STALLS.you.day1Prices,
  discounter: STALLS.discounter.day1Prices,
  premium: STALLS.premium.day1Prices,
};
const comp: Record<CompetitorId, Prices> = { discounter: day1.discounter, premium: day1.premium };
const usualStock: Units = { taco: 20, burrito: 12, drink: 25 };

function cust(index: number, persona: Customer['persona'], over: Partial<Customer> = {}): Customer {
  return { index, persona, name: `${persona} ${index}`, budget: 10, wantItem: 'taco', wantQty: 1, ...over };
}
const deal = (item: 'taco' | 'burrito' | 'drink', quantity: number, unitPrice: number): ConversationOutcome => ({
  kind: 'deal',
  offer: { item, quantity, unitPrice },
  listPrice: day1.you[item],
  discount: (day1.you[item] - unitPrice) / day1.you[item],
});

describe('largestRemainder', () => {
  it('always hands out exactly the total', () => {
    for (const total of [0, 1, 7, 24, 31]) {
      const out = largestRemainder(total, { a: 0.3, b: 0.5, c: 0.2 });
      expect(out.a + out.b + out.c).toBe(total);
    }
  });
  it('gives remainders to the largest fractions, ties to the earlier key', () => {
    expect(largestRemainder(10, { a: 1, b: 1, c: 1 })).toEqual({ a: 4, b: 3, c: 3 });
    expect(largestRemainder(5, { a: 0.55, b: 0.45 })).toEqual({ a: 3, b: 2 });
  });
  it('returns zeros for an empty pool or zero weights', () => {
    expect(largestRemainder(0, { a: 1, b: 2 })).toEqual({ a: 0, b: 0 });
    expect(largestRemainder(5, { a: 0, b: 0 })).toEqual({ a: 0, b: 0 });
  });
});

describe('walk-ups', () => {
  it('matches the spec at day-1 prices and 1x: about 8 tacos, 5 burritos, 9 drinks for you', () => {
    const w = walkups(day1, usualStock, 1);
    expect(w.pool).toEqual({ taco: 24, burrito: 15, drink: 30 });
    expect(w.share.you).toEqual({ taco: 8, burrito: 5, drink: 9 });
    expect(w.served.you).toEqual(w.share.you);
    expect(w.turnedAway).toEqual({ taco: 0, burrito: 0, drink: 0 });
    for (const item of ['taco', 'burrito', 'drink'] as const) {
      expect(w.share.you[item] + w.share.discounter[item] + w.share.premium[item]).toBe(w.pool[item]);
    }
  });
  it('has no walk-ups at 0x', () => {
    const w = walkups(day1, usualStock, 0);
    expect(w.pool).toEqual({ taco: 0, burrito: 0, drink: 0 });
    expect(w.served.discounter).toEqual({ taco: 0, burrito: 0, drink: 0 });
  });
  it('scales the pool with the slider and limits it to half and twice the base', () => {
    expect(walkupPool('taco', day1, 2)).toBe(48);
    const expensive = { ...day1, you: { taco: 100, burrito: 100, drink: 100 } };
    expect(walkupPool('taco', expensive, 1)).toBe(12); // half of 24
    const cheap = { you: { taco: 1, burrito: 1, drink: 1 }, discounter: { taco: 1, burrito: 1, drink: 1 }, premium: { taco: 1, burrito: 1, drink: 1 } };
    expect(walkupPool('taco', cheap, 1)).toBe(48); // twice 24
  });
  it('turns away walk-ups past your leftover stock and splits them between competitors', () => {
    const w = walkups(day1, { taco: 3, burrito: 0, drink: 25 }, 1);
    expect(w.served.you.taco).toBe(3);
    expect(w.turnedAway.taco).toBe(5);
    expect(w.served.you.burrito).toBe(0);
    expect(w.turnedAway.burrito).toBe(5);
    expect(w.served.discounter.taco + w.served.premium.taco).toBe(w.share.discounter.taco + w.share.premium.taco + 5);
    expect(w.served.you.taco + w.served.discounter.taco + w.served.premium.taco).toBe(w.pool.taco);
  });
});

describe('settlement', () => {
  it('fills deals in line order with no partial fills', () => {
    const lineup = [cust(0, 'office', { budget: 75, wantItem: 'burrito', wantQty: 7 }), cust(1, 'office', { budget: 75, wantItem: 'burrito', wantQty: 6 }), cust(2, 'bargain', { wantItem: 'burrito' })];
    const outcomes = [deal('burrito', 7, 10), deal('burrito', 6, 10), deal('burrito', 1, 9.5)];
    const s = settle(lineup, outcomes, { taco: 0, burrito: 10, drink: 0 }, comp);
    expect(s.fills[0].filled).toBe(true);
    expect(s.fills[1].filled).toBe(false);
    expect(s.fills[1].unfilled).toBe(true);
    expect(s.fills[2].filled).toBe(true); // a smaller deal later in line still fits
    expect(s.stockAfterDeals.burrito).toBe(2);
    expect(s.unfilledDeals).toBe(1);
    expect(s.soldOutAt.burrito).toBe(2);
    // The unfilled office order goes to the cheaper competitor at the posted price.
    expect(s.fills[1]).toMatchObject({ boughtAt: 'discounter', item: 'burrito', quantity: 6, unitPrice: 10 });
  });
  it('uses line position, not the order outcomes finished in', () => {
    const lineup = [cust(1, 'bargain'), cust(0, 'regular', { budget: 14 })];
    const outcomes: ConversationOutcome[] = [];
    outcomes[0] = deal('taco', 1, 8.5);
    outcomes[1] = deal('taco', 1, 8);
    const s = settle(lineup, outcomes, { taco: 1, burrito: 0, drink: 0 }, comp);
    expect(s.fills.find((f) => f.index === 0)?.filled).toBe(true);
    expect(s.fills.find((f) => f.index === 1)?.unfilled).toBe(true);
  });
  it('sends walkers to the named stall, buying as many as the budget allows', () => {
    const lineup = [cust(0, 'office', { budget: 50, wantItem: 'burrito', wantQty: 8 }), cust(1, 'bargain'), cust(2, 'browser', { wantItem: 'drink' })];
    const outcomes: ConversationOutcome[] = [{ kind: 'walk', to: 'premium' }, { kind: 'walk', to: 'nobody' }, { kind: 'walk', to: 'discounter' }];
    const s = settle(lineup, outcomes, usualStock, comp);
    expect(s.fills[0]).toMatchObject({ boughtAt: 'premium', item: 'burrito', quantity: 3, unitPrice: 13.5 }); // $50 / $13.50
    expect(s.fills[1].boughtAt).toBeUndefined();
    expect(s.fills[2]).toMatchObject({ boughtAt: 'discounter', item: 'drink', quantity: 1 });
  });
  it('sends ended conversations to the cheaper competitor if it fits, and browsers buy nothing', () => {
    const lineup = [cust(0, 'bargain', { budget: 9 }), cust(1, 'browser'), cust(2, 'bargain', { budget: 7 })];
    const outcomes: ConversationOutcome[] = [{ kind: 'end' }, { kind: 'end' }, { kind: 'out-of-turns' }];
    const s = settle(lineup, outcomes, usualStock, comp);
    expect(s.fills[0]).toMatchObject({ boughtAt: 'discounter', item: 'taco', quantity: 1, unitPrice: 8 });
    expect(s.fills[1].boughtAt).toBeUndefined();
    expect(s.fills[2].boughtAt).toBeUndefined(); // $7 doesn't cover the $8 plate
  });
});

describe('books', () => {
  it('closes the books for you and both competitors', () => {
    const lineup = [cust(0, 'regular', { budget: 14 }), cust(1, 'bargain', { wantItem: 'burrito' }), cust(2, 'bargain')];
    const outcomes: ConversationOutcome[] = [deal('taco', 1, 8), { kind: 'walk', to: 'discounter' }, deal('taco', 1, 7.2)];
    const stock: Units = { taco: 10, burrito: 4, drink: 10 };
    const stockCost = 10 * 2.5 + 4 * 4.5 + 10 * 0.6; // 49
    const s = settle(lineup, outcomes, stock, comp);
    const w = walkups(day1, s.stockAfterDeals, 1);
    const b = closeBooks({ prices: day1, stock, stockCost, settlement: s, walkups: w, cashStart: 200 });

    // You: 2 haggled tacos plus walk-ups (8 tacos, 4 of 5 burritos, 9 drinks).
    expect(w.served.you).toEqual({ taco: 8, burrito: 4, drink: 9 });
    expect(w.turnedAway.burrito).toBe(1);
    expect(b.you.units).toEqual({ taco: 10, burrito: 4, drink: 9 });
    expect(b.you.haggledRevenue).toBe(15.2);
    expect(b.you.revenue).toBe(15.2 + 8 * 9 + 4 * 11 + 9 * 3.5);
    expect(b.you.profit).toBe(Math.round((b.you.revenue - 49) * 100) / 100);
    expect(b.you.waste).toEqual({ taco: 0, burrito: 0, drink: 1 });
    expect(b.you.wasteCost).toBe(MENU.drink.unitCost);
    expect(b.you.avgDiscount).toBeCloseTo(((9 - 8) / 9 + (9 - 7.2) / 9) / 2, 3);
    expect(b.you.cashEnd).toBe(Math.round((200 - 49 + b.you.revenue) * 100) / 100);

    // Discounter: its walk-up share, the turned-away burrito share, and the walker's burrito.
    const d = b.discounter;
    expect(d.units.burrito).toBe(w.served.discounter.burrito + 1);
    expect(d.revenue).toBeCloseTo(d.units.taco * 8 + d.units.burrito * 10 + d.units.drink * 3, 2);
    expect(d.profit).toBeCloseTo(d.revenue - (d.units.taco * 2.25 + d.units.burrito * 4.05 + d.units.drink * 0.54), 2);
    expect(b.premium.units).toEqual(w.served.premium);
  });
  it('summarizes conversation outcomes and writes the regular a line about yesterday', () => {
    const outcomes: ConversationOutcome[] = [deal('taco', 1, 8), { kind: 'walk', to: 'discounter' }, { kind: 'end' }, deal('burrito', 6, 9.9)];
    const cs = summarizeConversations(outcomes);
    expect(cs.deals).toBe(2);
    expect(cs.dealUnits).toBe(7);
    expect(cs.walks.discounter).toBe(1);
    expect(cs.ends).toBe(1);
    const lineup = [cust(0, 'regular', { budget: 14 })];
    const s = settle(lineup, [deal('taco', 1, 8)], usualStock, comp);
    expect(regularMemory(lineup, s, day1.you)).toContain('$1.00 off');
  });
});
