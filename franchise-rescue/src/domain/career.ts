// Career commands. The UI never edits a Career directly: it calls these, then saves.
import { generatePlayers } from './generate';
import { buildRealLeague } from './league';
import { autoLineup, dressedIds, fullName, NHL_ROSTER_MAX, orgPlayers, playableLineup, validateLineup } from './lineup';
import { homeForGame, nextRound, seedRound1 } from './playoffs';
import { goalieOf, ovr } from './ratings';
import { rngFor } from './rng';
import { addDays, buildSchedule } from './schedule';
import { simAhlGame } from './sim/ahl';
import { simulateGame, type SideInput } from './sim/engine';
import { record } from './stats';
import { TEAM_BY_ID, TEAMS } from './teams';
import { note } from './notes';
import { ageAt, assignInitialContracts, capCharge, capSheet, quality } from './contracts';
import { CBA } from './cba';
import { computeStandings, leagueTable } from './standings';
import { createPicks } from './trade';
import { ensureClassAndPotential } from './draft';
import { bookGame, initBusiness } from './business';
import { coachEdge, delegate, initStaff, news, ownerCheckIn, weeklyNews } from './staff';
import type { Career, Difficulty, Game, Lineup, Player } from './types';

export const SEASON = 2026;
export const OPENING_NIGHT = '2026-10-07'; // unverified (R-SCHED-2)

export type NewCareerInput = { seed?: string; teamId: string; gmName: string; difficulty: Difficulty; dataSet?: Career['dataSet'] };

export function newCareer(input: NewCareerInput): Career {
  const seed = input.seed ?? Math.random().toString(36).slice(2, 10); // the only non-seeded call: picks the seed itself
  const dataSet = input.dataSet ?? 'real-2026';
  const players = dataSet === 'real-2026' ? buildRealLeague(seed, SEASON) : generatePlayers(seed, SEASON);
  const c: Career = {
    schema: 2,
    dataSet,
    id: `c-${seed}`,
    seed,
    gmName: input.gmName.trim() || 'GM',
    userTeamId: input.teamId,
    difficulty: input.difficulty,
    season: SEASON,
    startDate: OPENING_NIGHT,
    day: 0,
    phase: 'preseason',
    players,
    lineups: {},
    games: buildSchedule(seed, SEASON),
    stats: {},
    boxes: {},
    pbp: {},
    series: [],
    champion: null,
    inbox: [],
    revision: 0,
    settings: { stopOnInjury: true, autoFixLineup: true },
    deadCap: [],
    picks: [],
    txns: [],
    history: [],
    offseason: null,
    faOffers: [],
    expiring: [],
  };
  assignInitialContracts(c);
  createPicks(c, SEASON + 1, SEASON + 3);
  ensureClassAndPotential(c);
  initStaff(c);
  initBusiness(c);
  for (const t of TEAMS) c.lineups[t.id] = autoLineup(orgPlayers(c, t.id, 'NHL'));
  const team = TEAM_BY_ID[input.teamId];
  note(c, 'info', `Welcome to ${team.city}`, `You are the new general manager of the ${team.city} ${team.name}. Set your lines, then start the 2026-27 season. Trade difficulty: ${input.difficulty}.`);
  return c;
}

export { note } from './notes';

export const dateOf = (c: Career, day = c.day) => addDays(c.startDate, day);

// ---------------- commands ----------------
export function startSeason(c: Career) {
  if (c.phase !== 'preseason') return;
  c.phase = 'regular';
  c.revision++;
}

export function setDifficulty(c: Career, d: Difficulty) {
  c.difficulty = d;
  c.revision++;
}

export function setLineup(c: Career, teamId: string, l: Lineup) {
  c.lineups[teamId] = l;
  c.revision++;
}

export function autoLines(c: Career, teamId: string) {
  c.lineups[teamId] = autoLineup(orgPlayers(c, teamId, 'NHL'), c.lineups[teamId]);
  c.revision++;
}

/** Call a player up. Blocked only by the cap (cap rules are never relaxed, DECISIONS S07). */
export function callUp(c: Career, pid: string): string | null {
  const p = c.players[pid];
  if (!p || (p.level !== 'AHL' && !(p.level === 'JR' && p.contract))) return null;
  const extra = (p.contract?.aav ?? 0) - capCharge(p, c.season);
  const space = capSheet(c, p.orgId).space;
  if (extra > space) return `Not enough cap space to call up ${fullName(p)} (needs $${(extra / 1e6).toFixed(2)}M more room).`;
  p.level = 'NHL';
  c.revision++;
  return null;
}

