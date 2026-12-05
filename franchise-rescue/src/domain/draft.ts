// Entry draft: fictional draft classes (future draftees are unknown), scouting, lottery, 7 rounds, ELC signings.
// Lottery format is the best-known recent NHL version (R-DRAFT-1, unverified).
import { capYear, CBA } from './cba';
import { assignPotential, curOvr, potEstimate } from './develop';
import { makeAttrs, round1 } from './generate';
import { fullName } from './lineup';
import { NATIONS } from './names';
import { note } from './notes';
import { rngFor } from './rng';
import { TEAM_BY_ID, TEAMS } from './teams';
import type { Career, Player, Pos } from './types';

export const DRAFT = 'DRAFT';
export const CLASS_SIZE = 256;
export const SCOUT_POINTS = 24;
const ROUNDS = 7;

const pad = (n: number) => String(n).padStart(2, '0');

/** Creates the draft class for `year` (players who turn 18 by Sep 15 of that year). */
export function generateClass(c: Career, year: number) {
  const r = rngFor(c.seed, 'class', year);
  const ids: string[] = [];
  const used = new Set(Object.values(c.players).map((p) => p.first + ' ' + p.last));
  for (let i = 0; i < CLASS_SIZE; i++) {
    const roll = r.next();
    const pos: Pos = roll < 0.09 ? 'G' : roll < 0.42 ? 'D' : roll < 0.62 ? 'C' : roll < 0.81 ? 'LW' : 'RW';
    const nat = NATIONS[r.weighted(NATIONS.map((n) => n.weight))];
    let first = r.pick(nat.first), last = r.pick(nat.last);
    for (let t = 0; used.has(first + ' ' + last) && t < 30; t++) { first = r.pick(nat.first); last = r.pick(nat.last); }
    used.add(first + ' ' + last);
    // true potential falls off down the class, with plenty of noise (scouts can't see it directly)
    const q = i / (CLASS_SIZE - 1);
    const pot = Math.min(95, Math.max(55, 87.5 - 28 * Math.pow(q, 0.6) + r.normal(0, 3.6)));
    const now = Math.max(40, pot - Math.max(10, r.normal(pos === 'G' ? 22 : 19, 3.5)));
    const age = r.chance(0.8) ? 18 : 19;
    const id = `d${year}-${String(i).padStart(3, '0')}`;
    const p: Player = {
      id, first, last, pos,
      birth: `${year - age}-${pad(r.int(1, 12))}-${pad(r.int(1, 28))}`,
      nat: nat.code,
      shoots: r.chance(0.6) ? 'L' : 'R',
      number: pos === 'G' ? r.pick([1, 30, 31, 35, 40]) : r.int(2, 98),
      orgId: DRAFT,
      level: 'JR',
      attrs: round1(makeAttrs(r, pos, now)),
      injury: null,
      contract: null,
      real: false,
      est: true,
      pot: Math.round(pot * 10) / 10,
      height: r.int(69, 77),
      weight: r.int(170, 215),
    };
    if (pos === 'G') p.pot = Math.round(Math.max(curOvr(p) + 6, pot) * 10) / 10;
    c.players[id] = p;
    ids.push(id);
  }
  c.draft = { year, prospects: ids, order: [], at: 0, lottery: [], done: false };
  c.scouting = { points: SCOUT_POINTS, focus: {} };
}

export const draftProspects = (c: Career) => (c.draft ? c.draft.prospects.map((id) => c.players[id]).filter((p) => p && p.orgId === DRAFT) : []);

/** Spend one scouting point to sharpen the estimate on a prospect (twice max). */
export function scoutProspect(c: Career, pid: string): string | null {
  const s = c.scouting;
  if (!s) return 'No scouting budget.';
  if (s.points <= 0) return 'No scouting assignments left this season.';
  const lvl = s.focus[pid] ?? 0;
  if (lvl >= 2) return 'Already fully scouted.';
  s.focus[pid] = lvl + 1;
  s.points--;
  c.revision++;
  return null;
}

/** How a team ranks prospects: its own scouts' estimates, plus a little positional need. */
function boardScore(c: Career, p: Player, teamId: string) {
  const e = potEstimate(c, p, teamId);
  const need = p.pos === 'G' ? (Object.values(c.players).filter((x) => x.orgId === teamId && x.pos === 'G').length < 4 ? 1 : -2) : 0;
  return e.mid * 0.78 + e.ovr * 0.22 + need;
}

