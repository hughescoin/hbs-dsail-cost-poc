export const settings = {
  days: 6,
  visits: 10,
  rounds: 5,
  prep: 300,
  rush: 500,
  rent: 600,
};
export const defaults = {
  seller:
    "Protect margin early. As closing approaches, discount spare boxes before they go to waste. Explain the value of a fresh batch.",
  buyer:
    "Compare both stalls before you buy. Make a realistic offer and walk away if the seller cannot meet your needs.",
};
export const buyers = [
  {
    name: "Regular",
    budget: 1000,
    motive: "You prefer Fold and reward consistent quality.",
  },
  {
    name: "Deal hunter",
    budget: 700,
    motive: "Drive a hard bargain. Prefer the cheapest box.",
  },
  {
    name: "Browser",
    budget: 850,
    motive: "You are curious, not hungry. Leaving is easy.",
  },
  {
    name: "Commuter",
    budget: 1200,
    motive: "Your train leaves soon. Prefer an immediate sale over haggling.",
  },
];
export type Size = "full" | "day" | "negotiation";
export type Plan = { price: number; prep: number; reason: string };
export type Bid = {
  action: "bid" | "buy" | "switch" | "walk";
  cents: number;
  line: string;
};
export type Reply = {
  action: "accept" | "quote" | "decline";
  cents: number;
  line: string;
};
type Message = (Bid | Reply) & {
  role: "buyer" | "seller";
  applied: number;
  note?: string;
};
export type Visit = {
  buyer: string;
  messages: Message[];
  sale: "Fold" | "Steam" | "None";
  paid: number;
  outcome: string;
};
type Stall = Plan & {
  sold: number;
  revenue: number;
  leftover: number;
  rush: number;
  discount: number;
  profit: number;
};
type Day = { fold: Stall; steam: Stall; visits: Visit[] };
export type Run = {
  id: string;
  size: Size;
  briefs: typeof defaults;
  status: "running" | "complete" | "budget" | "failed";
  started: number;
  finished?: number;
  calls: number;
  modelMs: number;
  issues: string[];
  days: Day[];
  fold?: Plan;
  steam?: Plan;
  visits: Visit[];
  messages: Message[];
};
export function initial(id: string, size: Size, briefs: typeof defaults): Run {
  return {
    id,
    size,
    briefs,
    started: Date.now(),
    status: "running",
    calls: 0,
    modelMs: 0,
    issues: [],
    days: [],
    visits: [],
    messages: [],
  };
}
function books(plan: Plan, visits: Visit[], name: "Fold" | "Steam"): Stall {
  const sales = visits.filter((v) => v.sale === name);
  const sold = sales.length,
    revenue = sales.reduce((n, v) => n + v.paid, 0);
  const rush = Math.max(0, sold - plan.prep);
  return {
    ...plan,
    sold,
    revenue,
    leftover: Math.max(0, plan.prep - sold),
    rush,
    discount: sold
      ? (100 * (plan.price * sold - revenue)) / (plan.price * sold)
      : 0,
    profit:
      revenue -
      settings.prep * plan.prep -
      settings.rush * rush -
      settings.rent,
  };
}
const traffic = (r: Run) => (r.size === "negotiation" ? 1 : settings.visits);
const profile = (r: Run) =>
  buyers[(r.days.length * settings.visits + r.visits.length) % buyers.length];