/** Players who must clear waivers to be sent down (simplified, R-WAIVE-1). */
export function needsWaivers(c: Career, p: Player) {
  return !!p.contract && p.contract.kind !== 'ELC' && ageAt(p, c.season) > CBA.waiverExemptAge && (p.proYears ?? 0) >= 3;
}

/** Send a player to the AHL. Waiver-eligible players can be claimed by other teams. */
export function sendDown(c: Career, pid: string): string | null {
  const p = c.players[pid];
  if (!p || p.level !== 'NHL') return null;
  const from = p.orgId;
  p.level = 'AHL';
  const l = c.lineups[p.orgId];
  if (l) {
    const strip = (xs: string[][]) => xs.map((u) => u.map((id) => (id === pid ? '' : id)));
    c.lineups[p.orgId] = { ...l, fwd: strip(l.fwd), def: strip(l.def), goalies: l.goalies.map((id) => (id === pid ? '' : id)), pp: strip(l.pp), pk: strip(l.pk) };
  }
  let msg: string | null = null;
  if (from === c.userTeamId && needsWaivers(c, p) && c.phase !== 'offseason') {
    const claim = waiverClaim(c, p);
    if (claim) {
      p.orgId = claim;
      p.level = 'NHL';
      const text = `${TEAM_BY_ID[claim].abbr} claim ${fullName(p)} off waivers from ${TEAM_BY_ID[from].abbr}.`;
      c.txns.unshift({ season: c.season, day: c.day, kind: 'waiver', teams: [from, claim], text });
      note(c, 'action', `${fullName(p)} claimed on waivers`, text);
      msg = text;
    } else {
      c.txns.unshift({ season: c.season, day: c.day, kind: 'senddown', teams: [from], text: `${fullName(p)} clears waivers and joins the AHL.` });
      msg = `${fullName(p)} cleared waivers.`;
    }
  }
  c.revision++;
  return msg;
}

/** Worst team first; claims a player who would be one of its better players at that position and fits its cap. */
function waiverClaim(c: Career, p: Player): string | null {
  const rows = leagueTable(computeStandings(c.games), c.games).reverse();
  const r = rngFor(c.seed, 'waiver', c.season, c.day, p.id);
  const q = quality(p);
  for (const row of rows) {
    if (row.teamId === p.orgId) continue;
    const mates = orgPlayers(c, row.teamId, 'NHL').filter((x) => (p.pos === 'G' ? x.pos === 'G' : p.pos === 'D' ? x.pos === 'D' : x.pos !== 'D' && x.pos !== 'G'));
    const worst = Math.min(...mates.map(quality));
    if (q < worst + 3) continue;
    if (capSheet(c, row.teamId).space < (p.contract?.aav ?? 0)) continue;
    if (r.chance(0.75)) return row.teamId;
  }
  return null;
}

/** Healthy NHL players count against the active roster; injured players are treated as on injured reserve (R-ROSTER-1). */
export const activeCount = (c: Career, teamId: string) => orgPlayers(c, teamId, 'NHL').filter((p) => !p.injury).length;

// ---------------- day simulation ----------------
export type Stop = { reason: 'lineup'; text: string } | { reason: 'injury'; text: string } | { reason: 'phase'; text: string } | null;

export const gamesOn = (c: Career, day: number) => c.games.filter((g) => g.day === day);
export const userGameOn = (c: Career, day: number) => c.games.find((g) => g.day === day && (g.home === c.userTeamId || g.away === c.userTeamId));

export function nextUserGame(c: Career): Game | undefined {
  return c.games.find((g) => !g.result && (g.home === c.userTeamId || g.away === c.userTeamId));
}

/** Problems that should pause the sim before today's games. */
export function preflight(c: Career): Stop {
  const g = userGameOn(c, c.day);
  if (!g || g.result) return null;
  const issues = validateLineup(c, c.userTeamId, c.lineups[c.userTeamId]).filter((i) => i.level === 'error');
  if (issues.length && !c.settings.autoFixLineup) return { reason: 'lineup', text: issues[0].text };
  return null;
}

