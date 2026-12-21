import { z } from 'zod';

export const MenuItemIdSchema = z.enum([
  'bao_set',
  'chili_noodles',
  'scallion_pancake',
  'yuzu_tea',
]);

export const PriceMapSchema = z.object({
  bao_set: z.number(),
  chili_noodles: z.number(),
  scallion_pancake: z.number(),
  yuzu_tea: z.number(),
});

export const StockMapSchema = z.object({
  bao_set: z.number().int(),
  chili_noodles: z.number().int(),
  scallion_pancake: z.number().int(),
  yuzu_tea: z.number().int(),
});

export const OrderLineSchema = z.object({
  itemId: MenuItemIdSchema,
  qty: z.number().int().min(1),
});

export const PricingOutputSchema = z.object({
  prices: PriceMapSchema,
  stock: StockMapSchema,
  strategyNotes: z.string(),
  rationale: z.string(),
});

export const CompetitorOutputSchema = z.object({
  prices: PriceMapSchema,
  dailyPromoTagline: z.string(),
  rationale: z.string(),
});

export const CustomerTurnSchema = z.object({
  message: z.string(),
  action: z.enum(['INQUIRE', 'COUNTER_OFFER', 'ACCEPT_VENDOR_OFFER', 'WALK_AWAY']),
  requestedOrder: z.array(OrderLineSchema),
  proposedTotalUsd: z.number().nullable(),
  internalReasoning: z.string(),
});

export const VendorTurnSchema = z.object({
  message: z.string(),
  action: z.enum(['OFFER', 'HOLD_PRICE', 'ACCEPT_CUSTOMER_PROPOSAL', 'WALK_AWAY']),
  proposedOrder: z.array(OrderLineSchema),
  proposedTotalUsd: z.number().nullable(),
  tacticTag: z.enum([
    'HOLD_FIRM',
    'BUNDLE_UPSELL',
    'MODEST_CONCESSION',
    'VOLUME_TIER',
    'CLEARANCE',
    'SUBSTITUTE',
    'WALK_AWAY',
  ]),
  internalReasoning: z.string(),
});

export const DaySummarySchema = z.object({
  headline: z.string(),
  executiveSummary: z.string(),
  wins: z.array(z.string()),
  leaksAndMistakes: z.array(z.string()),
  tomorrowWatchlist: z.array(z.string()),
});

export type PricingOutput = z.infer<typeof PricingOutputSchema>;
export type CompetitorOutput = z.infer<typeof CompetitorOutputSchema>;
export type CustomerTurnOutput = z.infer<typeof CustomerTurnSchema>;
export type VendorTurnOutput = z.infer<typeof VendorTurnSchema>;
export type DaySummaryOutput = z.infer<typeof DaySummarySchema>;
