// Playoff bracket: 16 teams, best-of-seven, 2-2-1-1-1 home ice (R-PO-1, unverified for 2026-27).
import { playoffPicture, computeStandings, type Row } from './standings';
import { TEAMS, type Conference } from './teams';
import type { Career, Series } from './types';

const SERIES_HOME = [true, true, false, false, true, false, true]; // high seed home in games 1,2,5,7

export function seedRound1(c: Career): Series[] {
  const rows = computeStandings(c.games);
  const out: Series[] = [];
  for (const conf of ['East', 'West'] as Conference[]) {
    const pic = playoffPicture(rows, c.games, conf);
    const [d1, d2] = pic.top;
    const winners = [d1[0], d2[0]];
    const d1Better = better(rows, winners[0], winners[1]);
    // best division winner plays WC2
    const brackets = d1Better ? [0, 1] : [1, 0];
    const wcFor = [pic.wild[1], pic.wild[0]];
    brackets.forEach((divIdx, i) => {
      const top = pic.top[divIdx];
      const letter = pic.divs[divIdx][0];
      const cf = conf[0];
      out.push(mk(c, `${cf}-${letter}1`, 1, conf, top[0], wcFor[i], `${letter}1`, `WC${i === 0 ? 2 : 1}`));
      out.push(mk(c, `${cf}-${letter}2`, 1, conf, top[1], top[2], `${letter}2`, `${letter}3`));
    });
  }
  return out;
}

function better(_rows: Map<string, Row>, a: Row, b: Row) {
  if (a.pts !== b.pts) return a.pts > b.pts;
  if (a.rw !== b.rw) return a.rw > b.rw;
  return a.gf - a.ga >= b.gf - b.ga;
}

function mk(c: Career, slot: string, round: number, conf: Series['conf'], high: Row, low: Row, hs: string, ls: string): Series {
  return { id: `${c.season}-${slot}`, round, conf, high: high.teamId, low: low.teamId, highSeed: hs, lowSeed: ls, wins: [0, 0] };
}

/** Next-round series once a round is complete. */
export function nextRound(c: Career, round: number): Series[] {
  const rows = computeStandings(c.games);
  const won = (slot: string) => c.series.find((s) => s.id === `${c.season}-${slot}`)?.winner;
  const pair = (slot: string, a: string, b: string, conf: Series['conf']) => {
    const ta = won(a)!, tb = won(b)!;
    const ra = rows.get(ta)!, rb = rows.get(tb)!;
    const [hi, lo] = better(rows, ra, rb) ? [ra, rb] : [rb, ra];
    const seed = (id: string) => seedLabel(c, id);
    return mk(c, slot, round + 1, conf, hi, lo, seed(hi.teamId), seed(lo.teamId));
  };
  if (round === 1) {
    const out: Series[] = [];
    for (const cf of ['E', 'W']) {
      const conf = cf === 'E' ? 'East' : 'West';
      const letters = [...new Set(TEAMS.filter((t) => t.conf === conf).map((t) => t.div[0]))];
      for (const L of letters) out.push(pair(`${cf}-${L}`, `${cf}-${L}1`, `${cf}-${L}2`, conf));
    }
    return out;
  }
  if (round === 2) {
    return ['E', 'W'].map((cf) => {
      const conf = cf === 'E' ? 'East' : 'West';
      const letters = [...new Set(TEAMS.filter((t) => t.conf === conf).map((t) => t.div[0]))];
      return pair(cf, `${cf}-${letters[0]}`, `${cf}-${letters[1]}`, conf);
    });
  }
  if (round === 3) return [pair('F', 'E', 'W', 'Final')];
  return [];
}

function seedLabel(c: Career, teamId: string) {
  const s = c.series.find((x) => x.round === 1 && (x.high === teamId || x.low === teamId))!;
  return s.high === teamId ? s.highSeed : s.lowSeed;
}

export function homeForGame(s: Series, gameNo: number): [string, string] {
  return SERIES_HOME[gameNo - 1] ? [s.high, s.low] : [s.low, s.high];
}