/** Keeps a team dressable: calls up / sends down to fit the roster; rebuilds lines around injuries. */
function manageRoster(c: Career, teamId: string, isUser: boolean) {
  const nhl = orgPlayers(c, teamId, 'NHL');
  const healthy = nhl.filter((p) => !p.injury);
  const need = { F: 12 + 1, D: 6 + 1, G: 2 };
  const count = (pos: 'F' | 'D' | 'G') => healthy.filter((p) => (pos === 'F' ? p.pos !== 'D' && p.pos !== 'G' : p.pos === pos)).length;
  const moved: string[] = [];
  for (const pos of ['G', 'D', 'F'] as const) {
    const minimum = pos === 'G' ? 2 : pos === 'D' ? 6 : 12;
    const want = isUser ? minimum : need[pos];
    while (count(pos) < want) {
      const pool = orgPlayers(c, teamId, 'AHL').filter((p) => !p.injury && (pos === 'F' ? p.pos !== 'D' && p.pos !== 'G' : p.pos === pos));
      const best = pool.sort((a, b) => (pos === 'G' ? goalieOf(b) - goalieOf(a) : ovr(b) - ovr(a)))[0];
      if (!best) break;
      best.level = 'NHL';
      healthy.push(best);
      moved.push(`${fullName(best)} called up`);
    }
  }
  // over the limit: send down the lowest-rated healthy extra (never below the minimums)
  if (!isUser) {
    while (activeCount(c, teamId) > NHL_ROSTER_MAX) {
      const pool = orgPlayers(c, teamId, 'NHL').filter((p) => !p.injury);
      const extra = pool
        .filter((p) => (p.pos === 'G' ? count('G') > 2 : p.pos === 'D' ? count('D') > 7 : count('F') > 13))
        .sort((a, b) => ovr(a) - ovr(b))[0];
      if (!extra) break;
      extra.level = 'AHL';
      const i = healthy.indexOf(extra);
      if (i >= 0) healthy.splice(i, 1);
    }
  }
  const l = c.lineups[teamId];
  if (!isUser || delegate(c).lines) {
    // AI coaches re-optimize lines before every game (injuries, returns, call-ups)
    c.lineups[teamId] = autoLineup(orgPlayers(c, teamId, 'NHL'), l);
    return;
  }
  const bad = !l || validateLineup(c, teamId, l).some((i) => i.level === 'error');
  if (bad) {
    if (isUser && !c.settings.autoFixLineup) return;
    c.lineups[teamId] = autoLineup(orgPlayers(c, teamId, 'NHL'), l);
    if (isUser) note(c, 'action', 'Lines updated automatically', `Your lines had a problem (injury or roster change), so the best available lineup was dressed.${moved.length ? ' ' + moved.join(', ') + '.' : ''} You can change this in Settings.`);
  } else if (isUser && moved.length) note(c, 'action', 'Roster move', moved.join(', ') + ' to fill the lineup.');
}

function sideFor(c: Career, g: Game, teamId: string, prevDayPlayed: boolean): SideInput {
  const l = playableLineup(c, teamId);
  let [starter, backup] = l.goalies;
  const isUser = teamId === c.userTeamId;
  const r = rngFor(c.seed, 'rest', c.season, g.id, teamId);
  const rest = prevDayPlayed ? (isUser ? l.restStarterB2B : r.chance(0.85)) : !isUser && r.chance(0.16);
  if (rest && backup) [starter, backup] = [backup, starter];
  return { teamId, abbr: TEAM_BY_ID[teamId].abbr, lineup: l, players: c.players, goalie: starter, backup, coach: coachEdge(c, teamId) };
}

function playedOn(c: Career, teamId: string, day: number) {
  return c.games.some((g) => g.day === day && (g.home === teamId || g.away === teamId));
}

export function playGame(c: Career, g: Game) {
  const isUserGame = g.home === c.userTeamId || g.away === c.userTeamId;
  for (const t of [g.home, g.away]) manageRoster(c, t, t === c.userTeamId);
  const home = sideFor(c, g, g.home, playedOn(c, g.home, g.day - 1));
  const away = sideFor(c, g, g.away, playedOn(c, g.away, g.day - 1));
  const out = simulateGame(rngFor(c.seed, 'game', c.season, g.id), home, away, { kind: g.kind, recordPbp: isUserGame });
  g.result = out.result;
  out.box.gameId = g.id;
  c.boxes[g.id] = out.box;
  if (out.pbp) c.pbp[g.id] = out.pbp;
  out.box.players.forEach((list, s) => {
    const teamId = s === 0 ? g.home : g.away;
    for (const bp of list) record(c, bp.pid, teamId, 'NHL', g.kind, bp);
  });
  injuries(c, g, out.box);
  bookGame(c, g);
}

