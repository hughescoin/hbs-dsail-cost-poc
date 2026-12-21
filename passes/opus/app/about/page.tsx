import type { Metadata } from 'next';
import Link from 'next/link';
import { ITEM_SPRITE, PERSONA_SPRITE, Sprite, TRUCK_SPRITE } from '@/components/sprite';
import {
  BUDGET_JITTER,
  COMPETITOR_IDS,
  ITEM_IDS,
  MENU,
  MODEL_LABEL,
  money,
  OFFICE_QTY,
  PERSONAS,
  RUN_ESTIMATE,
  SIM,
  STALLS,
  WALKUP_BASE_POOL,
  WALKUP_SLIDER,
  type PersonaId,
} from '@/lib/config';
import { walkups } from '@/lib/market';

export const metadata: Metadata = { title: 'About · Food Stall Simulator' };

const PERSONA_ORDER: PersonaId[] = ['regular', 'bargain', 'browser', 'office'];

// Walk-up meals a day for Pixel Tacos at day-1 prices and the default slider value.
const day1 = { you: STALLS.you.day1Prices, discounter: STALLS.discounter.day1Prices, premium: STALLS.premium.day1Prices };
const walkupDay1 = walkups(day1, { taco: 999, burrito: 999, drink: 999 }, WALKUP_SLIDER.default);
const walkupMeals = ITEM_IDS.reduce((s, id) => s + walkupDay1.served.you[id], 0);
const walkupPool = ITEM_IDS.reduce((s, id) => s + WALKUP_BASE_POOL[id], 0);
const usualStockCost = ITEM_IDS.reduce((s, id) => s + MENU[id].usualStock * MENU[id].unitCost, 0);

function wants(p: PersonaId): string {
  if (p === 'office') return `${OFFICE_QTY.min} to ${OFFICE_QTY.max} burritos`;
  return PERSONAS[p].wantsText;
}

