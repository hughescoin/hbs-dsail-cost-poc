import { createHash } from 'node:crypto';
import { DEFAULT_BUYER_BOX, DEFAULT_SELLER_BOX, WALKUP_SLIDER } from './config';
import { getJson, paths, putJson } from './storage';

function normalize(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim();
}

/** Hash of both boxes and the slider value together. */
export function instructionsHash(seller: string, buyer: string, walkupScale: number): string {
  return createHash('sha256')
    .update(JSON.stringify([normalize(seller), normalize(buyer), walkupScale]))
    .digest('hex')
    .slice(0, 16);
}

export const DEFAULT_HASH = instructionsHash(DEFAULT_SELLER_BOX, DEFAULT_BUYER_BOX, WALKUP_SLIDER.default);

/** A new hash gets the next label (v1, v2, …); a hash seen before reuses its label. The defaults are v1. */
export async function versionLabel(hash: string): Promise<string> {
  const stored = await getJson<Record<string, string>>(paths.versions);
  const map = stored ?? { [DEFAULT_HASH]: 'v1' };
  let label = map[hash];
  if (!label) {
    label = `v${Object.keys(map).length + 1}`;
    map[hash] = label;
  }
  if (!stored || stored[hash] !== label) await putJson(paths.versions, map);
  return label;
}
