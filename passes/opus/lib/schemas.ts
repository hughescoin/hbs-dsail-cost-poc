import { z } from 'zod';

// No numeric bounds in the schemas: the harness checks ranges and asks for a
// repair, so the schemas stay inside what every provider's structured output supports.

const item = z.enum(['taco', 'burrito', 'drink']);

export const sellerReplySchema = z.object({
  message: z.string().describe('What the customer hears: one or two sentences.'),
  action: z.enum(['offer', 'hold', 'accept', 'end']),
  item: item.nullable().describe('offer: the item. hold: optional item to offer at the list price. Otherwise null.'),
  quantity: z.number().nullable().describe('offer: whole units. hold: optional. Otherwise null.'),
  unitPrice: z.number().nullable().describe('offer: price per unit in dollars. Otherwise null.'),
  note: z.string().describe('One private sentence on why. The customer never sees it.'),
});

export const customerReplySchema = z.object({
  message: z.string().describe('What the seller hears: one or two sentences.'),
  action: z.enum(['ask', 'propose', 'accept', 'walk']),
  item: item.nullable().describe('propose: the item. Otherwise null.'),
  quantity: z.number().nullable().describe('propose: whole units. Otherwise null.'),
  unitPrice: z.number().nullable().describe('propose: price per unit in dollars you would pay. Otherwise null.'),
  walkTo: z.enum(['discounter', 'premium', 'nobody']).nullable().describe('walk: where you go. Otherwise null.'),
  note: z.string().describe('One private sentence on why. The seller never sees it.'),
});

const itemPlan = z.object({
  price: z.number().describe('Listed price per unit in dollars.'),
  stock: z.number().describe('Whole units to buy this morning at unit cost.'),
  floor: z.number().describe('Lowest price per unit the negotiation agent may accept.'),
});

export const pricingSchema = z.object({
  taco: itemPlan,
  burrito: itemPlan,
  drink: itemPlan,
  note: z.string().describe('One or two sentences on why you chose these prices and stock.'),
});

export const competitorSchema = z.object({
  taco: z.number().describe('Posted price for a taco plate in dollars.'),
  burrito: z.number().describe('Posted price for a burrito in dollars.'),
  drink: z.number().describe('Posted price for an agua fresca in dollars.'),
  note: z.string().describe('One sentence on why.'),
});

export const summarizerSchema = z.object({
  report: z.string().describe('The day report, at most 150 words.'),
});
