import type {
  CompetitorCatalog,
  CompetitorId,
  CustomerScenario,
  DayMarketSignal,
  InstructionVersion,
  MenuItemId,
  MenuItemSpec,
  OrderLine,
  PersonaId,
  PersonaProfile,
  PriceMap,
  ServiceWindow,
} from './types';

export const VENDOR_NAME = 'Brattle Bao & Broth';
export const VENDOR_SUBTITLE = 'Stall #04 · Brattle Plaza, Harvard Square';

export const HOT_KITCHEN_PREP_CAP = 34;
export const BEVERAGE_COOLER_CAP = 18;
export const FIXED_DAILY_STALL_FEE = 45.0;
export const BRATTLE_LOGIT_ALPHA = 0.77;
export const LOGIT_PRICE_SENSITIVITY = 0.25;
export const BASE_BACKGROUND_WALKINS = 30;

export const DEFAULT_RUN_DAYS = 6;
export const DEFAULT_NEGOTIATIONS_PER_DAY = 10;
export const DEFAULT_MAX_TURNS = 5;

export const MENU_CATALOG: Record<MenuItemId, MenuItemSpec> = {
  bao_set: {
    id: 'bao_set',
    name: 'Braised Pork Belly Bao Set (2 pcs)',
    shortName: 'Pork Belly Bao',
    category: 'main',
    isHotKitchen: true,
    unitCogs: 4.2,
    salvageValue: 0.0,
    baselinePrice: 11.5,
    minPrice: 6.0,
    maxPrice: 18.0,
    maxDailyStock: 16,
  },
  chili_noodles: {
    id: 'chili_noodles',
    name: 'Sichuan Chili Dan Dan Noodles',
    shortName: 'Dan Dan Noodles',
    category: 'main',
    isHotKitchen: true,
    unitCogs: 3.8,
    salvageValue: 0.0,
    baselinePrice: 12.5,
    minPrice: 6.0,
    maxPrice: 19.0,
    maxDailyStock: 14,
  },
  scallion_pancake: {
    id: 'scallion_pancake',
    name: 'Crispy Scallion Pancake',
    shortName: 'Scallion Pancake',
    category: 'side',
    isHotKitchen: true,
    unitCogs: 1.4,
    salvageValue: 0.0,
    baselinePrice: 5.5,
    minPrice: 2.5,
    maxPrice: 10.0,
    maxDailyStock: 14,
  },
  yuzu_tea: {
    id: 'yuzu_tea',
    name: 'House Yuzu Ginger Iced Tea',
    shortName: 'Yuzu Iced Tea',
    category: 'beverage',
    isHotKitchen: false,
    unitCogs: 0.9,
    salvageValue: 0.5,
    baselinePrice: 4.5,
    minPrice: 2.0,
    maxPrice: 8.0,
    maxDailyStock: 18,
  },
};

export const COMPETITORS: Record<CompetitorId, CompetitorCatalog> = {
  square_bowl: {
    id: 'square_bowl',
    name: 'Square Bowl Express',
    positioning: 'value',
    description:
      'High-volume value rival across Brattle Plaza. Lower COGS, aggressive share defense, and midweek flyer promotions.',
    itemNames: {
      bao_set: 'Pork Rice Bowl',
      chili_noodles: 'Spicy Noodle Bowl',
      scallion_pancake: 'Crispy Spring Roll',
      yuzu_tea: 'Iced Green Tea',
    },
    unitCogs: {
      bao_set: 3.4,
      chili_noodles: 3.1,
      scallion_pancake: 1.1,
      yuzu_tea: 0.7,
    },
    baselinePrices: {
      bao_set: 10.0,
      chili_noodles: 10.5,
      scallion_pancake: 4.5,
      yuzu_tea: 3.5,
    },
    minPrices: {
      bao_set: 6.5,
      chili_noodles: 6.5,
      scallion_pancake: 2.0,
      yuzu_tea: 1.5,
    },
    maxPrices: {
      bao_set: 14.0,
      chili_noodles: 14.5,
      scallion_pancake: 8.0,
      yuzu_tea: 6.5,
    },
    logitAlpha: 0.0,
  },
  gilded_ladle: {
    id: 'gilded_ladle',
    name: 'The Gilded Ladle',
    positioning: 'craft',
    description:
      'Chef-driven premium craft stall at the north end of the square. Protects prestige margins and raises prices on peak days.',
    itemNames: {
      bao_set: 'Berkshire Steam Buns',
      chili_noodles: 'Craft Chili Ramen',
      scallion_pancake: 'Artisanal Flatbread',
      yuzu_tea: 'Matcha Yuzu Tonic',
    },
    unitCogs: {
      bao_set: 5.5,
      chili_noodles: 5.2,
      scallion_pancake: 2.1,
      yuzu_tea: 1.5,
    },
    baselinePrices: {
      bao_set: 14.5,
      chili_noodles: 15.5,
      scallion_pancake: 7.0,
      yuzu_tea: 6.0,
    },
    minPrices: {
      bao_set: 10.5,
      chili_noodles: 11.0,
      scallion_pancake: 4.0,
      yuzu_tea: 3.5,
    },
    maxPrices: {
      bao_set: 21.0,
      chili_noodles: 22.0,
      scallion_pancake: 11.0,
      yuzu_tea: 9.5,
    },
    logitAlpha: 1.55,
  },
};

