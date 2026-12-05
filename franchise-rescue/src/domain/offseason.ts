// Season end -> awards and history -> re-signing -> free agency -> next season (DECISIONS build step 2).
// Simplifications are listed in docs/RULES_REGISTER.md (R-FA-*, R-RFA-*, R-AWARD-*).
import { capYear, CBA } from './cba';
import { ageAt, askingPrice, buyoutCost, capSheet, isUfaAtExpiry, marketValue, offerScore, preferredYears, quality, signContract, validOffer } from './contracts';
import { autoLineup, fullName, orgPlayers } from './lineup';
import { note } from './notes';
import { goalieOf, ovr } from './ratings';
import { rngFor } from './rng';
import { buildSchedule } from './schedule';
import { computeStandings, divisionTable, leagueTable } from './standings';
import { seasonTotals, svPct } from './stats';
import { TEAM_BY_ID, TEAMS } from './teams';
import { createPicks } from './trade';
import { developAll, type DevChange } from './develop';
import { closeBooks, newBusinessYear } from './business';
import { aiStaffMoves, delegate, news, reviewGm, setGoals } from './staff';
import { ensureClassAndPotential, openDraft, prospectRights, simDraft } from './draft';
import type { AwardWin, Career, Player, SeasonRecord } from './types';

export const FA = 'FA';
export const RETIRED = 'RET';
const grp = (p: Player) => (p.pos === 'G' ? 'G' : p.pos === 'D' ? 'D' : 'F');
const next = (c: Career) => c.season + 1;

// ---------------- awards + history ----------------
export function computeAwards(c: Career): AwardWin[] {
  const { sk, gk } = seasonTotals(c, 'NHL', 'RS');
  const po = seasonTotals(c, 'NHL', 'PO');
  const rows = computeStandings(c.games);
  const team = (pid: string) => c.players[pid]?.orgId ?? '';
  const out: AwardWin[] = [];
  const best = <T,>(xs: T[], score: (x: T) => number) => xs.reduce<T | undefined>((b, x) => (b === undefined || score(x) > score(b) ? x : b), undefined);
  const skaters = [...sk.entries()];
  const pts = (l: { g: number; a: number }) => l.g + l.a;
  const add = (award: string, pid: string | undefined, note: string) => pid && out.push({ award, pid, teamId: team(pid), note });
  const ross = best(skaters, ([, l]) => pts(l) * 1000 + l.g);
  if (ross) add('Art Ross Trophy', ross[0], `${pts(ross[1])} points`);
  const rich = best(skaters, ([, l]) => l.g * 1000 + pts(l));
  if (rich) add('Rocket Richard Trophy', rich[0], `${rich[1].g} goals`);
  const teamPts = (pid: string) => rows.get(team(pid))?.pts ?? 80;
  const hart = best(skaters, ([pid, l]) => pts(l) + l.g * 0.3 + (teamPts(pid) - 90) * 0.35);
  const goalies = [...gk.entries()].filter(([, l]) => l.gp >= 30);
  const vez = best(goalies, ([, l]) => svPct(l) * 1000 + l.w * 0.4 + l.so);
  if (hart) add('Hart Trophy', hart[0], `${pts(hart[1])} points`);
  if (vez) add('Vezina Trophy', vez[0], `${(svPct(vez[1])).toFixed(3).slice(1)} sv%, ${vez[1].w} wins`);
  const dmen = skaters.filter(([pid]) => c.players[pid]?.pos === 'D');
  const norris = best(dmen, ([, l]) => pts(l) + l.pm * 0.4 + l.blk * 0.03);
  if (norris) add('Norris Trophy', norris[0], `${pts(norris[1])} points, ${norris[1].pm > 0 ? '+' : ''}${norris[1].pm}`);
  // rookie proxy: on an entry-level contract and 25 or younger (unverified R-AWARD-1)
  const rookies = skaters.filter(([pid]) => { const p = c.players[pid]; return p && p.contract?.kind === 'ELC' && ageAt(p, c.season) <= 25; });
  const calder = best(rookies, ([, l]) => pts(l) * 1000 + l.g);
  if (calder) add('Calder Trophy', calder[0], `${pts(calder[1])} points as a rookie`);
  if (c.champion) {
    const champ = [...po.sk.entries()].filter(([pid]) => team(pid) === c.champion);
    const cs = best(champ, ([, l]) => pts(l) * 1000 + l.g);
    const cg = [...po.gk.entries()].filter(([pid]) => team(pid) === c.champion).sort((a, b) => b[1].w - a[1].w)[0];
    if (cg && cs && svPct(cg[1]) >= 0.93 && cg[1].w >= 14 && pts(cs[1]) < 24) add('Conn Smythe Trophy', cg[0], `${svPct(cg[1]).toFixed(3).slice(1)} sv% in the playoffs`);
    else if (cs) add('Conn Smythe Trophy', cs[0], `${pts(cs[1])} playoff points`);
  }
  const top = leagueTable(rows, c.games)[0];
  if (top) out.push({ award: "Presidents' Trophy", teamId: top.teamId, note: `${top.pts} points` });
  return out;
}

