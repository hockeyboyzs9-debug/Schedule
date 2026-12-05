// Trades: asset values, AI decisions by difficulty, legality (cap, roster, clauses, deadline), atomic execution,
// and a Trade Finder that builds packages. AI never sees the user's hidden info; it uses the same public ratings.
import { CBA } from './cba';
import { ageAt, capSeason, capSheet, capCharge, marketValue, quality } from './contracts';
import { note } from './notes';
import { news } from './staff';
import { rngFor } from './rng';
import { computeStandings, leagueTable } from './standings';
import { TEAM_BY_ID, TEAMS } from './teams';
import type { Career, Difficulty, Pick, Player } from './types';

export type Side = { teamId: string; players: string[]; picks: string[]; retain: Record<string, number> };
export type TradeProposal = { a: Side; b: Side }; // a = proposer (usually the user)

const AGE_F = (age: number) => (age <= 21 ? 1.35 : age <= 24 ? 1.2 : age <= 28 ? 1 : age <= 31 ? 0.78 : age <= 34 ? 0.52 : 0.32);

export function playerValue(c: Career, p: Player, retainPct = 0): number {
  const q = quality(p);
  let v = Math.pow(Math.max(0, q - 56), 2) * AGE_F(ageAt(p, c.season));
  if (p.est && p.level === 'JR') v *= 1.1; // unknown upside
  const ct = p.contract;
  if (ct) {
    const left = Math.max(1, ct.end - c.season + 1);
    const surplus = (marketValue(p, c.season) - ct.aav * (1 - retainPct)) / 1_000_000; // $M per season
    v += surplus * Math.min(left, 4) * 9;
  }
  return Math.max(1, v);
}

let pickCache: { rev: number; rank: Map<string, number> } | null = null;
function teamRankPct(c: Career, teamId: string): number {
  if (!pickCache || pickCache.rev !== c.revision) {
    const rows = leagueTable(computeStandings(c.games), c.games);
    pickCache = { rev: c.revision, rank: new Map(rows.map((r, i) => [r.teamId, i / 31])) };
  }
  return pickCache.rank.get(teamId) ?? 0.5;
}

export function pickValue(c: Career, pk: Pick): number {
  const yearsOut = Math.max(0, pk.year - (c.season + 1));
  const disc = Math.pow(0.88, yearsOut);
  // earlier in the season (or future years), every team looks average
  const played = c.games.filter((g) => g.result && g.kind === 'RS').length / 1344;
  const pct = yearsOut > 0 ? 0.5 : 0.5 + (teamRankPct(c, pk.orig) - 0.5) * Math.min(1, played * 1.5 + 0.2);
  const roundBase = [0, 0, 70, 32, 18, 10, 6, 3];
  const v = pk.round === 1 ? 110 + 330 * Math.pow(pct, 2.2) : roundBase[pk.round];
  return v * disc;
}

export const pickLabel = (pk: Pick) => `${pk.year} ${['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th'][pk.round]}${pk.orig !== pk.owner ? ` (${TEAM_BY_ID[pk.orig].abbr})` : ''}`;

export function sideValue(c: Career, s: Side): number {
  return (
    s.players.reduce((t, id) => t + playerValue(c, c.players[id], s.retain[id] ?? 0), 0) +
    s.picks.reduce((t, id) => t + pickValue(c, c.picks.find((p) => p.id === id)!), 0)
  );
}

const dateIso = (c: Career) => {
  const d = new Date(c.startDate + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + c.day);
  return d.toISOString().slice(0, 10);
};

const DIFF: Record<Difficulty, number> = { forgiving: 0.88, realistic: 1.04, hard: 1.2 };

export function tradeOpen(c: Career): string | null {
  if (c.phase === 'playoffs') return 'Trades are frozen during the playoffs.';
  if (c.phase === 'complete') return 'Trades reopen when the offseason starts.';
  if (c.phase === 'regular' && dateIso(c) > `${c.season + 1}-${CBA.tradeDeadline.slice(5)}`) return 'The trade deadline has passed.';
  return null;
}

