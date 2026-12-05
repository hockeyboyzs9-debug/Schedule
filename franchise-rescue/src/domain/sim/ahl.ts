// Light AHL background sim (DECISIONS S02): enough for player stats and development, no play-by-play.
import { attr, goalieOf, offOf } from '../ratings';
import type { Rng } from '../rng';
import type { GoalieLine, Player, SkaterLine } from '../types';

const poisson = (r: Rng, mean: number) => {
  const L = Math.exp(-mean);
  let k = 0, p = 1;
  do { k++; p *= r.next(); } while (p > L);
  return k - 1;
};

const zeroSk = (): SkaterLine => ({ gp: 1, g: 0, a: 0, pm: 0, pim: 0, sog: 0, att: 0, hits: 0, blk: 0, gv: 0, tk: 0, fow: 0, fol: 0, ppg: 0, ppa: 0, shg: 0, sha: 0, gwg: 0, toi: 0, toiPP: 0, toiSH: 0 });

/** Simulates one AHL game for an affiliate's dressed players vs a generic opponent. */
export function simAhlGame(r: Rng, roster: Player[]): Array<{ pid: string; sk?: SkaterLine; gk?: GoalieLine }> {
  const healthy = roster.filter((p) => !p.injury);
  const f = healthy.filter((p) => p.pos !== 'D' && p.pos !== 'G').sort((a, b) => offOf(b) - offOf(a)).slice(0, 12);
  const d = healthy.filter((p) => p.pos === 'D').slice(0, 6);
  const g = healthy.filter((p) => p.pos === 'G').sort((a, b) => goalieOf(b) - goalieOf(a))[0];
  if (f.length < 8 || d.length < 4 || !g) return [];
  const skaters = [...f, ...d];
  const strength = skaters.reduce((s, p) => s + offOf(p), 0) / skaters.length;
  const gf = poisson(r, Math.max(1.6, 3.05 + (strength - 60) * 0.05));
  const ga = poisson(r, Math.max(1.6, 3.05 - (goalieOf(g) - 64) * 0.04));
  const lines = new Map<string, SkaterLine>(skaters.map((p) => [p.id, zeroSk()]));
  const pickW = (w: (p: Player) => number, not: string[] = []) => {
    const pool = skaters.filter((p) => !not.includes(p.id));
    return pool[r.weighted(pool.map((p) => Math.max(0.01, w(p))))];
  };
  for (let i = 0; i < gf; i++) {
    const s = pickW((p) => (offOf(p) / 60) ** 4 * (p.pos === 'D' ? 0.35 : 1));
    lines.get(s.id)!.g++;
    if (r.chance(0.88)) {
      const a1 = pickW((p) => (attr(p, 'passing') / 60) ** 3, [s.id]);
      lines.get(a1.id)!.a++;
      if (r.chance(0.7)) lines.get(pickW((p) => attr(p, 'passing'), [s.id, a1.id]).id)!.a++;
    }
  }
  const shots = Math.max(gf, poisson(r, 29));
  for (let i = 0; i < shots - gf; i++) lines.get(pickW((p) => (attr(p, 'shooting') / 60) ** 2 * (p.pos === 'D' ? 0.6 : 1)).id)!.sog++;
  for (const [id, l] of lines) {
    l.sog += l.g;
    l.att = l.sog;
    l.toi = d.some((p) => p.id === id) ? 1260 : 900;
    l.pm = Math.round(r.normal((gf - ga) * 0.25, 0.8));
    if (r.chance(0.18)) l.pim = 2;
  }
  const sa = Math.max(ga, poisson(r, 29));
  const tie = gf === ga;
  const win = tie ? r.chance(0.5) : gf > ga;
  const gk: GoalieLine = { gp: 1, gs: 1, w: win ? 1 : 0, l: !win && !tie ? 1 : 0, otl: !win && tie ? 1 : 0, sa, ga, so: ga === 0 && win ? 1 : 0, toi: 3600 };
  return [...[...lines].map(([pid, sk]) => ({ pid, sk })), { pid: g.id, gk }];
}