function finishText(c: Career, teamId: string): string {
  const rows = computeStandings(c.games);
  const t = TEAM_BY_ID[teamId];
  const div = divisionTable(rows, c.games, t.div);
  const rank = div.findIndex((r) => r.teamId === teamId) + 1;
  const ord = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][rank];
  const mine = c.series.filter((s) => s.high === teamId || s.low === teamId);
  let po = 'missed the playoffs';
  if (mine.length) {
    const last = mine.sort((a, b) => b.round - a.round)[0];
    po = c.champion === teamId ? 'won the Cup' : last.round === 4 ? 'lost in the Final' : `lost in round ${last.round}`;
  }
  return `${ord} ${t.div}, ${po}`;
}

/** Season is complete: archive history and open the offseason. */
export function startOffseason(c: Career) {
  if (c.phase !== 'complete') return;
  const rows = computeStandings(c.games);
  const final = c.series.find((s) => s.round === 4);
  const awards = computeAwards(c);
  const rec: SeasonRecord = {
    season: c.season,
    champion: c.champion,
    finalist: final ? (final.winner === final.high ? final.low : final.high) : null,
    standings: leagueTable(rows, c.games).map((r) => ({ teamId: r.teamId, gp: r.gp, w: r.w, l: r.l, otl: r.otl, pts: r.pts, gf: r.gf, ga: r.ga })),
    awards,
    userTeam: c.userTeamId,
    userFinish: finishText(c, c.userTeamId),
  };
  c.history.push(rec);
  closeBooks(c);
  reviewGm(c);
  aiStaffMoves(c);
  for (const a of awards.slice(0, 3)) if (a.pid) news(c, 'league', `${fullName(c.players[a.pid])} wins the ${a.award}`, a.note, a.teamId);
  c.phase = 'offseason';
  c.offseason = { stage: 'awards', faDay: 0 };
  // old box scores and play-by-play are not kept after the season (DECISIONS S05)
  c.boxes = {};
  c.pbp = {};
  for (const p of Object.values(c.players)) p.injury = p.injury && p.injury.gamesLeft > 25 ? { ...p.injury, gamesLeft: p.injury.gamesLeft - 25 } : null;
  const mine = awards.filter((a) => a.teamId === c.userTeamId && a.pid);
  note(c, 'result', `${c.season}-${String(c.season + 1).slice(2)} awards`, awards.map((a) => `${a.award}: ${a.pid ? fullName(c.players[a.pid]) : TEAM_BY_ID[a.teamId].name} (${a.note})`).join('\n') + (mine.length ? `\n\nYour team won ${mine.length} award${mine.length > 1 ? 's' : ''}!` : ''));
  c.revision++;
}

// ---------------- re-signing ----------------
const expiringNow = (c: Career) => Object.values(c.players).filter((p) => p.contract && p.contract.end === c.season && p.orgId !== FA && p.orgId !== RETIRED);