/** NTC: each player blocks a fixed set of ~10 teams (unverified simplification). */
export function ntcBlocks(c: Career, p: Player, teamId: string): boolean {
  if (p.contract?.clause !== 'NTC') return false;
  return rngFor(c.seed, 'ntc', p.id, teamId).chance(10 / 31);
}

export type Check = { ok: boolean; problems: string[] };

export function checkTrade(c: Career, t: TradeProposal): Check {
  const problems: string[] = [];
  const closed = tradeOpen(c);
  if (closed) problems.push(closed);
  if (!t.a.players.length && !t.a.picks.length) problems.push('Add something you are giving.');
  if (!t.b.players.length && !t.b.picks.length) problems.push('Add something you want back.');
  for (const [from, to] of [[t.a, t.b], [t.b, t.a]] as const) {
    for (const id of from.players) {
      const p = c.players[id];
      if (p.orgId !== from.teamId) problems.push(`${p.last} is not on that team.`);
      if (p.contract?.clause === 'NMC') problems.push(`${p.first} ${p.last} has a no-move clause and won't waive it.`);
      if (ntcBlocks(c, p, to.teamId)) problems.push(`${p.first} ${p.last}'s no-trade clause lists ${TEAM_BY_ID[to.teamId].name}.`);
      if (p.injury && p.injury.gamesLeft > 20) problems.push(`${p.last} is on long-term injury.`);
    }
    for (const id of from.picks) if (c.picks.find((p) => p.id === id)?.owner !== from.teamId) problems.push('A pick is not owned by that team.');
    const retained = Object.keys(from.retain).filter((id) => (from.retain[id] ?? 0) > 0);
    const already = c.deadCap.filter((d) => d.teamId === from.teamId && d.reason === 'retained' && d.end >= c.season).length;
    if (retained.length + already > CBA.maxRetained) problems.push(`${TEAM_BY_ID[from.teamId].abbr} can carry at most ${CBA.maxRetained} retained contracts.`);
    for (const id of retained) if (from.retain[id] > CBA.maxRetainPct) problems.push('Retention is capped at 50%.');
  }
  // cap and contract limits after the trade
  for (const [me, them] of [[t.a, t.b], [t.b, t.a]] as const) {
    const season = capSeason(c);
    const sheet = capSheet(c, me.teamId, season);
    const out = me.players.reduce((s, id) => s + capCharge(c.players[id], season) * (1 - (me.retain[id] ?? 0)), 0);
    const hit = (id: string) => { const ct = c.players[id].contract; return ct && ct.end >= season ? ct.aav : 0; };
    const inn = them.players.reduce((s, id) => s + hit(id) * (1 - (them.retain[id] ?? 0)), 0);
    const after = sheet.space + out - inn;
    if (after < 0 && inn > out) problems.push(`${TEAM_BY_ID[me.teamId].abbr} would be ${Math.round(-after / 1000).toLocaleString()}K over the cap.`);
    const n = sheet.contracts - me.players.length + them.players.length;
    if (n > CBA.maxContracts) problems.push(`${TEAM_BY_ID[me.teamId].abbr} would have more than 50 contracts.`);
    // goalie depth
    const gs = Object.values(c.players).filter((p) => p.orgId === me.teamId && p.pos === 'G' && p.level !== 'JR').length;
    const gOut = me.players.filter((id) => c.players[id].pos === 'G').length;
    const gIn = them.players.filter((id) => c.players[id].pos === 'G').length;
    if (gs - gOut + gIn < 2) problems.push(`${TEAM_BY_ID[me.teamId].abbr} would have fewer than two goalies.`);
  }
  return { ok: problems.length === 0, problems };
}

export type Verdict = { accept: boolean; giveValue: number; getValue: number; ratio: number; text: string };

