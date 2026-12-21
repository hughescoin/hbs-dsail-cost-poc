import type { ItemId, PersonaId, StallId } from '@/lib/config';
import { PALETTE, SPRITES, type SpriteName } from './sprite-data';

/** A pixel sprite drawn as SVG rects on a pixel grid (shape-rendering: crispEdges). */
export function Sprite({ name, scale = 3, label, flip = false }: { name: SpriteName; scale?: number; label?: string; flip?: boolean }) {
  const rows = SPRITES[name];
  const h = rows.length;
  const w = rows[0].length;
  const rects: React.ReactElement[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < w) {
      const ch = row[x];
      let run = 1;
      while (x + run < w && row[x + run] === ch) run++;
      if (ch !== '.') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={PALETTE[ch]} />);
      x += run;
    }
  });
  return (
    <svg
      className="sprite"
      viewBox={`0 0 ${w} ${h}`}
      width={w * scale}
      height={h * scale}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      {rects}
    </svg>
  );
}

export const TRUCK_SPRITE: Record<StallId, SpriteName> = { you: 'truckYou', discounter: 'truckDiscounter', premium: 'truckPremium' };
export const PERSONA_SPRITE: Record<PersonaId, SpriteName> = { regular: 'regular', bargain: 'bargain', browser: 'browser', office: 'office' };
export const ITEM_SPRITE: Record<ItemId, SpriteName> = { taco: 'taco', burrito: 'burrito', drink: 'drink' };