export function willRetire(c: Career, p: Player): boolean {
  const age = ageAt(p, next(c));
  if (age < 35) return false;
  const r = rngFor(c.seed, 'retire', c.season, p.id);
  return r.chance(Math.min(0.95, (age - 34) * 0.18 + (quality(p) < 70 ? 0.25 : 0)));
}

/** Opens the re-sign window: expiring players list, AI teams decide on their own players. */
export function openResign(c: Career) {
  if (c.offseason?.stage !== 'draft') return;
  if (!c.draft?.done) simDraft(c, true);
  c.offseason.stage = 'resign';
  c.expiring = [];
  const retirees: string[] = [];
  for (const p of expiringNow(c)) {
    if (willRetire(c, p)) {
      retirees.push(p.id);
      continue;
    }
    if (p.orgId === c.userTeamId && !delegate(c).resign) c.expiring.push(p.id);
  }
  for (const id of retirees) retire(c, c.players[id]);
  // AI re-signs: keep useful players who fit next year's cap
  const byTeam = new Map<string, Player[]>();
  for (const p of expiringNow(c)) if (p.orgId !== c.userTeamId || delegate(c).resign) byTeam.set(p.orgId, [...(byTeam.get(p.orgId) ?? []), p]);
  for (const [teamId, list] of byTeam) {
    for (const p of list.sort((a, b) => quality(b) - quality(a))) {
      const ufa = isUfaAtExpiry(p, p.contract!);
      const ask = askingPrice(c, p, teamId, next(c), ufa);
      const r = rngFor(c.seed, 'ai-resign', c.season, p.id);
      const want = quality(p) >= 72 || (ageAt(p, next(c)) <= 24 && quality(p) >= 62) || (p.contract!.kind === 'ELC' && r.chance(0.7));
      const leave = ufa && r.chance(quality(p) >= 80 ? 0.22 : 0.4); // some UFAs test the market anyway
      if (!want || leave) continue;
      const years = Math.min(CBA.maxTermResign, preferredYears(p, next(c)));
      if (validOffer(c, p, teamId, ask, years, next(c))) continue;
      signContract(p, teamId, ask, years, next(c), true);
      c.txns.unshift({ season: c.season, day: c.day, kind: 'resign', teams: [teamId], text: `${TEAM_BY_ID[teamId].abbr} re-sign ${fullName(p)}: ${years} yr × $${(ask / 1e6).toFixed(2)}M.` });
    }
  }
  note(c, 'action', 'Re-signing window open', c.expiring.length ? `${c.expiring.length} of your players have expiring contracts. Make offers on the Offseason screen before free agency opens.` : 'None of your players have expiring contracts.');
  c.revision++;
}

function retire(c: Career, p: Player) {
  const team = p.orgId;
  p.orgId = RETIRED;
  p.contract = null;
  p.level = 'AHL';
  c.txns.unshift({ season: c.season, day: c.day, kind: 'release', teams: team ? [team] : [], text: `${fullName(p)} retires at ${ageAt(p, next(c))}.` });
  if (team === c.userTeamId) note(c, 'info', `${fullName(p)} retires`, 'He has decided to hang up his skates.');
}

export type OfferResult = { ok: boolean; text: string };

/** User offers a new contract to one of their expiring players (re-sign window) or an extension. */
export function offerResign(c: Career, pid: string, aav: number, years: number): OfferResult {
  const p = c.players[pid];
  if (!p || p.orgId !== c.userTeamId || !p.contract) return { ok: false, text: 'Not your player.' };
  const season = next(c);
  const err = validOffer(c, p, c.userTeamId, aav, years, season);
  if (err) return { ok: false, text: err };
  const ufa = isUfaAtExpiry(p, p.contract);
  const score = offerScore(c, p, c.userTeamId, aav, years, season, ufa);
  const need = ufa ? 1 : 0.94;
  if (score < need) {
    const ask = askingPrice(c, p, c.userTeamId, season, ufa);
    return { ok: false, text: `${p.last} says no. His agent is looking for about $${(ask / 1e6).toFixed(2)}M over ${preferredYears(p, season)} years.` };
  }
  signContract(p, c.userTeamId, aav, years, season);
  c.expiring = c.expiring.filter((x) => x !== pid);
  c.txns.unshift({ season: c.season, day: c.day, kind: 'resign', teams: [c.userTeamId], text: `${TEAM_BY_ID[c.userTeamId].abbr} re-sign ${fullName(p)}: ${years} yr × $${(aav / 1e6).toFixed(2)}M.` });
  note(c, 'action', `${fullName(p)} re-signed`, `${years} years at $${(aav / 1e6).toFixed(2)}M a season.`);
  c.revision++;
  return { ok: true, text: `${p.last} signed: ${years} yr × $${(aav / 1e6).toFixed(2)}M.` };
}