export function myBoard(c: Career) {
  return draftProspects(c).map((p) => ({ p, e: potEstimate(c, p), score: boardScore(c, p, c.userTeamId) })).sort((a, b) => b.score - a.score);
}

const LOTTERY_ODDS = [18.5, 13.5, 11.5, 9.5, 8.5, 7.5, 6.5, 6, 5, 3.5, 3, 2.5, 2, 1.5, 0.5, 0.5];

/** Sets the draft order from last season (lottery for non-playoff teams) and opens the draft. */
export function openDraft(c: Career) {
  if (!c.draft) generateClass(c, c.season + 1);
  const d = c.draft!;
  const rec = c.history[c.history.length - 1];
  const pts = new Map(rec.standings.map((s) => [s.teamId, s.pts]));
  const lastRound = (t: string) => Math.max(0, ...c.series.filter((s) => s.high === t || s.low === t).map((s) => s.round));
  const champ = c.champion;
  const out = TEAMS.map((t) => t.id).filter((t) => lastRound(t) === 0).sort((a, b) => pts.get(a)! - pts.get(b)!);
  const inn = TEAMS.map((t) => t.id).filter((t) => lastRound(t) > 0)
    .sort((a, b) => (a === champ ? 1 : b === champ ? -1 : 0) || lastRound(a) - lastRound(b) || pts.get(a)! - pts.get(b)!);
  // lottery: two draws, a winner can move up at most 10 spots (unverified R-DRAFT-1)
  const r = rngFor(c.seed, 'lottery', d.year);
  const order = [...out];
  const lottery: Array<{ teamId: string; from: number; to: number }> = [];
  for (let draw = 0; draw < 2; draw++) {
    const pool = out.filter((t) => !lottery.some((l) => l.teamId === t));
    const win = pool[r.weighted(pool.map((t) => LOTTERY_ODDS[out.indexOf(t)]))];
    const from = order.indexOf(win);
    const to = Math.max(draw, from - 10);
    if (to < from) {
      order.splice(from, 1);
      order.splice(to, 0, win);
    }
    lottery.push({ teamId: win, from: out.indexOf(win) + 1, to: to + 1 });
  }
  const round1 = [...order, ...inn];
  d.order = [];
  for (let rd = 1; rd <= ROUNDS; rd++)
    for (const t of rd === 1 ? round1 : [...out, ...inn]) {
      const pk = c.picks.find((p) => p.year === d.year && p.round === rd && p.orig === t);
      if (pk) d.order.push(pk.id);
    }
  d.lottery = lottery;
  d.at = 0;
  const mine = lottery.find((l) => l.teamId === c.userTeamId);
  const first = c.picks.find((p) => p.id === d.order[0])!;
  note(c, 'result', 'Draft lottery', `${TEAM_BY_ID[lottery[0].teamId].name} win the lottery and move from ${lottery[0].from} to ${lottery[0].to}. ${TEAM_BY_ID[lottery[1].teamId].name} move from ${lottery[1].from} to ${lottery[1].to}.${mine ? ' That includes YOU!' : ''} ${TEAM_BY_ID[first.owner].name} pick first.`);
  c.revision++;
}

export const onClock = (c: Career) => {
  const d = c.draft;
  if (!d || d.done || d.at >= d.order.length) return null;
  return c.picks.find((p) => p.id === d.order[d.at]) ?? null;
};

export const pickNumber = (c: Career, pickId: string) => (c.draft ? c.draft.order.indexOf(pickId) + 1 : 0);

function select(c: Career, pid: string) {
  const d = c.draft!;
  const pk = onClock(c)!;
  const p = c.players[pid];
  p.orgId = pk.owner;
  p.level = 'JR';
  const overall = d.at + 1;
  p.draft = { year: d.year, round: pk.round, overall, teamId: pk.owner };
  c.txns.unshift({ season: c.season, day: c.day, kind: 'draft', teams: [pk.owner], text: `#${overall} (R${pk.round}) ${TEAM_BY_ID[pk.owner].abbr}: ${fullName(p)}, ${p.pos}, ${p.nat}.` });
  d.at++;
  if (d.at >= d.order.length) finishDraft(c);
}

/** The user drafts a prospect with the pick on the clock. */
export function draftPlayer(c: Career, pid: string): string | null {
  const pk = onClock(c);
  if (!pk) return 'The draft is not on.';
  if (pk.owner !== c.userTeamId) return 'It is not your pick.';
  if (c.players[pid]?.orgId !== DRAFT) return 'That player is gone.';
  select(c, pid);
  c.revision++;
  return null;
}