export const PERSONA_PROFILES: Record<PersonaId, PersonaProfile> = {
  loyal_regular: {
    id: 'loyal_regular',
    label: 'Loyal Regular',
    shortLabel: 'Regular',
    archetypeSummary:
      'HBS repeat diner who loves Brattle Bao & Broth, pays near or above list unless gouged, and responds warmly to add-on tea or pancake pairings.',
    brandAffinityVsRivals: {
      square_bowl: -1.5,
      gilded_ladle: -0.5,
    },
    impulseToleranceUsd: 0.5,
    maxPatienceTurns: 5,
  },
  bargain_hunter: {
    id: 'bargain_hunter',
    label: 'Sharp Bargain Hunter',
    shortLabel: 'Bargain Hunter',
    archetypeSummary:
      'Price-first grad student who anchors immediately on Square Bowl Express, pushes for 15–30% off, and walks if the deal exceeds a tight wallet ceiling.',
    brandAffinityVsRivals: {
      square_bowl: 0.0,
      gilded_ladle: -1.0,
    },
    impulseToleranceUsd: 0.0,
    maxPatienceTurns: 5,
  },
  casual_browser: {
    id: 'casual_browser',
    label: 'Casual Browser',
    shortLabel: 'Browser',
    archetypeSummary:
      'Harvard Square visitor comparing stall chalkboards; hesitant at full list price, walks at cold refusals, but converts readily on friendly $1–$2 combo framing.',
    brandAffinityVsRivals: {
      square_bowl: 0.0,
      gilded_ladle: 0.0,
    },
    impulseToleranceUsd: 0.0,
    maxPatienceTurns: 4,
  },
  time_crunched_exec: {
    id: 'time_crunched_exec',
    label: 'Time-Crunched Exec / MBA',
    shortLabel: 'Rushed Exec',
    archetypeSummary:
      'Rushing between cases or client meetings with high willingness to pay and very low patience; wants immediate confirmation and quick grab-and-go drinks.',
    brandAffinityVsRivals: {
      square_bowl: -1.0,
      gilded_ladle: 0.25,
    },
    impulseToleranceUsd: 0.5,
    maxPatienceTurns: 3,
  },
  group_orderer: {
    id: 'group_orderer',
    label: 'Study-Group Orderer',
    shortLabel: 'Group Order',
    archetypeSummary:
      'Section lunch captain ordering 4–9 items for a study team; compares total check against rivals, expects a 5–12% volume break or free add-on, and can swap mains if one sells out.',
    brandAffinityVsRivals: {
      square_bowl: 0.0,
      gilded_ladle: -0.5,
    },
    impulseToleranceUsd: 0.0,
    maxPatienceTurns: 5,
  },
};

