// Standings from game results. 2 points for a win, 1 for an overtime/shootout loss.
// Tiebreakers (NHL order, unverified R-STAND-1): points, points %, RW, ROW, W, head-to-head points, goal diff, GF.
import { TEAMS, type Conference, type Division } from './teams';
import type { Game } from './types';

export type Row = {
  teamId: string; gp: number; w: number; l: number; otl: number; pts: number; rw: number; row: number; gf: number; ga: number;
  home: [number, number, number]; away: [number, number, number]; l10: [number, number, number]; streak: string;
};

export function computeStandings(games: Game[]): Map<string, Row> {
  const rows = new Map<string, Row>(
    TEAMS.map((t) => [t.id, { teamId: t.id, gp: 0, w: 0, l: 0, otl: 0, pts: 0, rw: 0, row: 0, gf: 0, ga: 0, home: [0, 0, 0], away: [0, 0, 0], l10: [0, 0, 0], streak: '—' }]),
  );
  const recent = new Map<string, string[]>();
  for (const g of games) {
    if (g.kind !== 'RS' || !g.result) continue;
    const r = g.result;
    for (const side of [0, 1] as const) {
      const id = side === 0 ? g.home : g.away;
      const row = rows.get(id)!;
      const gf = side === 0 ? r.home : r.away;
      const ga = side === 0 ? r.away : r.home;
      const won = gf > ga;
      row.gp++;
      row.gf += gf;
      row.ga += ga;
      const split = side === 0 ? row.home : row.away;
      let tag: string;
      if (won) {
        row.w++; row.pts += 2; split[0]++;
        if (r.decided === 'REG') row.rw++;
        if (r.decided !== 'SO') row.row++;
        tag = 'W';
      } else if (r.decided === 'REG') {
        row.l++; split[1]++; tag = 'L';
      } else {
        row.otl++; row.pts++; split[2]++; tag = 'O';
      }
      const list = recent.get(id) ?? [];
      list.push(tag);
      recent.set(id, list);
    }
  }
  for (const [id, list] of recent) {
    const row = rows.get(id)!;
    const last = list.slice(-10);
    row.l10 = [last.filter((x) => x === 'W').length, last.filter((x) => x === 'L').length, last.filter((x) => x === 'O').length];
    const end = list[list.length - 1];
    let n = 0;
    for (let i = list.length - 1; i >= 0 && list[i] === end; i--) n++;
    row.streak = `${end === 'O' ? 'OT' : end}${n}`;
  }
  return rows;
}

function h2hPoints(games: Game[], a: string, b: string): [number, number] {
  let pa = 0, pb = 0;
  for (const g of games) {
    if (g.kind !== 'RS' || !g.result) continue;
    if (!((g.home === a && g.away === b) || (g.home === b && g.away === a))) continue;
    const aHome = g.home === a;
    const ag = aHome ? g.result.home : g.result.away;
    const bg = aHome ? g.result.away : g.result.home;
    if (ag > bg) { pa += 2; if (g.result.decided !== 'REG') pb += 1; }
    else { pb += 2; if (g.result.decided !== 'REG') pa += 1; }
  }
  return [pa, pb];
}

export function sortRows(rows: Row[], games: Game[]): Row[] {
  const pct = (r: Row) => (r.gp ? r.pts / (2 * r.gp) : 0);
  return [...rows].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (pct(b) !== pct(a)) return pct(b) - pct(a);
    if (b.rw !== a.rw) return b.rw - a.rw;
    if (b.row !== a.row) return b.row - a.row;
    if (b.w !== a.w) return b.w - a.w;
    const [ha, hb] = h2hPoints(games, a.teamId, b.teamId);
    if (hb !== ha) return hb - ha;
    if (b.gf - b.ga !== a.gf - a.ga) return b.gf - b.ga - (a.gf - a.ga);
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.teamId.localeCompare(b.teamId);
  });
}

export function divisionTable(rows: Map<string, Row>, games: Game[], div: Division) {
  return sortRows(TEAMS.filter((t) => t.div === div).map((t) => rows.get(t.id)!), games);
}
export function conferenceTable(rows: Map<string, Row>, games: Game[], conf: Conference) {
  return sortRows(TEAMS.filter((t) => t.conf === conf).map((t) => rows.get(t.id)!), games);
}
export function leagueTable(rows: Map<string, Row>, games: Game[]) {
  return sortRows([...rows.values()], games);
}

/** Playoff picture for a conference: 3 per division + 2 wild cards. */
export function playoffPicture(rows: Map<string, Row>, games: Game[], conf: Conference) {
  const divs = [...new Set(TEAMS.filter((t) => t.conf === conf).map((t) => t.div))] as Division[];
  const top = divs.map((d) => divisionTable(rows, games, d).slice(0, 3));
  const inTop = new Set(top.flat().map((r) => r.teamId));
  const rest = conferenceTable(rows, games, conf).filter((r) => !inTop.has(r.teamId));
  return { divs, top, wild: rest.slice(0, 2), out: rest.slice(2) };
}