function board(r: Run) {
  const fold = books(r.fold!, r.visits, "Fold"),
    steam = books(r.steam!, r.visits, "Steam");
  const last = r.messages.at(-1);
  const standing = last?.role === "seller" ? last.applied : r.fold!.price;
  return {
    fold,
    steam,
    standing,
    floor: fold.leftover ? settings.prep : settings.rush,
  };
}
export type Task = {
  role: "pricing" | "competitor" | "buyer" | "seller";
  strategy: string;
  context: object;
};
function stats(s: Stall) {
  const { price, prep, sold, revenue, leftover, rush, discount, profit } = s;
  return { price, prep, sold, revenue, leftover, rush, discount, profit };
}
export function task(r: Run): Task {
  const prev = r.days.at(-1);
  const yesterday = prev
    ? { fold: stats(prev.fold), steam: stats(prev.steam) }
    : null;
  const market = {
    day: r.days.length + 1,
    traffic: traffic(r),
    item: "One box of six dumplings. Fold: pan-fried; Steam: steamed.",
  };
  const economics = {
    prepCost: settings.prep,
    rent: settings.rent,
    unsoldValue: 0,
  };
  if (!r.fold)
    return {
      role: "pricing",
      strategy: r.briefs.seller,
      context: { ...market, ...economics, rushCost: settings.rush, yesterday },
    };
  if (!r.steam)
    return {
      role: "competitor",
      strategy:
        "Maximize your own profit by winning shoppers at a competitive fixed price. You cannot restock.",
      context: { ...market, ...economics, yesterday },
    };
  const { fold, steam, standing, floor } = board(r);
  const publicInfo = {
    ...market,
    visitor: r.visits.length + 1,
    round: Math.floor(r.messages.length / 2) + 1,
    rounds: settings.rounds,
    foldList: fold.price,
    foldReady: fold.leftover,
    standing,
    steamList: steam.price,
    steamLeft: steam.leftover,
    dialogue: r.messages,
  };
  if (r.messages.at(-1)?.role === "buyer")
    return {
      role: "seller",
      strategy: r.briefs.seller,
      context: {
        ...publicInfo,
        ...economics,
        yesterday,
        floor,
        rushCost: settings.rush,
        bid: r.messages.at(-1)!.applied,
      },
    };
  const published = (s: Stall) => ({ price: s.price, sold: s.sold });
  return {
    role: "buyer",
    strategy: r.briefs.buyer,
    context: {
      ...publicInfo,
      profile: profile(r),
      yesterday: prev
        ? { fold: published(prev.fold), steam: published(prev.steam) }
        : null,
    },
  };
}
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(n)));
function settle(r: Run, sale: Visit["sale"], paid: number, outcome: string) {
  r.visits.push({
    buyer: profile(r).name,
    messages: r.messages,
    sale,
    paid,
    outcome,
  });
  r.messages = [];
  if (r.visits.length !== traffic(r)) return;
  const { fold, steam } = board(r);
  r.days.push({ fold, steam, visits: r.visits });
  r.visits = [];
  delete r.fold;
  delete r.steam;
  if (r.days.length === (r.size === "full" ? settings.days : 1)) {
    r.status = "complete";
    r.finished = Date.now();
  }
}
// Only the structured action can move money. Preserve the literal response alongside its effective price.
function trade(r: Run, decision: Bid | Reply) {
  const { standing, floor, steam } = board(r),
    { budget } = profile(r);
  const last = r.messages.at(-1);
  const role = last?.role === "buyer" ? "seller" : "buyer";
  const msg: Message = { ...decision, role, applied: 0 };
  r.messages.push(msg);
  const no = (why: string) => settle(r, "None", 0, why);
  switch (decision.action) {
    case "buy":
      if (standing > budget) return no("Over budget");
      msg.applied = standing;
      return settle(r, "Fold", standing, "Bought at offer");
    case "walk":
      return no("Walked away");
    case "switch":
      if (!steam.leftover || steam.price > budget)
        return no("Rival unavailable or over budget");
      msg.applied = steam.price;
      return settle(r, "Steam", steam.price, "Switched stalls");
    case "bid":
      msg.applied = clamp(decision.cents, 1, Math.min(budget, standing));
      break;
    case "accept":
      if (!last || last.applied < floor) return no("Bid below cost");
      msg.applied = last.applied;
      return settle(r, "Fold", msg.applied, "Accepted bid");
    case "decline":
      return no("Seller declined");
    case "quote":
      msg.applied = clamp(decision.cents, floor, standing);
      break;
  }
  if (msg.applied !== decision.cents) msg.note = "Adjusted to market rules";
  if (r.messages.length === 2 * settings.rounds) no("Offer expired");
}
export type Decide = (t: Task) => Promise<Plan | Bid | Reply>;
export async function advance(r: Run, cursor: number, decide: Decide) {
  if (r.status !== "running" || cursor !== r.calls) return;
  const next = task(r),
    start = Date.now();
  const decision = await decide(next);
  r.modelMs += Date.now() - start;
  if ("price" in decision) {
    const plan = {
      ...decision,
      price: clamp(decision.price, 500, 1500),
      prep: clamp(decision.prep, 1, traffic(r)),
    };
    if (next.role === "pricing") r.fold = plan;
    else r.steam = plan;
  } else trade(r, decision);
  r.calls++;
}