export function releaseExpiring(c: Career, pid: string) {
  c.expiring = c.expiring.filter((x) => x !== pid);
  c.revision++;
}

// ---------------- free agency ----------------
export const freeAgents = (c: Career) => Object.values(c.players).filter((p) => p.orgId === FA);

/** Opens free agency: unsigned expiring players hit the market. */
export function openFreeAgency(c: Career) {
  if (c.offseason?.stage !== 'resign') return;
  for (const p of expiringNow(c)) {
    const from = p.orgId;
    p.orgId = FA;
    p.contract = null;
    if (from === c.userTeamId) note(c, 'info', `${fullName(p)} leaves`, 'He is now an unrestricted free agent.');
  }
  for (const t of TEAMS) c.lineups[t.id] = autoLineup(orgPlayers(c, t.id, 'NHL'), c.lineups[t.id]);
  c.expiring = [];
  c.faOffers = [];
  c.offseason.stage = 'fa';
  c.offseason.faDay = 0;
  note(c, 'action', 'Free agency is open', `${freeAgents(c).length} players are available. Make offers, then sim free-agency days (${CBA.faDays} rounds).`);
  c.revision++;
}

/** Cap room next season, minus offers the team already has out. */
export function roomFor(c: Career, teamId: string) {
  const out = c.faOffers.filter((o) => o.teamId === teamId).reduce((s, o) => s + o.aav, 0);
  return capSheet(c, teamId, next(c)).space - out;
}

export function makeOffer(c: Career, pid: string, aav: number, years: number): OfferResult {
  const p = c.players[pid];
  if (!p || p.orgId !== FA) return { ok: false, text: 'Not a free agent.' };
  if (c.offseason?.stage !== 'fa') return { ok: false, text: 'Free agency is not open.' };
  const season = next(c);
  const prev = c.faOffers.find((o) => o.pid === pid && o.teamId === c.userTeamId);
  const err = validOffer(c, p, c.userTeamId, aav, years, season);
  if (err) return { ok: false, text: err };
  if (roomFor(c, c.userTeamId) + (prev?.aav ?? 0) < aav) return { ok: false, text: 'Your other open offers already use that cap space.' };
  c.faOffers = c.faOffers.filter((o) => !(o.pid === pid && o.teamId === c.userTeamId));
  c.faOffers.push({ pid, teamId: c.userTeamId, aav: Math.round(aav), years, day: c.offseason.faDay });
  c.revision++;
  return { ok: true, text: `Offer sent to ${p.last}. He decides when the next free-agency day is simmed.` };
}

export function withdrawOffer(c: Career, pid: string) {
  c.faOffers = c.faOffers.filter((o) => !(o.pid === pid && o.teamId === c.userTeamId));
  c.revision++;
}

function needs(c: Career, teamId: string) {
  const org = orgPlayers(c, teamId).filter((p) => p.level !== 'JR' && p.contract && p.contract.end >= next(c));
  const good = (g: string, q: number) => org.filter((p) => grp(p) === g && quality(p) >= q).length;
  return { F: 12 - good('F', 68), D: 6 - good('D', 68), G: 2 - good('G', 66), count: org.length };
}

/** Team appeal for free agents: winning teams and contenders are attractive. */
function appeal(c: Career, teamId: string) {
  const last = c.history[c.history.length - 1];
  const i = last ? last.standings.findIndex((s) => s.teamId === teamId) : 16;
  return 1.04 - (i / 31) * 0.08;
}