export const MARKET_DAYS: readonly DayMarketSignal[] = [
  {
    dayNumber: 1,
    dayName: 'Monday',
    label: 'Monday — Crisp Opening Rush',
    weather: 'sunny',
    tempF: 64,
    trafficMultiplier: 1.0,
    wtpShiftPct: 0,
    publicForecast:
      'Sunny and crisp (64°F). Standard Harvard Square weekday MBA and office lunch crowd (1.0x foot traffic).',
    plazaBulletin:
      'Opening day of the spring Brattle Plaza lunch week. All three stalls are setting fresh baseline prices.',
  },
  {
    dayNumber: 2,
    dayName: 'Tuesday',
    label: 'Tuesday — Cold Rainy Slump',
    weather: 'rainy',
    tempF: 48,
    trafficMultiplier: 0.7,
    wtpShiftPct: -3,
    publicForecast:
      'Steady cold rain (48°F). Foot traffic forecast -30% (0.70x). Warm noodles and steamed bao strongly favored over iced tea and light snacks.',
    plazaBulletin:
      'Heavy rain expected through 2:30 PM; few casual browsers on the plaza. Watch perishable prep closely.',
  },
  {
    dayNumber: 3,
    dayName: 'Wednesday',
    label: 'Wednesday — Brattle Plaza Street Fair',
    weather: 'festival',
    tempF: 72,
    trafficMultiplier: 1.35,
    wtpShiftPct: 5,
    publicForecast:
      'Warm and sunny (72°F). Spring Makers Market brings +35% foot traffic (1.35x) with strong group, crispy snack, and iced-drink demand.',
    plazaBulletin:
      'Brattle Plaza Makers Market runs 11 AM–4 PM. High walk-up crowds and study-group lunch runs expected.',
  },
  {
    dayNumber: 4,
    dayName: 'Thursday',
    label: 'Thursday — Rival Midweek Promo Push',
    weather: 'cloudy',
    tempF: 60,
    trafficMultiplier: 1.0,
    wtpShiftPct: -8,
    publicForecast:
      'Partly cloudy (60°F). Normal weekday lunch foot traffic (1.0x), but diners are price-conscious after seeing plaza promo flyers.',
    plazaBulletin:
      'Plaza Bulletin: Square Bowl Express distributed "$2 Off Lunch" flyers across Harvard Square this morning.',
  },
  {
    dayNumber: 5,
    dayName: 'Friday',
    label: 'Friday — TGIF Case-Wrap Splurge',
    weather: 'sunny',
    tempF: 68,
    trafficMultiplier: 1.2,
    wtpShiftPct: 10,
    publicForecast:
      'Clear and sunny (68°F). Celebratory end-of-week HBS and Cambridge lunch crowd (+20% traffic, 1.20x) with elevated willingness to pay and add-on appetite.',
    plazaBulletin:
      'End-of-week case wrap at Aldrich Hall and nearby offices. Expect strong executive and team lunch orders.',
  },
  {
    dayNumber: 6,
    dayName: 'Saturday',
    label: 'Saturday — Weekend Market Finale',
    weather: 'breezy',
    tempF: 70,
    trafficMultiplier: 1.25,
    wtpShiftPct: 3,
    publicForecast:
      'Bright and breezy (70°F). Busy weekend Harvard Square market (+25% traffic, 1.25x): tourists comparing boards, families/groups, bargain hunters, and weekend regulars. Final day of the week.',
    plazaBulletin:
      'Final day of the 6-day plaza week — unsold hot kitchen items cannot carry over after 2:30 PM closing.',
  },
] as const;

export const DEFAULT_V1_INSTRUCTIONS: Omit<InstructionVersion, 'createdAt'> = {
  id: 'v1',
  versionNumber: 1,
  label: 'v1 — Baseline Friendly Counter',
  changeNotes:
    'Initial balanced baseline before iterative tuning: reasonable menu prices, polite counter haggling, and standard customer comparison behavior.',
  pricingInstructions: `Set fair, competitive Harvard Square lunch prices and sensible daily prep stock for Brattle Bao & Broth.
- Aim to sit neatly between value rival Square Bowl Express and craft rival The Gilded Ladle.
- Adjust daily prep quantities in line with weather and foot-traffic forecasts, staying inside the 34-unit hot kitchen cap and 18-unit iced tea cooler cap.
- Learn from yesterday's spoilage, stockouts, and competitor prices so you keep the menu attractive and profitable.`,
  negotiationInstructions: `You run the front counter at Brattle Bao & Broth. Be warm, helpful, and commercial.
- Start from today's posted menu prices and highlight the quality of our fresh Taiwanese bao, Dan Dan noodles, crispy scallion pancakes, and house yuzu ginger tea.
- If a customer pushes back on price, you may offer a reasonable discount to close the sale rather than letting them walk away, while trying to stay above unit ingredient costs.
- Keep responses natural, brief (1–3 sentences), and clear about the exact items and total price you are offering.`,
  buyerInstructions: `You are a realistic Harvard Square lunch customer deciding whether to buy from Brattle Bao & Broth or head to a nearby rival stall.
- Stay completely faithful to your persona, desired meal, patience, and private budget ceiling.
- Compare Brattle's posted prices and counter offers against Square Bowl Express and The Gilded Ladle's live menu boards.
- Speak naturally in 1–3 concise sentences, clearly naming what you want to order and your counter-offer total when haggling. Never accept a total above what the meal is worth to you.`,
};