export default function About() {
  return (
    <article className="story">
      {/* 1. The setup */}
      <section className="story-hero">
        <div>
          <p className="pixel" style={{ color: 'var(--orange)', margin: 0 }}>
            A lunch-market story in {SIM.days} days
          </p>
          <h1 className="hero-title">You run Pixel Tacos.</h1>
          <p>
            Your taco truck is parked in a busy lunch market for {SIM.days} days. Two other trucks park right next to you: <strong>{STALLS.discounter.name}</strong>,
            a cheaper truck, and <strong>{STALLS.premium.name}</strong>, a fancier one. Your goal is simple: have the most profit by the end of the week.
          </p>
          <p>
            You don&apos;t flip the tacos yourself. A crew of AI agents runs the truck, and you coach them in plain English. Then you watch what happens, change one
            thing, and run the week again.
          </p>
          <Link href="/" className="btn" style={{ display: 'inline-block', textDecoration: 'none', marginTop: 6 }}>
            Go to the simulator
          </Link>
        </div>
        <div className="trucks-scene" aria-label="The three trucks in the market">
          {(['discounter', 'you', 'premium'] as const).map((id) => (
            <figure key={id}>
              <Sprite name={TRUCK_SPRITE[id]} scale={id === 'you' ? 3 : 2} label={STALLS[id].name} />
              <figcaption>{STALLS[id].name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* 2. Your truck */}
      <section className="chapter">
        <div className="kicker">Chapter 1</div>
        <h2>Your truck</h2>
        <p>Three things on the menu, each with its own cost and margin. You buy the food each morning and sell it at lunch.</p>
        <div className="cards">
          {ITEM_IDS.map((id) => {
            const m = MENU[id];
            const margin = Math.round(((m.usualPrice - m.unitCost) / m.usualPrice) * 100);
            return (
              <div key={id} className="char-card">
                <div className="art">
                  <Sprite name={ITEM_SPRITE[id]} scale={4} label={m.name} />
                </div>
                <h3>{m.name}</h3>
                <p>
                  Costs you <span className="num">{money(m.unitCost)}</span>. Usual price <span className="num">{money(m.usualPrice)}</span>, a {margin}% margin.
                  Usual stock: {m.usualStock}.
                </p>
              </div>
            );
          })}
        </div>
        <p style={{ marginTop: 16 }}>
          <strong>You start with {money(SIM.startingCash)}.</strong> Each morning you buy food at cost, and you can&apos;t spend more than you have (the usual stock costs{' '}
          {money(usualStockCost)}). Sales go back in the till each evening. Food left at close is thrown out, and its cost is already spent. Daily profit is the day&apos;s
          sales minus the food you bought that morning.
        </p>
      </section>

      {/* 3. Your crew */}
      <section className="chapter">
        <div className="kicker">Chapter 2</div>
        <h2>Your crew: the agents you instruct</h2>
        <p>Both of them read the seller box, your strategy. It has a &quot;Pricing:&quot; part and a &quot;Negotiation:&quot; part.</p>
        <div className="cards">
          <div className="char-card">
            <div className="art" style={{ gap: 8 }}>
              <Sprite name="taco" scale={3} />
              <Sprite name="burrito" scale={3} />
              <Sprite name="drink" scale={3} />
            </div>
            <h3>The pricing agent</h3>
            <p>
              Each morning it sets three numbers for every item: the listed price, how much food to buy, and the floor, the lowest price the haggler may accept. It
              reads yesterday&apos;s numbers for all three trucks and last night&apos;s report.
            </p>
          </div>
          <div className="char-card">
            <div className="art">
              <Sprite name="truckYou" scale={3} />
            </div>
            <h3>The negotiation agent</h3>
            <p>
              It works the window and haggles with each customer: hold the price, make an offer, accept theirs, or politely end a conversation that isn&apos;t worth
              the time. It never goes below the floor. Each conversation lasts up to {SIM.maxTurns} turns.
            </p>
          </div>
        </div>
      </section>

      {/* 4. The customers */}
      <section className="chapter">
        <div className="kicker">Chapter 3</div>
        <h2>The customers</h2>
        <p>
          Every day {SIM.customersPerDay} customers come to your window: Sam the regular, plus {SIM.customersPerDay - 1} others drawn from the shoppers below. The same seed
          ({SIM.defaultSeed}) picks the same lineup every run, so a change in profit comes from your instructions, not a luckier crowd. Budgets vary by up to{' '}
          {Math.round(BUDGET_JITTER * 100)}%. Customers know the other trucks&apos; prices, and that those trucks never haggle.
        </p>
        <div className="cards">
          {PERSONA_ORDER.map((p) => {
            const info = PERSONAS[p];
            return (
              <div key={p} className="char-card">
                <div className="art">
                  <Sprite name={PERSONA_SPRITE[p]} scale={4} label={info.label} />
                </div>
                <h3>{p === 'regular' ? `${info.name} the regular` : `The ${info.label.toLowerCase()}`}</h3>
                <p>{info.card}</p>
                <p className="muted" style={{ fontSize: 14 }}>
                  Budget about {money(info.baseBudget)} · wants {wants(p)}
                  {p === 'regular' ? ' · every day' : ` · ${Math.round(info.share * 100)}% of the crowd`}
                </p>
              </div>
            );
          })}
          <div className="char-card">
            <div className="art">
              <Sprite name="crowd" scale={3} label="Walk-up buyers" />
            </div>
            <h3>Walk-up buyers</h3>
            <p>
              They don&apos;t haggle. They pay the posted price at whichever truck looks best: cheaper prices win more of them, and {STALLS.premium.name} wins some on
              quality. If you sell out, they go next door.
            </p>
            <p className="muted" style={{ fontSize: 14 }}>
              About {walkupPool} a day across all trucks; about {walkupMeals} come to you at day-1 prices.
            </p>
          </div>
        </div>
      </section>

      {/* 5. The rivals */}
      <section className="chapter">
        <div className="kicker">Chapter 4</div>
        <h2>The rivals</h2>
        <p>Each morning both rivals post their prices, also set by AI. They never haggle, and they never run out of food.</p>
        <div className="cards">
          {COMPETITOR_IDS.map((id) => (
            <div key={id} className="char-card">
              <div className="art">
                <Sprite name={TRUCK_SPRITE[id]} scale={3} label={STALLS[id].name} />
              </div>
              <h3>{STALLS[id].name}</h3>
              <p>{STALLS[id].blurb}</p>
              <p className="muted" style={{ fontSize: 14 }}>
                Day-1 prices: {ITEM_IDS.map((i) => `${MENU[i].short.toLowerCase()} ${money(STALLS[id].day1Prices[i])}`).join(', ')}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. A day in the market */}
      <section className="chapter">
        <div className="kicker">Chapter 5</div>
        <h2>A day in the market</h2>
        <div className="timeline">
          {[
            ['Morning', 'Your pricing agent sets prices, stock and floors. The rivals post their prices. You buy the food.'],
            ['Lunch rush', `${SIM.customersPerDay} customers haggle at your window, all at the same time.`],
            ['Orders filled', 'At close, deals are filled in line order. If food runs out, a late deal goes unfilled and that customer eats next door.'],
            ['Walk-ups', 'Walk-up buyers pay posted prices, split across the trucks by price and quality, up to what you have left.'],
            ['Close', 'Leftover food is thrown out. Sales, waste and profit go in the books for all three trucks.'],
            ['Evening report', 'A summarizer writes up what customers said and why sales were lost, for tomorrow morning.'],
          ].map(([title, text], i) => (
            <div key={title} className="step">
              <div className="step-n">{i + 1}</div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. How to play */}
      <section className="chapter">
        <div className="kicker">Chapter 6</div>
        <h2>How to play</h2>
        <ul className="tips">
          <li>
            <strong>The seller box is your strategy.</strong> It&apos;s what you&apos;re trying to improve.
          </li>
          <li>
            <strong>The buyer box and the walk-up slider set the market.</strong> They change the test, not your strategy. The slider goes from {WALKUP_SLIDER.min}× (no
            walk-ups at all) to {WALKUP_SLIDER.max}×.
          </li>
          <li>
            <strong>Change one thing at a time.</strong> Change your strategy and the market in separate runs, or you won&apos;t know which change moved the profit.
          </li>
          <li>
            <strong>The score is total profit</strong> over the {SIM.days} days. Revenue, units, discounts and waste explain how you got there.
          </li>
          <li>
            <strong>Read the transcripts.</strong> Each conversation shows what both sides said, plus each side&apos;s private reason, which the other side never sees.
          </li>
          <li>When the passcode is on, you need it to start a run. Anyone can view the results.</li>
        </ul>
      </section>

      {/* 8. Under the hood */}
      <section className="chapter panel">
        <h2>Under the hood</h2>
        <p>
          Each run makes about {RUN_ESTIMATE.callsLow} to {RUN_ESTIMATE.callsHigh} AI calls to {MODEL_LABEL} through Vercel AI Gateway, with zero data retention. It takes
          about {RUN_ESTIMATE.minutesLow} to {RUN_ESTIMATE.minutesHigh} minutes and costs about ${RUN_ESTIMATE.dollars}. The run is a durable workflow: each conversation
          is its own step, so a hiccup retries one conversation instead of the whole week. If the app&apos;s AI budget runs out, the run stops and says so.
        </p>
      </section>
    </article>
  );
}