function aiPick(c: Career) {
  const pk = onClock(c)!;
  const r = rngFor(c.seed, 'aipick', c.draft!.year, c.draft!.at);
  const board = draftProspects(c).map((p) => ({ p, s: boardScore(c, p, pk.owner) + r.normal(0, 1.2) })).sort((a, b) => b.s - a.s);
  select(c, board[0].p.id);
}

/** AI teams pick until it's the user's turn (or the draft ends). `autoMine` also makes the user's picks. */
export function simDraft(c: Career, autoMine = false) {
  let guard = 0;
  while (onClock(c) && guard++ < 400) {
    const pk = onClock(c)!;
    if (pk.owner === c.userTeamId) {
      if (!autoMine) break;
      select(c, myBoard(c)[0].p.id);
    } else aiPick(c);
  }
  c.revision++;
}

function finishDraft(c: Career) {
  const d = c.draft!;
  d.done = true;
  // undrafted prospects go back to junior/college and leave the game
  for (const id of d.prospects) if (c.players[id]?.orgId === DRAFT) delete c.players[id];
  c.picks = c.picks.filter((p) => p.year !== d.year);
  const mine = Object.values(c.players).filter((p) => p.draft?.year === d.year && p.draft.teamId === c.userTeamId);
  note(c, 'action', 'Draft complete', mine.length ? `You drafted ${mine.map((p) => `${fullName(p)} (#${p.draft!.overall})`).join(', ')}. Their rights are yours; sign them to entry-level deals from their player pages.` : 'You had no picks this year.');
}

/** Entry-level contract for a prospect whose rights the team holds (3 years at 18-21, simplified R-DRAFT-2). */
export function signElc(c: Career, pid: string, teamId = c.userTeamId): string | null {
  const p = c.players[pid];
  if (!p || p.orgId !== teamId || p.level !== 'JR' || p.contract) return 'Not an unsigned prospect of yours.';
  const n = Object.values(c.players).filter((x) => x.orgId === teamId && x.contract).length;
  if (n >= CBA.maxContracts) return 'Your organization already has 50 contracts.';
  const season = c.phase === 'offseason' ? c.season + 1 : c.season;
  const cy = capYear(season);
  const pickAdj = p.draft ? Math.max(0, 1 - (p.draft.overall - 1) / 100) : 0.3;
  const aav = Math.round((cy.minSalary + (cy.elcMax - cy.minSalary) * pickAdj) / 25_000) * 25_000;
  const age = season - +p.birth.slice(0, 4);
  const years = age <= 21 ? 3 : age <= 23 ? 2 : 1;
  p.contract = { aav, start: season, end: season + years - 1, kind: 'ELC', clause: null, est: false };
  p.proYears = 0;
  if (age >= 20) p.level = 'AHL';
  c.txns.unshift({ season: c.season, day: c.day, kind: 'sign', teams: [teamId], text: `${TEAM_BY_ID[teamId].abbr} sign ${fullName(p)} to an entry-level contract (${years} yr × $${(aav / 1e6).toFixed(3)}M).` });
  c.revision++;
  return null;
}

/** At each new season: AI teams sign or drop prospects turning 20+; the user's lapse at 21 if never signed. */
export function prospectRights(c: Career) {
  const season = c.season;
  for (const p of Object.values(c.players)) {
    if (p.level !== 'JR' || p.contract || !TEAM_BY_ID[p.orgId]) continue;
    const age = season - +p.birth.slice(0, 4);
    if (p.orgId === c.userTeamId) {
      if (age >= 22) {
        p.orgId = 'RET';
        note(c, 'info', `Rights to ${fullName(p)} lapsed`, 'He was never signed, so he is no longer your prospect.');
      } else if (age >= 20) note(c, 'action', `Sign ${fullName(p)}?`, 'Your rights to this prospect lapse if he is still unsigned when he turns 22.');
      continue;
    }
    if (age < 20) continue;
    const est = potEstimate(c, p, p.orgId);
    if (est.mid >= 70) signElc(c, p.id, p.orgId);
    else if (age >= 22) p.orgId = 'RET';
  }
}

export function ensureClassAndPotential(c: Career) {
  for (const p of Object.values(c.players)) assignPotential(c, p);
  if (!c.draft || c.draft.year !== c.season + 1) generateClass(c, c.season + 1);
}