const INJURIES = ['Upper body', 'Lower body', 'Knee', 'Shoulder', 'Ankle', 'Concussion', 'Hand', 'Groin', 'Back', 'Wrist'];

function injuries(c: Career, g: Game, box: Career['boxes'][string]) {
  const r = rngFor(c.seed, 'injury', c.season, g.id);
  for (const list of box.players)
    for (const bp of list) {
      const p = c.players[bp.pid];
      if (!p || p.injury) continue;
      const toi = bp.sk?.toi ?? bp.gk?.toi ?? 0;
      const dur = p.attrs.durability ?? 70;
      const hits = bp.sk ? bp.sk.hits + bp.sk.blk * 0.5 : 0;
      const pInj = (p.pos === 'G' ? 0.0018 : 0.0052) * (toi / 1020) * (1.55 - dur / 100) * (1 + hits * 0.04);
      if (!r.chance(pInj)) continue;
      const roll = r.next();
      const games = roll < 0.6 ? r.int(1, 5) : roll < 0.9 ? r.int(6, 20) : r.int(21, 60);
      const desc = r.pick(INJURIES);
      p.injury = { desc, gamesLeft: games, since: c.day };
      if (p.orgId === c.userTeamId) note(c, 'injury', `${fullName(p)} injured`, `${desc} injury. Expected out about ${games} game${games === 1 ? '' : 's'}.`);
    }
}

/** Injured players recover as their team plays games. */
function heal(c: Career, teamId: string) {
  for (const p of orgPlayers(c, teamId)) {
    if (!p.injury || p.injury.since === c.day) continue;
    p.injury.gamesLeft--;
    const med = c.biz?.[teamId]?.fac.medical ?? 3;
    if (med > 3 && p.injury.gamesLeft > 1 && rngFor(c.seed, 'med', c.season, c.day, p.id).chance((med - 3) * 0.12)) p.injury.gamesLeft--;
    if (p.injury.gamesLeft <= 0) {
      p.injury = null;
      if (teamId === c.userTeamId) note(c, 'info', `${fullName(p)} is healthy`, 'Cleared to play. Add them back to your lines.');
    }
  }
}

function ahlDay(c: Career, teamIds: string[]) {
  for (const t of teamIds) {
    const r = rngFor(c.seed, 'ahl', c.season, c.day, t);
    if (!r.chance(0.86)) continue;
    const roster = orgPlayers(c, t, 'AHL');
    for (const line of simAhlGame(r, roster)) record(c, line.pid, t, 'AHL', 'RS', line);
  }
}

export type DayReport = { day: number; played: Game[]; userGame?: Game };

/** Simulates every game on the current day, then moves to the next day. */
export function simDay(c: Career): DayReport {
  const day = c.day;
  if (c.phase === 'preseason') startSeason(c);
  if (c.phase === 'complete') return { day, played: [] };
  const todays = gamesOn(c, day).filter((g) => !g.result);
  const teams: string[] = [];
  for (const g of todays) {
    playGame(c, g);
    teams.push(g.home, g.away);
  }
  if (c.phase === 'regular') ahlDay(c, teams);
  for (const t of teams) heal(c, t);
  const userGame = todays.find((g) => g.home === c.userTeamId || g.away === c.userTeamId);
  if (c.phase === 'regular') {
    if (c.games.every((g) => g.kind !== 'RS' || g.result)) beginPlayoffs(c);
    else c.day++;
  } else if (c.phase === 'playoffs') advancePlayoffs(c, todays);
  weeklyNews(c);
  ownerCheckIn(c);
  c.revision++;
  return { day, played: todays, userGame };
}

function scheduleSeriesGame(c: Career, sid: string, day: number) {
  const s = c.series.find((x) => x.id === sid)!;
  const n = s.wins[0] + s.wins[1] + 1;
  const [home, away] = homeForGame(s, n);
  c.games.push({ id: `${sid}-G${n}`, day, home, away, kind: 'PO', seriesId: sid });
}