/** One free-agency day: AI teams make offers, players choose. */
export function simFaDay(c: Career): string[] {
  if (c.offseason?.stage !== 'fa') return [];
  const day = c.offseason.faDay;
  const season = next(c);
  const r = rngFor(c.seed, 'fa', c.season, day);
  const pool = freeAgents(c).sort((a, b) => quality(b) - quality(a));
  // AI offers
  for (const t of TEAMS) {
    if (t.id === c.userTeamId && !delegate(c).fa) continue;
    const n = needs(c, t.id);
    let room = roomFor(c, t.id) - 1_000_000 * (n.F + n.D + n.G > 0 ? 1 : 0);
    let made = 0;
    for (const p of pool) {
      if (made >= 3 || room < capYear(season).minSalary) break;
      const g = grp(p);
      const need = n[g as 'F' | 'D' | 'G'] > 0;
      if (!need && quality(p) < 80) continue;
      if (c.faOffers.some((o) => o.pid === p.id && o.teamId === t.id)) continue;
      if (!r.chance(need ? 0.55 : 0.25)) continue;
      const ask = askingPrice(c, p, t.id, season, true);
      const aav = Math.round((ask * r.range(0.88, 1.06)) / 50_000) * 50_000;
      if (aav > room || validOffer(c, p, t.id, aav, 1, season)) continue;
      const years = Math.max(1, Math.min(CBA.maxTermOther, preferredYears(p, season) + r.int(-1, 1)));
      c.faOffers.push({ pid: p.id, teamId: t.id, aav, years, day });
      room -= aav;
      made++;
    }
  }
  // players decide: the threshold drops each day as the market dries up
  const threshold = 1 - day * 0.06;
  const signed: string[] = [];
  for (const p of pool) {
    const offers = c.faOffers.filter((o) => o.pid === p.id);
    if (!offers.length) continue;
    const scored = offers
      .filter((o) => !validOffer(c, p, o.teamId, o.aav, o.years, season))
      .map((o) => ({ o, s: offerScore(c, p, o.teamId, o.aav, o.years, season, true) * appeal(c, o.teamId) * rngFor(c.seed, 'fa-pick', c.season, p.id, o.teamId).range(0.97, 1.03) }))
      .sort((a, b) => b.s - a.s);
    const best = scored[0];
    if (!best || best.s < threshold) continue;
    const { o } = best;
    signContract(p, o.teamId, o.aav, o.years, season, o.teamId !== c.userTeamId);
    p.level = 'AHL';
    c.faOffers = c.faOffers.filter((x) => x.pid !== p.id);
    const text = `${TEAM_BY_ID[o.teamId].abbr} sign ${fullName(p)}: ${o.years} yr × $${(o.aav / 1e6).toFixed(2)}M.`;
    c.txns.unshift({ season: c.season, day: c.day, kind: 'sign', teams: [o.teamId], text });
    signed.push(text);
    if (o.aav >= 7_000_000) news(c, 'trade', `${TEAM_BY_ID[o.teamId].name} land ${fullName(p)}`, `${o.years} years, $${(o.aav / 1e6).toFixed(2)}M a season.`, o.teamId);
    if (o.teamId === c.userTeamId) note(c, 'action', `${fullName(p)} signs with you!`, `${o.years} years at $${(o.aav / 1e6).toFixed(2)}M a season.`);
    else if (offers.some((x) => x.teamId === c.userTeamId)) note(c, 'info', `${fullName(p)} signs elsewhere`, `He chose ${TEAM_BY_ID[o.teamId].name} (${o.years} yr × $${(o.aav / 1e6).toFixed(2)}M).`);
  }
  // offers that weren't good enough stay open one more day for AI teams; the user's stay until withdrawn
  c.faOffers = c.faOffers.filter((o) => o.teamId === c.userTeamId || o.day >= day);
  c.offseason.faDay++;
  if (c.offseason.faDay >= CBA.faDays) {
    c.offseason.stage = 'ready';
    c.faOffers = [];
    fillRosters(c);
    note(c, 'action', 'Free agency wrapped up', 'Teams filled out their depth. Check your roster and cap, then start the new season.');
  }
  c.revision++;
  return signed;
}

