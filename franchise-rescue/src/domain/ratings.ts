// Position-weighted overall rating (1-99) from attributes. Durability is not part of overall.
import type { Attrs, Player, Pos } from './types';

const F_W: Record<string, number> = { skating: 15, shooting: 16, passing: 14, handling: 13, offIQ: 15, defIQ: 9, physical: 6, blocking: 2, discipline: 3, endurance: 4, faceoffs: 3 };
const C_W: Record<string, number> = { ...F_W, faceoffs: 9, defIQ: 11 };
const D_W: Record<string, number> = { skating: 14, shooting: 6, passing: 12, handling: 7, offIQ: 9, defIQ: 20, physical: 11, blocking: 12, discipline: 4, endurance: 5 };
const G_W: Record<string, number> = { reflexes: 34, positioning: 30, rebound: 14, puckPlay: 4, consistency: 12, endurance: 6 };

export function weightsFor(pos: Pos): Record<string, number> {
  return pos === 'G' ? G_W : pos === 'D' ? D_W : pos === 'C' ? C_W : F_W;
}

export function overallOf(pos: Pos, attrs: Attrs): number {
  const w = weightsFor(pos);
  let sum = 0, tw = 0;
  for (const k in w) {
    sum += (attrs[k as keyof Attrs] ?? 50) * w[k];
    tw += w[k];
  }
  return Math.max(1, Math.min(99, Math.round(sum / tw)));
}

export const ovr = (p: Player) => overallOf(p.pos, p.attrs);
export const attr = (p: Player, k: keyof Attrs) => p.attrs[k] ?? 50;

export function ageOn(p: Player, isoDate: string): number {
  const [by, bm, bd] = p.birth.split('-').map(Number);
  const [y, m, d] = isoDate.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Offensive / defensive composites used by the engine (1-99 scale). */
export const offOf = (p: Player) =>
  p.pos === 'G' ? 30 : (attr(p, 'shooting') * 0.3 + attr(p, 'offIQ') * 0.25 + attr(p, 'passing') * 0.2 + attr(p, 'handling') * 0.15 + attr(p, 'skating') * 0.1);
export const defOf = (p: Player) =>
  p.pos === 'G' ? 30 : (attr(p, 'defIQ') * 0.4 + attr(p, 'skating') * 0.2 + attr(p, 'physical') * 0.15 + attr(p, 'blocking') * 0.15 + attr(p, 'handling') * 0.1);
export const goalieOf = (p: Player) =>
  attr(p, 'reflexes') * 0.42 + attr(p, 'positioning') * 0.33 + attr(p, 'rebound') * 0.15 + attr(p, 'consistency') * 0.1;
