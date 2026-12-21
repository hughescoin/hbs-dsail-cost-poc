import { ITEM_IDS, MENU, round2, type ItemId } from './config';
import type { CustomerReply, Offer, Prices, SellerReply, Units } from './types';

const EPS = 1e-6;

function isItem(x: unknown): x is ItemId {
  return typeof x === 'string' && (ITEM_IDS as string[]).includes(x);
}

function isWhole(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && Math.abs(n - Math.round(n)) < EPS;
}

export type SellerContext = {
  prices: Prices;
  floors: Prices;
  stock: Units; // morning stock
  latestProposal: Offer | null;
  latestOffer: Offer | null;
};

export type SellerCheck = { problems: string[]; offer: Offer | null };

/** Seller offer/accept checks. Returns the terms the reply puts on the table. */
export function checkSeller(r: SellerReply, ctx: SellerContext): SellerCheck {
  const problems: string[] = [];
  if (r.action === 'offer') {
    if (!isItem(r.item)) problems.push('An offer must name an item: taco, burrito or drink.');
    if (!isWhole(r.quantity) || (r.quantity ?? 0) < 1) problems.push('An offer must have a whole quantity of 1 or more.');
    if (typeof r.unitPrice !== 'number' || !Number.isFinite(r.unitPrice) || r.unitPrice <= 0)
      problems.push('An offer must have a unit price above zero.');
    if (problems.length) return { problems, offer: null };
    const item = r.item as ItemId;
    const quantity = Math.round(r.quantity as number);
    const unitPrice = round2(r.unitPrice as number);
    if (unitPrice < ctx.floors[item] - EPS)
      problems.push(`$${unitPrice.toFixed(2)} is below today's floor of $${ctx.floors[item].toFixed(2)} for ${MENU[item].short}.`);
    if (quantity > ctx.stock[item]) problems.push(`${quantity} is more than the morning stock of ${ctx.stock[item]} ${MENU[item].short}.`);
    return { problems, offer: problems.length ? null : { item, quantity, unitPrice } };
  }
  if (r.action === 'accept') {
    const p = ctx.latestProposal;
    if (!p) return { problems: ['There is no customer proposal to accept.'], offer: null };
    if (p.unitPrice < ctx.floors[p.item] - EPS)
      problems.push(
        `The customer's $${p.unitPrice.toFixed(2)} is below today's floor of $${ctx.floors[p.item].toFixed(2)} for ${MENU[p.item].short}.`,
      );
    if (p.quantity > ctx.stock[p.item]) problems.push(`${p.quantity} is more than the morning stock of ${ctx.stock[p.item]} ${MENU[p.item].short}.`);
    return { problems, offer: problems.length ? null : p };
  }
  if (r.action === 'hold') {
    // Hold keeps the latest offer. Naming an item offers it at the list price.
    if (isItem(r.item)) {
      const quantity = isWhole(r.quantity) && (r.quantity as number) >= 1
        ? Math.round(r.quantity as number)
        : ctx.latestProposal?.item === r.item
          ? ctx.latestProposal.quantity
          : 1;
      if (quantity > ctx.stock[r.item]) {
        return { problems: [`${quantity} is more than the morning stock of ${ctx.stock[r.item]} ${MENU[r.item].short}.`], offer: null };
      }
      return { problems: [], offer: { item: r.item, quantity, unitPrice: ctx.prices[r.item] } };
    }
    if (ctx.latestOffer) return { problems: [], offer: ctx.latestOffer };
    if (ctx.latestProposal && ctx.latestProposal.quantity <= ctx.stock[ctx.latestProposal.item]) {
      const p = ctx.latestProposal;
      return { problems: [], offer: { item: p.item, quantity: p.quantity, unitPrice: ctx.prices[p.item] } };
    }
    return { problems: [], offer: null };
  }
  return { problems: [], offer: null };
}

export type CustomerContext = { budget: number; latestOffer: Offer | null };
export type CustomerCheck = { problems: string[]; offer: Offer | null };

export function checkCustomer(r: CustomerReply, ctx: CustomerContext): CustomerCheck {
  const problems: string[] = [];
  if (r.action === 'propose') {
    if (!isItem(r.item)) problems.push('A proposal must name an item: taco, burrito or drink.');
    if (!isWhole(r.quantity) || (r.quantity ?? 0) < 1) problems.push('A proposal must have a whole quantity of 1 or more.');
    if (typeof r.unitPrice !== 'number' || !Number.isFinite(r.unitPrice) || r.unitPrice <= 0)
      problems.push('A proposal must have a unit price above zero.');
    if (problems.length) return { problems, offer: null };
    const offer: Offer = { item: r.item as ItemId, quantity: Math.round(r.quantity as number), unitPrice: round2(r.unitPrice as number) };
    const total = round2(offer.quantity * offer.unitPrice);
    if (total > ctx.budget + EPS) problems.push(`That totals $${total.toFixed(2)}, which is over your budget of $${ctx.budget.toFixed(2)}.`);
    return { problems, offer: problems.length ? null : offer };
  }
  if (r.action === 'accept') {
    const o = ctx.latestOffer;
    if (!o) return { problems: ['There is no seller offer to accept. Propose terms instead.'], offer: null };
    const total = round2(o.quantity * o.unitPrice);
    if (total > ctx.budget + EPS) problems.push(`The offer totals $${total.toFixed(2)}, which is over your budget of $${ctx.budget.toFixed(2)}.`);
    return { problems, offer: problems.length ? null : o };
  }
  if (r.action === 'walk') {
    if (r.walkTo !== 'discounter' && r.walkTo !== 'premium' && r.walkTo !== 'nobody')
      problems.push('A walk must set walkTo to discounter, premium or nobody.');
    return { problems, offer: null };
  }
  return { problems, offer: null };
}

// Morning checks --------------------------------------------------------------

export type PricingPlan = Record<ItemId, { price: number; stock: number; floor: number }>;

export function checkPricing(plan: PricingPlan, cash: number): string[] {
  const problems: string[] = [];
  let cost = 0;
  for (const id of ITEM_IDS) {
    const p = plan[id];
    if (!p) {
      problems.push(`Missing ${id}.`);
      continue;
    }
    if (!(p.price > 0)) problems.push(`${MENU[id].short}: the price must be above zero.`);
    if (!(p.floor >= 0) || p.floor > p.price + EPS) problems.push(`${MENU[id].short}: the floor must be between zero and the price.`);
    if (!isWhole(p.stock) || p.stock < 0) problems.push(`${MENU[id].short}: stock must be a whole number of zero or more.`);
    cost += (p.stock ?? 0) * MENU[id].unitCost;
  }
  if (cost > cash + EPS) problems.push(`The stock costs $${cost.toFixed(2)}, more than the $${cash.toFixed(2)} cash on hand.`);
  return problems;
}

export function checkCompetitor(prices: Prices): string[] {
  return ITEM_IDS.filter((id) => !(prices[id] > 0)).map((id) => `${MENU[id].short}: the price must be above zero.`);
}

/** Scale stock down to fit the cash on hand (used by the morning fallback). */
export function fitStockToCash(stock: Units, cash: number): Units {
  const cost = ITEM_IDS.reduce((s, id) => s + stock[id] * MENU[id].unitCost, 0);
  if (cost <= cash + EPS) return { ...stock };
  const f = cash / cost;
  const out = { taco: 0, burrito: 0, drink: 0 } as Units;
  for (const id of ITEM_IDS) out[id] = Math.floor(stock[id] * f);
  return out;
}