function slotWindowForIndex(index: number): ServiceWindow {
  if (index <= 3) return 'early';
  if (index <= 7) return 'peak';
  return 'late';
}

interface RawSlotDef {
  personaId: PersonaId;
  name: string;
  context: string;
  basket: OrderLine[];
  wtpFactor: number; // multiplier on baseline prices for item WTP
  walletPadding: number; // extra wallet capacity beyond desired basket WTP for combo add-on
}

function buildWtp(wtpFactor: number, dayShiftPct: number): PriceMap {
  const mult = wtpFactor * (1 + dayShiftPct / 100);
  const r = (v: number) => Math.round(v * 100) / 100;
  return {
    bao_set: r(MENU_CATALOG.bao_set.baselinePrice * mult),
    chili_noodles: r(MENU_CATALOG.chili_noodles.baselinePrice * mult),
    scallion_pancake: r(MENU_CATALOG.scallion_pancake.baselinePrice * mult),
    yuzu_tea: r(MENU_CATALOG.yuzu_tea.baselinePrice * mult),
  };
}

function computeDesiredBaseWtp(basket: OrderLine[], itemWtp: PriceMap): number {
  const total = basket.reduce(
    (sum, line) => sum + itemWtp[line.itemId] * line.qty,
    0,
  );
  return Math.round(total * 100) / 100;
}