/** Every team ends up with a full, dressable organization (cheapest remaining free agents, or fictional depth). */
function fillRosters(c: Career) {
  const season = next(c);
  const min = capYear(season).minSalary;
  for (const t of TEAMS) {
    const org = () => orgPlayers(c, t.id).filter((p) => p.level !== 'JR' && p.contract && p.contract.end >= season);
    const need = { F: 14, D: 8, G: 3 };
    for (const g of ['G', 'D', 'F'] as const) {
      let have = org().filter((p) => grp(p) === g).length;
      const pool = freeAgents(c).filter((p) => grp(p) === g && ageAt(p, season) <= 36).sort((a, b) => quality(b) - quality(a));
      while (have < need[g]) {
        const p = pool.find((x) => validOffer(c, x, t.id, min, 1, season) === null);
        if (!p) break;
        pool.splice(pool.indexOf(p), 1);
        signContract(p, t.id, min, 1, season, true);
        p.level = 'AHL';
        c.txns.unshift({ season: c.season, day: c.day, kind: 'sign', teams: [t.id], text: `${t.abbr} sign ${fullName(p)} (depth, 1 yr × league minimum).` });
        if (t.id === c.userTeamId) note(c, 'action', 'Depth signing', `${fullName(p)} signed for depth at the league minimum so your organization can dress a full lineup.`);
        have++;
      }
    }
  }
}

// ---------------- next season ----------------
/** Best 23 go to the NHL (14 F, 7 D, 2 G); everyone else plays in the AHL. */
export function setOpeningRoster(c: Career, teamId: string) {
  const org = orgPlayers(c, teamId).filter((p) => p.level !== 'JR');
  const take = { F: 14, D: 7, G: 2 };
  const byGroup = (g: string) => org.filter((p) => grp(p) === g).sort((a, b) => (g === 'G' ? goalieOf(b) - goalieOf(a) : ovr(b) - ovr(a)));
  for (const g of ['F', 'D', 'G'] as const) byGroup(g).forEach((p, i) => (p.level = i < take[g] ? 'NHL' : 'AHL'));
  c.lineups[teamId] = autoLineup(orgPlayers(c, teamId, 'NHL'));
}

export function startNextSeason(c: Career) {
  if (c.offseason?.stage !== 'ready') return;
  const season = next(c);
  const changes = developAll(c, season);
  // anyone still unsigned whose deal ran out is a free agent; old free agents retire
  for (const p of Object.values(c.players)) {
    if (p.orgId === FA && ageAt(p, season) >= 37) p.orgId = RETIRED;
    if (p.contract && p.contract.end < season && p.orgId !== FA && p.orgId !== RETIRED) {
      p.orgId = FA;
      p.contract = null;
    }
    if (p.contract && p.level !== 'JR') p.proYears = (p.proYears ?? 0) + 1;
    p.injury = null;
  }
  c.deadCap = c.deadCap.filter((d) => d.end >= season);
  c.picks = c.picks.filter((p) => p.year > season);
  c.season = season;
  createPicks(c, season + 1, season + 3);
  c.startDate = `${season}-10-07`;
  c.day = 0;
  c.games = buildSchedule(c.seed, season);
  c.boxes = {};
  c.pbp = {};
  c.series = [];
  c.champion = null;
  c.phase = 'preseason';
  c.offseason = null;
  c.expiring = [];
  c.faOffers = [];
  prospectRights(c);
  ensureClassAndPotential(c);
  newBusinessYear(c);
  for (const t of TEAMS) if (t.id !== c.userTeamId) trimContracts(c, t.id);
  for (const t of TEAMS) setOpeningRoster(c, t.id);
  devReport(c, changes);
  setGoals(c);
  if (c.owner) note(c, 'action', `${c.owner.first} ${c.owner.last}'s goals for ${season}-${String(season + 1).slice(2)}`, c.owner.goals.map((g) => '• ' + g.text).join('\n'));
  const sheet = capSheet(c, c.userTeamId);
  note(c, 'info', `Welcome to ${season}-${String(season + 1).slice(2)}`, `Opening-night roster set from your best players (change it on the Team screen). Cap space: $${(sheet.space / 1e6).toFixed(2)}M. Pick this season's trade difficulty, then start the season.`);
  c.revision++;
}