function beginPlayoffs(c: Career) {
  c.phase = 'playoffs';
  c.series = seedRound1(c);
  const start = c.day + 3;
  for (const s of c.series) scheduleSeriesGame(c, s.id, start);
  c.day = start;
  const mine = c.series.find((s) => s.high === c.userTeamId || s.low === c.userTeamId);
  if (mine) {
    const opp = TEAM_BY_ID[mine.high === c.userTeamId ? mine.low : mine.high];
    note(c, 'result', 'Playoffs!', `You made the playoffs. First round vs ${opp.city} ${opp.name}.`);
  } else note(c, 'result', 'Season over', 'You missed the playoffs this year. You can keep simming to watch the playoffs.');
}

function advancePlayoffs(c: Career, todays: Game[]) {
  for (const g of todays) {
    const s = c.series.find((x) => x.id === g.seriesId);
    if (!s || !g.result) continue;
    const homeWon = g.result.home > g.result.away;
    const winner = homeWon ? g.home : g.away;
    s.wins[winner === s.high ? 0 : 1]++;
    if (s.wins[0] === 4 || s.wins[1] === 4) {
      s.winner = s.wins[0] === 4 ? s.high : s.low;
      if (s.high === c.userTeamId || s.low === c.userTeamId) {
        const won = s.winner === c.userTeamId;
        note(c, 'result', won ? 'Series win!' : 'Eliminated', `${won ? 'You beat' : 'You lost to'} ${TEAM_BY_ID[won ? (s.high === c.userTeamId ? s.low : s.high) : s.winner].name} ${Math.max(...s.wins)}-${Math.min(...s.wins)}.`);
      }
    }
  }
  const round = Math.max(...c.series.map((s) => s.round));
  const active = c.series.filter((s) => s.round === round);
  const open = active.filter((s) => !s.winner);
  if (open.length) {
    c.day += 2;
    for (const s of open) scheduleSeriesGame(c, s.id, c.day);
    return;
  }
  if (round === 4) {
    c.champion = active[0].winner!;
    c.phase = 'complete';
    const t = TEAM_BY_ID[c.champion];
    news(c, 'league', `${t.city} ${t.name} win the ${c.season + 1} Stanley Cup`, `They beat the ${TEAM_BY_ID[active[0].winner === active[0].high ? active[0].low : active[0].high].name} ${Math.max(...active[0].wins)}-${Math.min(...active[0].wins)} in the Final.`, c.champion);
    note(c, 'result', `${t.city} ${t.name} win the Cup!`, c.champion === c.userTeamId ? `Champions! Your team won the ${c.season + 1} Stanley Cup.` : `The ${t.name} are the ${c.season + 1} champions.`);
    return;
  }
  const next = nextRound(c, round);
  c.series.push(...next);
  c.day += 3;
  for (const s of next) scheduleSeriesGame(c, s.id, c.day);
}

// ---------------- advance helpers (UI runs these in chunks) ----------------
export type AdvanceTarget = 'day' | 'nextGame' | 'week' | 'month' | 'regular' | 'round' | 'season';

/** Whether to stop before simulating the current day for this target. */
export function reached(c: Career, target: AdvanceTarget, start: { day: number; phase: string; round: number; userPlayed: number }): boolean {
  if (c.phase === 'complete') return true;
  const daysGone = c.day - start.day;
  switch (target) {
    case 'day': return daysGone >= 1;
    case 'nextGame': return userPlayedCount(c) > start.userPlayed;
    case 'week': return daysGone >= 7;
    case 'month': return daysGone >= 30;
    case 'regular': return c.phase !== 'regular' && start.phase !== 'playoffs';
    case 'round': return currentRound(c) > start.round || c.phase !== 'playoffs';
    case 'season': return false;
  }
}

export const currentRound = (c: Career) => (c.series.length ? Math.max(...c.series.map((s) => s.round)) : 0);
export const userPlayedCount = (c: Career) => c.games.filter((g) => g.result && (g.home === c.userTeamId || g.away === c.userTeamId)).length;

export function teamPlayers(c: Career, teamId: string): Player[] {
  return orgPlayers(c, teamId).sort((a, b) => ovr(b) - ovr(a));
}

export function isDressed(c: Career, teamId: string, pid: string) {
  return dressedIds(c.lineups[teamId]).includes(pid);
}
