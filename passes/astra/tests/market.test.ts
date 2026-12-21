import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  initial,
  task,
  defaults,
  type Run,
  type Decide,
  type Bid,
  type Reply,
} from "../lib/market";
import { recordFailure } from "../lib/failures";
const plan = { price: 800, prep: 2, reason: "avoid waste" };
const bid: Bid = { action: "bid", cents: 600, line: "Six?" };
const accept: Reply = { action: "accept", cents: 0, line: "Agreed." };
const quote: Reply = { action: "quote", cents: 700, line: "Seven." };
const first = () => initial("dev-1", "day", defaults);
async function play(r: Run, decide: Decide) {
  while (r.status === "running") await advance(r, r.calls, decide);
}
async function open() {
  const r = first();
  r.fold = plan;
  r.steam = plan;
  return r;
}
const act = (r: Run, a: Bid | Reply) => advance(r, r.calls, async () => a);

test("six days with all bids accepted; rush inventory, costs and transcript counts reconcile", async () => {
  const r = initial("dev-1", "full", defaults);
  await play(r, async (t) =>
    t.role === "buyer" ? bid : t.role === "seller" ? accept : plan,
  );
  assert.equal(r.calls, 132);
  assert.equal(r.days.length, 6);
  for (const d of r.days) {
    assert.equal(d.visits.length, 10);
    assert.ok(d.visits.every((v) => v.messages.length === 2));
    assert.equal(d.fold.rush, 8);
    assert.equal(d.fold.sold, 10);
    assert.equal(d.fold.revenue, 6000);
    assert.equal(d.fold.discount, 25);
    assert.equal(d.fold.profit, 800);
    assert.equal(d.steam.profit, -1200);
  }
  assert.equal(
    new Set(r.days.flatMap((d) => d.visits.map((v) => v.buyer))).size,
    4,
  );
});
test("five full rounds expire; not capped at 600 calls", async () => {
  const r = initial("dev-1", "full", defaults);
  await play(r, async (t) =>
    t.role === "buyer" ? bid : t.role === "seller" ? quote : plan,
  );
  assert.equal(r.calls, 612);
  assert.equal(r.days[5].visits[9].messages.length, 10);
  assert.equal(r.days[0].fold.discount, 0);
  assert.equal(r.days[0].fold.sold, 0);
});
test("seller cannot see buyer profile, rival cannot see current plan; both get feedback", async () => {
  const r = first();
  r.size = "full";
  await advance(r, 0, async () => plan);
  assert.ok(!JSON.stringify(task(r)).includes(plan.reason));
  await advance(r, 1, async () => plan);
  assert.ok("profile" in task(r).context);
  await act(r, bid);
  assert.ok(!("profile" in task(r).context));
  assert.ok(!("budget" in task(r).context));
  await act(r, accept);
  for (let i = 1; i < 10; i++) await act(r, { ...bid, action: "walk" });
  assert.deepEqual(
    Object.keys((task(r).context as { yesterday: object }).yesterday),
    ["fold", "steam"],
  );
  await advance(r, r.calls, async () => plan);
  assert.ok("yesterday" in task(r).context);
});
test("rival sellout and budget are binding, direct purchases end immediately", async () => {
  const r = await open();
  r.steam = { ...plan, prep: 1 };
  await act(r, { ...bid, action: "switch" });
  await act(r, { ...bid, action: "buy" });
  await act(r, { ...bid, action: "switch" });
  assert.deepEqual(
    r.visits.map((v) => v.paid),
    [800, 0, 0],
  );
  assert.equal(r.calls, 3);
});
test("quotes respect floor and standing; offers respect budget and binding price", async () => {
  const r = await open();
  await act(r, bid);
  await act(r, { ...quote, cents: 9999 });
  assert.equal(r.messages[1].applied, 800);
  await act(r, bid);
  await act(r, { ...quote, cents: 0 });
  await act(r, { ...bid, action: "buy" });
  assert.equal(r.visits[0].paid, 300);
  await act(r, { ...bid, cents: 9999 });
  await act(r, accept);
  assert.equal(r.visits[1].paid, 700);
  await act(r, { ...bid, cents: 499 });
  await act(r, accept);
  assert.equal(r.visits[2].paid, 0);
});
test("out-of-range plans are corrected; replay skips inference", async () => {
  const r = first();
  await advance(r, 0, async () => ({ ...plan, price: 1, prep: 100 }));
  assert.equal(r.fold?.price, 500);
  assert.equal(r.fold?.prep, 10);
  await advance(r, 0, async () => assert.fail("replay"));
  assert.equal(r.calls, 1);
});
test("timeout is recorded; nested 402 stops without retry or leaking exception text", async () => {
  const r = first();
  recordFailure(r, { name: "TimeoutError" }, false);
  assert.match(r.issues[0], /timeout/);
  assert.equal(r.status, "running");
  recordFailure(
    r,
    { lastError: { cause: { statusCode: 402, message: "private" } } },
    false,
  );
  assert.equal(r.status, "budget");
  assert.doesNotMatch(JSON.stringify(r), /private/);
  await advance(r, 0, async () => assert.fail("stopped"));
});