/** Advance whatever offseason step is next (used by the Home screen button and tests). */
export function advanceOffseason(c: Career) {
  if (c.phase === 'complete') return startOffseason(c);
  switch (c.offseason?.stage) {
    case 'awards':
      openDraft(c);
      c.offseason!.stage = 'draft';
      if (delegate(c).draft) simDraft(c, true);
      return;
    case 'draft': return openResign(c);
    case 'resign': return openFreeAgency(c);
    case 'fa': return void simFaDay(c);
    case 'ready': return startNextSeason(c);
  }
}

export { marketValue };

/** Buy out a contract: the player becomes a free agent; the team carries dead cap (R-BUYOUT-1). */
export function buyout(c: Career, pid: string): OfferResult {
  const p = c.players[pid];
  if (!p || p.orgId !== c.userTeamId) return { ok: false, text: 'Not your player.' };
  const season = c.phase === 'offseason' ? next(c) : c.season;
  const b = buyoutCost(p, season);
  if (!b) return { ok: false, text: 'Entry-level and expiring contracts cannot be bought out.' };
  c.deadCap.push({ teamId: c.userTeamId, pid, amount: b.perYear, start: season, end: season + b.years - 1, reason: 'buyout' });
  p.orgId = FA;
  p.contract = null;
  p.level = 'AHL';
  c.lineups[c.userTeamId] = autoLineup(orgPlayers(c, c.userTeamId, 'NHL'), c.lineups[c.userTeamId]);
  const text = `${TEAM_BY_ID[c.userTeamId].abbr} buy out ${fullName(p)}: $${(b.perYear / 1e6).toFixed(2)}M dead cap for ${b.years} seasons.`;
  c.txns.unshift({ season: c.season, day: c.day, kind: 'buyout', teams: [c.userTeamId], text });
  note(c, 'action', 'Buyout complete', text);
  c.revision++;
  return { ok: true, text };
}

function devReport(c: Career, changes: DevChange[]) {
  const mine = changes.filter((x) => c.players[x.pid]?.orgId === c.userTeamId).map((x) => ({ ...x, d: x.after - x.before })).sort((a, b) => b.d - a.d);
  if (!mine.length) return;
  const fmt = (x: { pid: string; before: number; after: number; d: number }) => `${fullName(c.players[x.pid])} ${x.before}→${x.after}`;
  const up = mine.filter((x) => x.d >= 2).slice(0, 5);
  const down = mine.filter((x) => x.d <= -2).slice(-5).reverse();
  note(c, 'info', 'Summer development', `${up.length ? 'Improved: ' + up.map(fmt).join(', ') + '.' : 'Nobody made a big jump.'}${down.length ? '\nDeclined: ' + down.map(fmt).join(', ') + '.' : ''}`);
}

/** AI teams over the 50-contract limit release their weakest minor-leaguers (fictional depth first). */
function trimContracts(c: Career, teamId: string) {
  const signed = () => Object.values(c.players).filter((p) => p.orgId === teamId && p.contract);
  let extra = signed().length - CBA.maxContracts;
  if (extra <= 0) return;
  const cands = signed().filter((p) => p.level !== 'NHL').sort((a, b) => (a.real === false ? 0 : 1) - (b.real === false ? 0 : 1) || quality(a) - quality(b));
  for (const p of cands) {
    if (extra-- <= 0) break;
    p.orgId = FA;
    p.contract = null;
    p.level = 'AHL';
    c.txns.unshift({ season: c.season, day: c.day, kind: 'release', teams: [teamId], text: `${TEAM_BY_ID[teamId].abbr} release ${fullName(p)}.` });
  }
}
