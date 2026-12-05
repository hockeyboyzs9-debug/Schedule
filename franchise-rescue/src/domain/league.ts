// Builds the starting league: real 2026-27 players from src/data/league-2026.json (DECISIONS D02/D07),
// plus fictional depth players where an AHL affiliate is short (the NHL's data has no AHL rosters).
import data from '../data/league-2026.json';
import { generatePlayers } from './generate';
import { overallOf } from './ratings';
import { rngFor } from './rng';
import { TEAMS } from './teams';
import type { Attrs, Player, Pos } from './types';

type Raw = {
  nhlId: number; first: string; last: string; pos: Pos; birth: string; nat: string; shoots: 'L' | 'R'; number: number;
  h: number; w: number; team: string; source: 'roster' | 'prospect'; est: boolean; attrs: Attrs; ovr: number; age: number;
};
export const LEAGUE_BUILT = (data as { built: string }).built;
const RAW = (data as { players: Raw[] }).players;

const MIN_AHL = { F: 12, D: 6, G: 2 };
const grp = (p: { pos: Pos }) => (p.pos === 'G' ? 'G' : p.pos === 'D' ? 'D' : 'F');

export function buildRealLeague(seed: string, season: number): Record<string, Player> {
  const players: Record<string, Player> = {};
  const fake = Object.values(generatePlayers(seed, season)).filter((p) => p.level === 'AHL');
  const r = rngFor(seed, 'league-fill', season);
  for (const t of TEAMS) {
    const mine = RAW.filter((x) => x.team === t.abbr);
    const used = new Set(mine.map((x) => x.number).filter(Boolean));
    const num = (pos: Pos) => {
      let n = pos === 'G' ? r.pick([1, 30, 31, 33, 35, 39, 40, 41, 50, 60, 70, 72]) : r.int(2, 98);
      while (used.has(n)) n = r.int(2, 98);
      used.add(n);
      return n;
    };
    const list: Player[] = mine.map((x) => ({
      id: `n${x.nhlId}`, first: x.first, last: x.last, pos: x.pos, birth: x.birth, nat: x.nat, shoots: x.shoots,
      number: x.number || num(x.pos), orgId: t.id, level: 'NHL', attrs: { ...x.attrs }, injury: null, contract: null,
      real: true, est: x.est, nhlId: x.nhlId, height: x.h, weight: x.w,
    }));
    const ageOf = (p: Player) => season - Number(p.birth.slice(0, 4));
    const rawOf = new Map(mine.map((x) => [`n${x.nhlId}`, x]));
    // roster players play in the NHL; prospects 20+ in the AHL; younger prospects are rights-held (JR)
    for (const p of list) {
      const src = rawOf.get(p.id)!;
      if (src.source === 'prospect') p.level = ageOf(p) >= 20 ? 'AHL' : 'JR';
    }
    // keep the NHL roster at 23: extra lowest-rated players go to the AHL (keeping 13 F, 7 D, 2 G)
    const nhl = list.filter((p) => p.level === 'NHL').sort((a, b) => overallOf(a.pos, a.attrs) - overallOf(b.pos, b.attrs));
    const counts = { F: 0, D: 0, G: 0 };
    for (const p of nhl) counts[grp(p)]++;
    const keep = { F: 13, D: 7, G: 2 };
    let n = nhl.length;
    for (const p of nhl) {
      if (n <= 23) break;
      const g = grp(p);
      if (counts[g] > keep[g]) { p.level = 'AHL'; counts[g]--; n--; }
    }
    // fill the AHL affiliate with fictional depth players where short
    const ahl = { F: 0, D: 0, G: 0 };
    for (const p of list) if (p.level === 'AHL') ahl[grp(p)]++;
    const pool = fake.filter((p) => p.orgId === t.id);
    for (const g of ['F', 'D', 'G'] as const) {
      for (const p of pool.filter((x) => grp(x) === g)) {
        if (ahl[g] >= MIN_AHL[g] + (g === 'G' ? 0 : 2)) break;
        list.push({ ...p, id: `f-${p.id}`, number: num(p.pos), real: false });
        ahl[g]++;
      }
    }
    for (const p of list) players[p.id] = p;
  }
  return players;
}
