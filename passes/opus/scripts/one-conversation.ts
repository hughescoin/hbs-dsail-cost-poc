// Slice 1: one conversation from the terminal, the negotiation agent against a bargain hunter.
// Usage: npx tsx scripts/one-conversation.ts dev-1
// It calls the conversation step function directly; without the Workflow compiler it's a plain function.
process.loadEnvFile('.env.development.local');

import { COMPETITOR_IDS, DEFAULT_BUYER_BOX, DEFAULT_FLOOR_FRACTION, DEFAULT_SELLER_BOX, ITEM_IDS, MENU, money, round2, SIM, STALLS } from '@/lib/config';
import { buildLineup } from '@/lib/lineup';
import type { Prices, Units } from '@/lib/types';
import { estimateCost, totalUsage } from '@/lib/usage';
import { conversation } from '@/workflows/steps/conversation';

async function main() {
  const runId = process.argv[2];
  if (!runId) throw new Error('Pass a run id, e.g. dev-1');

  const prices = Object.fromEntries(ITEM_IDS.map((id) => [id, MENU[id].usualPrice])) as Prices;
  const floors = Object.fromEntries(ITEM_IDS.map((id) => [id, round2(MENU[id].usualPrice * DEFAULT_FLOOR_FRACTION)])) as Prices;
  const stock = Object.fromEntries(ITEM_IDS.map((id) => [id, MENU[id].usualStock])) as Units;
  const competitorPrices = Object.fromEntries(COMPETITOR_IDS.map((c) => [c, STALLS[c].day1Prices])) as Record<'discounter' | 'premium', Prices>;

  // First bargain hunter in the day-1 line for the default seed.
  const lineup = buildLineup(SIM.defaultSeed, 1, 'You come to Pixel Tacos most weekdays.');
  const customer = lineup.find((c) => c.persona === 'bargain');
  if (!customer) throw new Error('No bargain hunter in the day-1 lineup');
  console.log(`Run ${runId}: ${customer.name}, budget ${money(customer.budget)}, wants ${customer.wantQty} ${customer.wantItem}\n`);

  const t = await conversation({
    runId,
    save: false,
    customer,
    ctx: { day: 1, days: SIM.days, sellerBox: DEFAULT_SELLER_BOX, buyerBox: DEFAULT_BUYER_BOX, prices, floors, stock, competitorPrices },
  });

  for (const e of t.turns) {
    const terms = e.offer ? ` ${e.offer.quantity}×${e.offer.item} @ ${money(e.offer.unitPrice)}` : e.walkTo ? ` → ${e.walkTo}` : '';
    console.log(`T${e.turn} ${e.side.padEnd(8)} [${e.action}${terms}] ${e.message}`);
    console.log(`   note: ${e.note}${e.checks.length ? `\n   checks: ${e.checks.join(' | ')}` : ''}  (${(e.ms / 1000).toFixed(1)}s)`);
  }
  const u = totalUsage(t.usage);
  console.log(`\nOutcome: ${JSON.stringify(t.outcome)}`);
  console.log(`Calls ${u.calls} (repairs ${t.repairs}, overrides ${t.overrides}); tokens in ${u.inputTokens}, out ${u.outputTokens}, reasoning ${u.reasoningTokens}`);
  console.log(`Seconds: conversation ${(t.ms / 1000).toFixed(1)}, per call ${(u.ms / u.calls / 1000).toFixed(1)}`);
  console.log(`Per call: ${Math.round(u.inputTokens / u.calls)} in, ${Math.round(u.outputTokens / u.calls)} out. List-price estimate ${money(estimateCost(u))}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
