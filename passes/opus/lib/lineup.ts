import {
  BUDGET_JITTER,
  DRAWN_PERSONAS,
  OFFICE_QTY,
  PERSONAS,
  round2,
  SIM,
  type ItemId,
  type PersonaId,
} from './config';
import type { Customer } from './types';

// mulberry32: small, fast, deterministic. Same seed, same lineup.
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function daySeed(seed: number, day: number): number {
  return (Math.imul(seed >>> 0, 2654435761) + day * 97531) >>> 0;
}

function pickPersona(r: number): PersonaId {
  let acc = 0;
  for (const p of DRAWN_PERSONAS) {
    acc += PERSONAS[p].share;
    if (r < acc) return p;
  }
  return DRAWN_PERSONAS[DRAWN_PERSONAS.length - 1];
}

/**
 * The day's line: 1 regular plus 9 drawn customers, shuffled by seed.
 * `regularMemory` is the harness's one line about yesterday for the regular.
 */
export function buildLineup(seed: number, day: number, regularMemory: string, count: number = SIM.customersPerDay): Customer[] {
  const next = rng(daySeed(seed, day));
  const people: Omit<Customer, 'index'>[] = [
    {
      persona: 'regular',
      name: PERSONAS.regular.name,
      budget: PERSONAS.regular.baseBudget,
      wantItem: 'taco',
      wantQty: 1,
      memory: regularMemory,
    },
  ];
  for (let i = 0; i < count - 1; i++) {
    const persona = pickPersona(next());
    const jitter = 1 + (next() * 2 - 1) * BUDGET_JITTER;
    const budget = round2(PERSONAS[persona].baseBudget * jitter);
    let wantItem: ItemId = 'taco';
    let wantQty = 1;
    const r = next();
    if (persona === 'bargain') wantItem = r < 0.5 ? 'taco' : 'burrito';
    if (persona === 'browser') wantItem = r < 0.5 ? 'taco' : 'drink';
    if (persona === 'office') {
      wantItem = 'burrito';
      wantQty = OFFICE_QTY.min + Math.floor(r * (OFFICE_QTY.max - OFFICE_QTY.min + 1));
    }
    people.push({ persona, name: PERSONAS[persona].name, budget, wantItem, wantQty });
  }
  // Fisher-Yates shuffle for line order.
  for (let i = people.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [people[i], people[j]] = [people[j], people[i]];
  }
  // Number repeated personas so transcripts read clearly ("Browser 2").
  const seen: Partial<Record<PersonaId, number>> = {};
  return people.map((p, index) => {
    const n = (seen[p.persona] = (seen[p.persona] ?? 0) + 1);
    const name = p.persona === 'regular' ? p.name : `${p.name} ${n}`;
    return { ...p, name, index };
  });
}