/** The AI team (side b) decides. */
export function aiVerdict(c: Career, t: TradeProposal): Verdict {
  const getValue = sideValue(c, t.a); // what the AI receives
  const giveValue = sideValue(c, t.b);
  const need = giveValue * DIFF[c.difficulty] + 4;
  const ratio = getValue / Math.max(1, need);
  const accept = ratio >= 1;
  const text = accept ? (ratio > 1.4 ? 'They love it.' : 'They would accept.') : ratio > 0.85 ? 'Close — they want a bit more.' : ratio > 0.6 ? 'They want quite a bit more.' : 'Not interested.';
  return { accept, giveValue, getValue, ratio, text };
}

export function tradeAssets(c: Career, teamId: string) {
  const players = Object.values(c.players).filter((p) => p.orgId === teamId && (p.contract || p.level === 'JR'));
  const picks = c.picks.filter((p) => p.owner === teamId);
  return { players, picks };
}

/** Atomic: validates, then moves every asset and books retained cap, or changes nothing. */
export function executeTrade(c: Career, t: TradeProposal): Check {
  const chk = checkTrade(c, t);
  if (!chk.ok) return chk;
  const moved: string[] = [];
  for (const [from, to] of [[t.a, t.b], [t.b, t.a]] as const) {
    for (const id of from.players) {
      const p = c.players[id];
      const pct = from.retain[id] ?? 0;
      if (pct > 0 && p.contract) {
        const kept = Math.round(p.contract.aav * pct);
        c.deadCap.push({ teamId: from.teamId, pid: id, amount: kept, start: c.season, end: p.contract.end, reason: 'retained' });
        p.contract = { ...p.contract, aav: p.contract.aav - kept, retainedPct: pct };
      }
      p.orgId = to.teamId;
      if (p.level !== 'JR') p.level = p.level === 'NHL' || ['C', 'LW', 'RW', 'D', 'G'].includes(p.pos) ? p.level : 'AHL';
      moved.push(`${p.first} ${p.last}`);
    }
    for (const id of from.picks) c.picks.find((p) => p.id === id)!.owner = to.teamId;
  }
  // lines: remove departed players everywhere
  for (const teamId of [t.a.teamId, t.b.teamId]) {
    const l = c.lineups[teamId];
    if (!l) continue;
    const gone = (id: string) => id && c.players[id]?.orgId !== teamId;
    const strip = (xs: string[][]) => xs.map((u) => u.map((id) => (gone(id) ? '' : id)));
    c.lineups[teamId] = { ...l, fwd: strip(l.fwd), def: strip(l.def), goalies: l.goalies.map((id) => (gone(id) ? '' : id)), pp: strip(l.pp), pk: strip(l.pk) };
  }
  const desc = (s: Side) => [...s.players.map((id) => `${c.players[id].first} ${c.players[id].last}${s.retain[id] ? ` (${Math.round(s.retain[id] * 100)}% retained)` : ''}`), ...s.picks.map((id) => pickLabel(c.picks.find((p) => p.id === id)!))].join(', ');
  const text = `${TEAM_BY_ID[t.a.teamId].abbr} trade ${desc(t.a)} to ${TEAM_BY_ID[t.b.teamId].abbr} for ${desc(t.b)}.`;
  c.txns.unshift({ season: c.season, day: c.day, kind: 'trade', teams: [t.a.teamId, t.b.teamId], text });
  if (t.a.teamId === c.userTeamId || t.b.teamId === c.userTeamId) note(c, 'action', 'Trade completed', text);
  news(c, 'trade', `Trade: ${TEAM_BY_ID[t.a.teamId].name} and ${TEAM_BY_ID[t.b.teamId].name} make a deal`, text);
  c.revision++;
  return chk;
}