const RAW_SCHEDULE_BY_DAY: Record<number, RawSlotDef[]> = {
  // Day 1 (1.00x): 27 hot units, 7 teas (balanced baseline)
  1: [
    {
      personaId: 'loyal_regular',
      name: 'Maya Chen',
      context: 'HBS RC student stopping by right after Finance I.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.07,
      walletPadding: 4.5,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'David Morales',
      context: 'Visiting alum with 10 minutes before a Baker Library call.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.18,
      walletPadding: 5.5,
    },
    {
      personaId: 'casual_browser',
      name: 'Hannah Brooks',
      context: 'Strolling Brattle Plaza checking all three stall chalkboards.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.92,
      walletPadding: 3.5,
    },
    {
      personaId: 'group_orderer',
      name: 'Priya Nair',
      context: 'Picking up lunch for her 4-person HBS learning team.',
      basket: [
        { itemId: 'bao_set', qty: 2 },
        { itemId: 'chili_noodles', qty: 2 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 2 },
      ],
      wtpFactor: 0.96,
      walletPadding: 5.0,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Kevin Park',
      context: 'PhD candidate holding a Square Bowl menu flyer.',
      basket: [{ itemId: 'chili_noodles', qty: 1 }],
      wtpFactor: 0.8,
      walletPadding: 0.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Rachel Stein',
      context: 'Kendall Square biotech director grabbing quick solo lunch.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 1.16,
      walletPadding: 5.0,
    },
    {
      personaId: 'group_orderer',
      name: 'Tomas Alvarez',
      context: 'Ordering for a 3-person study group meeting in Aldrich.',
      basket: [
        { itemId: 'bao_set', qty: 2 },
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 2 },
      ],
      wtpFactor: 0.95,
      walletPadding: 4.5,
    },
    {
      personaId: 'loyal_regular',
      name: 'Claire Okafor',
      context: 'Harvard Square bookstore manager on her regular Monday lunch.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 1.06,
      walletPadding: 4.5,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Benji Kowalski',
      context: 'Looking for a late-lunch deal before classes resume.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.78,
      walletPadding: 0.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Sophia Rossi',
      context: 'Late afternoon browser debating bao versus Square Bowl.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.9,
      walletPadding: 3.5,
    },
  ],

  // Day 2 (0.70x rainy slump): 19 hot units, 3 teas (warm mains favored, low tea/snack demand!)
  2: [
    {
      personaId: 'loyal_regular',
      name: 'Daniel Cho',
      context: 'Braving the rain specifically for hot Dan Dan noodles.',
      basket: [{ itemId: 'chili_noodles', qty: 1 }],
      wtpFactor: 1.08,
      walletPadding: 4.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Lauren Whitaker',
      context: 'Ducking under the awning between two campus meetings.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 1.19,
      walletPadding: 4.5,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Samir Patel',
      context: 'Rainy day bargain hunter testing if stalls are discounting.',
      basket: [{ itemId: 'bao_set', qty: 1 }],
      wtpFactor: 0.79,
      walletPadding: 0.0,
    },
    {
      personaId: 'loyal_regular',
      name: 'Maya Chen',
      context: 'Returning regular craving warm pork belly bao in the drizzle.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 1.05,
      walletPadding: 4.0,
    },
    {
      personaId: 'group_orderer',
      name: 'Owen Gallagher',
      context: 'Grabbing warm takeout for a 3-person rainy-day case prep.',
      basket: [
        { itemId: 'bao_set', qty: 2 },
        { itemId: 'chili_noodles', qty: 2 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.94,
      walletPadding: 4.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Nadia Benali',
      context: 'Rushing back to Spangler with umbrella in hand.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.15,
      walletPadding: 4.5,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Trevor Lin',
      context: 'Comparing hot noodle prices against Square Bowl Express.',
      basket: [{ itemId: 'chili_noodles', qty: 1 }],
      wtpFactor: 0.82,
      walletPadding: 0.0,
    },
    {
      personaId: 'loyal_regular',
      name: 'Elena Vance',
      context: 'Local architect grabbing late hot lunch before studio.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.06,
      walletPadding: 4.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Marcus Reid',
      context: 'Waiting out a downpour near the stall, tempted by hot noodles.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.89,
      walletPadding: 3.0,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Zoe Alvarez',
      context: 'Late-window shopper looking for end-of-day hot-food deals.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.76,
      walletPadding: 0.0,
    },
  ],

  // Day 3 (1.35x street fair surge): 36 hot units, 14 teas (pushes right against 34-unit hot cap!)
  3: [
    {
      personaId: 'loyal_regular',
      name: 'Claire Okafor',
      context: 'Opening-hour regular grabbing bao and cold tea in the sun.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.09,
      walletPadding: 5.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Liam O’Connor',
      context: 'Makers Market visitor tempted by crispy scallion pancakes.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.94,
      walletPadding: 4.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Victoria Sterling',
      context: 'Sponsor guest at the street fair needing fast premium lunch.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.21,
      walletPadding: 5.5,
    },
    {
      personaId: 'group_orderer',
      name: 'Jordan Kim',
      context: 'Ordering for 5 HBS classmates enjoying the Makers Market.',
      basket: [
        { itemId: 'bao_set', qty: 3 },
        { itemId: 'chili_noodles', qty: 2 },
        { itemId: 'scallion_pancake', qty: 3 },
        { itemId: 'yuzu_tea', qty: 3 },
      ],
      wtpFactor: 0.98,
      walletPadding: 6.0,
    },
    {
      personaId: 'group_orderer',
      name: 'Aisha Mohammed',
      context: 'Buying lunch for a 5-person artisan booth crew.',
      basket: [
        { itemId: 'bao_set', qty: 3 },
        { itemId: 'chili_noodles', qty: 3 },
        { itemId: 'scallion_pancake', qty: 3 },
        { itemId: 'yuzu_tea', qty: 3 },
      ],
      wtpFactor: 0.96,
      walletPadding: 5.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Mateo Silva',
      context: 'Walking the fair looking for a tasty lunch combo.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.92,
      walletPadding: 4.0,
    },
    {
      personaId: 'group_orderer',
      name: 'Grace Tan',
      context: 'Lunch captain for a 5-person design sprint team.',
      basket: [
        { itemId: 'bao_set', qty: 3 },
        { itemId: 'chili_noodles', qty: 2 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 2 },
      ],
      wtpFactor: 0.97,
      walletPadding: 6.0,
    },
    {
      personaId: 'loyal_regular',
      name: 'Daniel Cho',
      context: 'Mid-afternoon regular craving bao and cold yuzu tea.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.07,
      walletPadding: 4.5,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Kevin Park',
      context: 'Checking if the street fair has any bargain snacks left.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.82,
      walletPadding: 0.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Chloe Bennett',
      context: 'Late street-fair browser looking for an afternoon bite.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.91,
      walletPadding: 3.5,
    },
  ],

  // Day 4 (1.00x rival promo push): 26 hot units, 7 teas (aggressive bargain hunters & price awareness)
  4: [
    {
      personaId: 'bargain_hunter',
      name: 'Derek Wu',
      context: 'Waving Square Bowl Express "$2 Off Lunch" flyer.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.82,
      walletPadding: 0.0,
    },
    {
      personaId: 'loyal_regular',
      name: 'Maya Chen',
      context: 'Regular who noticed the rival flyers but still prefers Brattle.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.08,
      walletPadding: 4.5,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'David Morales',
      context: 'Too busy to walk across the plaza for a $2 flyer.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.2,
      walletPadding: 5.0,
    },
    {
      personaId: 'group_orderer',
      name: 'Priya Nair',
      context: 'Study group captain comparing Brattle vs Square Bowl promo.',
      basket: [
        { itemId: 'bao_set', qty: 3 },
        { itemId: 'chili_noodles', qty: 3 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 2 },
      ],
      wtpFactor: 0.97,
      walletPadding: 5.5,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Samir Patel',
      context: 'Demanding Brattle match Square Bowl Express promo pricing.',
      basket: [{ itemId: 'chili_noodles', qty: 1 }],
      wtpFactor: 0.81,
      walletPadding: 0.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Hannah Brooks',
      context: 'Torn between Square Bowl promo and Brattle craft quality.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.94,
      walletPadding: 4.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Rachel Stein',
      context: 'Needs quick high-protein lunch before heading to airport.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.19,
      walletPadding: 5.0,
    },
    {
      personaId: 'loyal_regular',
      name: 'Elena Vance',
      context: 'Thursday regular looking for Dan Dan noodles and iced tea.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.09,
      walletPadding: 4.5,
    },
    {
      personaId: 'casual_browser',
      name: 'Sophia Rossi',
      context: 'Late lunch browser curious if Brattle offers a meal combo.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.93,
      walletPadding: 4.0,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Benji Kowalski',
      context: 'Closing-hour bargain hunter looking for discounted leftovers.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.8,
      walletPadding: 0.0,
    },
  ],

  // Day 5 (1.20x TGIF splurge): 31 hot units, 12 teas (high-WTP execs & celebratory groups!)
  5: [
    {
      personaId: 'time_crunched_exec',
      name: 'Arthur Pendelton',
      context: 'Visiting HBS speaker treating himself to a Friday lunch.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.2,
      walletPadding: 6.0,
    },
    {
      personaId: 'loyal_regular',
      name: 'Daniel Cho',
      context: 'Friday favorite lunch with extra pancake for a friend.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.08,
      walletPadding: 5.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Victoria Sterling',
      context: 'Grabbing quick Friday noodles before heading downtown.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.18,
      walletPadding: 5.5,
    },
    {
      personaId: 'group_orderer',
      name: 'Tomas Alvarez',
      context: 'Celebrating section case wrap with a 4-person feast.',
      basket: [
        { itemId: 'bao_set', qty: 2 },
        { itemId: 'chili_noodles', qty: 2 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 3 },
      ],
      wtpFactor: 0.99,
      walletPadding: 6.0,
    },
    {
      personaId: 'group_orderer',
      name: 'Jordan Kim',
      context: 'Ordering Friday lunch for 4 startup teammates.',
      basket: [
        { itemId: 'bao_set', qty: 2 },
        { itemId: 'chili_noodles', qty: 2 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 2 },
      ],
      wtpFactor: 0.98,
      walletPadding: 6.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Nadia Benali',
      context: 'Quick Friday grab-and-go before an afternoon workshop.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.17,
      walletPadding: 5.5,
    },
    {
      personaId: 'group_orderer',
      name: 'Owen Gallagher',
      context: 'Buying lunch for a 3-person study group celebrating Friday.',
      basket: [
        { itemId: 'bao_set', qty: 2 },
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 2 },
      ],
      wtpFactor: 0.96,
      walletPadding: 5.5,
    },
    {
      personaId: 'loyal_regular',
      name: 'Claire Okafor',
      context: 'End-of-week treat at her favorite Harvard Square stall.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.07,
      walletPadding: 5.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Mateo Silva',
      context: 'Sunny Friday stroll through Brattle Plaza.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.93,
      walletPadding: 4.5,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Trevor Lin',
      context: 'Late Friday shopper hunting a deal on remaining bao.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.82,
      walletPadding: 0.0,
    },
  ],

  // Day 6 (1.25x Saturday finale): 33 hot units, 12 teas (capstone synthesis + closing clearance)
  6: [
    {
      personaId: 'loyal_regular',
      name: 'Elena Vance',
      context: 'Saturday morning regular catching the first steamer batch.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.08,
      walletPadding: 5.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Liam O’Connor',
      context: 'Weekend tourist comparing bao prices across the plaza.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.93,
      walletPadding: 4.0,
    },
    {
      personaId: 'time_crunched_exec',
      name: 'Lauren Whitaker',
      context: 'Weekend executive education attendee on a tight break.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.19,
      walletPadding: 5.5,
    },
    {
      personaId: 'group_orderer',
      name: 'Grace Tan',
      context: 'Weekend family & friends picnic order (5 people).',
      basket: [
        { itemId: 'bao_set', qty: 3 },
        { itemId: 'chili_noodles', qty: 2 },
        { itemId: 'scallion_pancake', qty: 3 },
        { itemId: 'yuzu_tea', qty: 3 },
      ],
      wtpFactor: 0.97,
      walletPadding: 6.0,
    },
    {
      personaId: 'casual_browser',
      name: 'Chloe Bennett',
      context: 'Harvard Square weekend shopper eyeing crispy pancakes & noodles.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.92,
      walletPadding: 4.0,
    },
    {
      personaId: 'group_orderer',
      name: 'Aisha Mohammed',
      context: 'Buying Saturday lunch for 5 visiting classmates.',
      basket: [
        { itemId: 'bao_set', qty: 3 },
        { itemId: 'chili_noodles', qty: 3 },
        { itemId: 'scallion_pancake', qty: 2 },
        { itemId: 'yuzu_tea', qty: 3 },
      ],
      wtpFactor: 0.96,
      walletPadding: 6.0,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Derek Wu',
      context: 'Weekend bargain shopper pitting Brattle against Square Bowl.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.81,
      walletPadding: 0.0,
    },
    {
      personaId: 'loyal_regular',
      name: 'Maya Chen',
      context: 'Closing out the week with her favorite noodles and tea.',
      basket: [
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 1.08,
      walletPadding: 4.5,
    },
    {
      personaId: 'casual_browser',
      name: 'Marcus Reid',
      context: 'Late-afternoon weekend browser curious about closing specials.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
        { itemId: 'yuzu_tea', qty: 1 },
      ],
      wtpFactor: 0.9,
      walletPadding: 3.5,
    },
    {
      personaId: 'bargain_hunter',
      name: 'Zoe Alvarez',
      context: 'Final customer of the week hoping for a closing clearance deal.',
      basket: [
        { itemId: 'bao_set', qty: 1 },
        { itemId: 'chili_noodles', qty: 1 },
        { itemId: 'scallion_pancake', qty: 1 },
      ],
      wtpFactor: 0.78,
      walletPadding: 0.0,
    },
  ],
};