/** Greedy package from `teamId`'s assets worth at least `target` (smallest overpay). */
export function buildPackage(c: Career, teamId: string, target: number, exclude: Set<string>, forTeam: string): Side {
  const { players, picks } = tradeAssets(c, teamId);
  const pool: Array<{ kind: 'p' | 'k'; id: string; v: number }> = [
    ...players.filter((p) => !exclude.has(p.id) && p.contract?.clause !== 'NMC' && !ntcBlocks(c, p, forTeam) && !(p.injury && p.injury.gamesLeft > 20)).map((p) => ({ kind: 'p' as const, id: p.id, v: playerValue(c, p) })),
    ...picks.filter((p) => !exclude.has(p.id)).map((p) => ({ kind: 'k' as const, id: p.id, v: pickValue(c, p) })),
  ];
  // AI keeps its very best players out of throw-in packages
  const core = new Set(players.sort((a, b) => quality(b) - quality(a)).slice(0, 3).map((p) => p.id));
  const side: Side = { teamId, players: [], picks: [], retain: {} };
  let need = target;
  for (let guard = 0; need > 0 && guard < 6; guard++) {
    const avail = pool.filter((a) => !side.players.includes(a.id) && !side.picks.includes(a.id) && (teamId === c.userTeamId || !core.has(a.id)));
    if (!avail.length) break;
    const finish = avail.filter((a) => a.v >= need).sort((x, y) => x.v - y.v)[0];
    const pick = finish ?? avail.sort((x, y) => y.v - x.v)[0];
    if (pick.kind === 'p') side.players.push(pick.id);
    else side.picks.push(pick.id);
    need -= pick.v;
  }
  return side;
}

/** Trade Finder: what would `aiTeam` want from the user for the asked-for assets? */
export function whatWouldItTake(c: Career, ask: Side): TradeProposal | null {
  const target = sideValue(c, ask) * DIFF[c.difficulty] + 5;
  const offer = buildPackage(c, c.userTeamId, target, new Set(), ask.teamId);
  const t = { a: offer, b: ask };
  if (!aiVerdict(c, t).accept) return null;
  // if the user can't fit the incoming salary, add an overpaid contract going the other way
  for (let i = 0; i < 3 && !checkTrade(c, t).ok; i++) {
    const over = checkTrade(c, t).problems.find((x) => x.startsWith(TEAM_BY_ID[c.userTeamId].abbr) && x.includes('over the cap'));
    if (!over) break;
    const filler = Object.values(c.players)
      .filter((p) => p.orgId === c.userTeamId && p.level === 'NHL' && p.contract && p.contract.clause !== 'NMC' && !t.a.players.includes(p.id) && !ntcBlocks(c, p, ask.teamId) && p.contract.aav > 1_500_000)
      .sort((x, y) => playerValue(c, x) / x.contract!.aav - playerValue(c, y) / y.contract!.aav)[0];
    if (!filler) break;
    t.a.players.push(filler.id);
  }
  return t;
}

/** Trade Finder: best offers from every AI team for the user's assets. */
export function shopAssets(c: Career, give: Side): Array<{ teamId: string; t: TradeProposal; value: number }> {
  const value = sideValue(c, give);
  const out: Array<{ teamId: string; t: TradeProposal; value: number }> = [];
  for (const team of TEAMS) {
    if (team.id === c.userTeamId) continue;
    const g = { ...give, retain: { ...give.retain } };
    const back = buildPackage(c, team.id, (value / DIFF[c.difficulty]) * 0.92, new Set(), c.userTeamId);
    const t = { a: g, b: back };
    if (!back.players.length && !back.picks.length) continue;
    if (!aiVerdict(c, t).accept) continue;
    if (!checkTrade(c, t).ok) continue;
    out.push({ teamId: team.id, t, value: sideValue(c, back) });
  }
  return out.sort((x, y) => y.value - x.value).slice(0, 6);
}

export function createPicks(c: Career, fromYear: number, toYear: number) {
  for (let y = fromYear; y <= toYear; y++)
    for (const t of TEAMS)
      for (let r = 1; r <= 7; r++) {
        const id = `pk-${y}-${r}-${t.abbr}`;
        if (!c.picks.some((p) => p.id === id)) c.picks.push({ id, year: y, round: r, orig: t.id, owner: t.id });
      }
}