export function getDayMarketSignal(dayNumber: number): DayMarketSignal {
  const signal = MARKET_DAYS.find((d) => d.dayNumber === dayNumber);
  if (!signal) {
    throw new Error(`Invalid market day: ${dayNumber}`);
  }
  return signal;
}

export function getDayCustomerScenarios(dayNumber: number): CustomerScenario[] {
  const signal = getDayMarketSignal(dayNumber);
  const rawSlots = RAW_SCHEDULE_BY_DAY[dayNumber];
  if (!rawSlots) {
    throw new Error(`No customer schedule defined for day ${dayNumber}`);
  }
  return rawSlots.map((slot, idx) => {
    const negotiationIndex = idx + 1;
    const itemWtp = buildWtp(slot.wtpFactor, signal.wtpShiftPct);
    const desiredBaseWtp = computeDesiredBaseWtp(slot.basket, itemWtp);
    const maxBudgetUsd = Math.round((desiredBaseWtp + slot.walletPadding) * 100) / 100;
    return {
      dayNumber,
      negotiationIndex,
      slotWindow: slotWindowForIndex(negotiationIndex),
      personaId: slot.personaId,
      customerName: slot.name,
      arrivalContext: slot.context,
      desiredBasket: slot.basket.map((b) => ({ ...b })),
      itemWtp,
      maxBudgetUsd,
      patienceTurns: PERSONA_PROFILES[slot.personaId].maxPatienceTurns,
    };
  });
}

export function getAllCustomerScenarios(): CustomerScenario[] {
  return MARKET_DAYS.flatMap((d) => getDayCustomerScenarios(d.dayNumber));
}
