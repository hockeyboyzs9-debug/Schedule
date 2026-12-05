// Step 4: fictional staff, owner goals and job security, firing, media news, delegation (DECISIONS D03).
// Media only reports facts from the sim (results, stats, moves). It never invents claims about real players.
import { capSheet, quality } from './contracts';
import { expenses, revenue } from './business';
import { orgPlayers } from './lineup';
import { NATIONS } from './names';
import { note } from './notes';
import { rngFor } from './rng';
import { computeStandings, leagueTable } from './standings';
import { seasonTotals } from './stats';
import { TEAM_BY_ID, TEAMS } from './teams';
import type { Career, NewsItem, Owner, OwnerGoal, Staff, StaffRole } from './types';

export const ROLES: Array<[StaffRole, string]> = [
  ['HC', 'Head coach'], ['AC', 'Development coach'], ['GC', 'Goalie coach'], ['SC', 'Director of scouting'], ['AHLC', 'AHL coach'],
];
export const roleName = (r: StaffRole) => ROLES.find(([k]) => k === r)![1];
const STYLES = ['Up-tempo', 'Defensive', 'Possession', 'Players’ coach', 'Disciplinarian', 'Analytics-minded', 'Teacher', 'Old-school'];

function person(r: ReturnType<typeof rngFor>) {
  const nat = NATIONS[r.weighted(NATIONS.map((n) => n.weight))];
  return { first: r.pick(nat.first), last: r.pick(nat.last) };
}

export function staffSalary(role: StaffRole, skill: number) {
  const k = Math.max(0, (skill - 30) / 60);
  const base = role === 'HC' ? 900_000 + 4_600_000 * k * k : role === 'AHLC' ? 200_000 + 400_000 * k : 250_000 + 900_000 * k * k;
  return Math.round(base / 25_000) * 25_000;
}

function makeStaff(c: Career, r: ReturnType<typeof rngFor>, id: string, role: StaffRole, teamId: string, mean = 55): Staff {
  const skill = Math.round(Math.max(25, Math.min(94, r.normal(mean, 12))));
  return { id, ...person(r), role, teamId, age: r.int(36, 66), skill, style: r.pick(STYLES), salary: staffSalary(role, skill), end: c.season + r.int(0, 3), hired: c.season - r.int(0, 4) };
}

/** Staff for every team plus a pool of unemployed candidates. Also the user's owner. */
export function initStaff(c: Career) {
  if (c.staff && Object.keys(c.staff).length) return;
  c.staff = {};
  const r = rngFor(c.seed, 'staff');
  let n = 0;
  for (const t of TEAMS) for (const [role] of ROLES) { const s = makeStaff(c, r, `s${n++}`, role, t.id); c.staff[s.id] = s; }
  for (let i = 0; i < 40; i++) { const s = makeStaff(c, r, `s${n++}`, ROLES[i % ROLES.length][0], 'FA', 50); c.staff[s.id] = s; }
  syncStaffSkill(c);
  c.news ??= [];
  c.owner = newOwner(c, c.userTeamId);
  setGoals(c);
}

export function newOwner(c: Career, teamId: string): Owner {
  const r = rngFor(c.seed, 'owner', teamId, c.season);
  return { ...person(r), teamId, patience: Math.round(r.range(0.3, 0.9) * 100) / 100, focus: r.pick(['win', 'win', 'youth', 'money'] as const), goals: [], security: 60, fired: false, offers: [], warned: false };
}

export const teamStaff = (c: Career, teamId: string) => Object.values(c.staff ?? {}).filter((s) => s.teamId === teamId);
export const staffIn = (c: Career, teamId: string, role: StaffRole) => teamStaff(c, teamId).find((s) => s.role === role);

/** Cache staff ratings where the sim reads them (scouting, development, coaching). */
export function syncStaffSkill(c: Career) {
  c.staffSkill = {};
  for (const t of TEAMS) {
    const g = (role: StaffRole) => staffIn(c, t.id, role)?.skill ?? 35; // a vacancy is worse than a weak hire
    c.staffSkill[t.id] = { coaching: g('HC'), development: (g('AC') * 2 + g('AHLC')) / 3, goalie: g('GC'), scouting: g('SC') };
  }
}

/** Head coach effect for the engine, in rating points. */
export const coachEdge = (c: Career, teamId: string) => ((c.staffSkill?.[teamId]?.coaching ?? 55) - 55) / 50;

export function fireStaff(c: Career, id: string): string | null {
  const s = c.staff?.[id];
  if (!s || s.teamId !== c.userTeamId) return 'Not on your staff.';
  const owed = Math.max(0, s.end - c.season + 1) * s.salary;
  s.teamId = 'FA';
  c.staffOwed = (c.staffOwed ?? 0) + owed;
  syncStaffSkill(c);
  news(c, 'team', `${TEAM_BY_ID[c.userTeamId].name} part ways with ${roleName(s.role).toLowerCase()} ${s.first} ${s.last}`, owed ? `The club still owes about $${(owed / 1e6).toFixed(1)}M on his contract.` : undefined, c.userTeamId);
  c.revision++;
  return null;
}

export function hireStaff(c: Career, id: string): string | null {
  const s = c.staff?.[id];
  if (!s || s.teamId !== 'FA') return 'Not available.';
  if (staffIn(c, c.userTeamId, s.role)) return `You already have a ${roleName(s.role).toLowerCase()}. Let them go first.`;
  s.teamId = c.userTeamId;
  s.hired = c.season;
  s.end = c.season + (s.role === 'HC' ? 3 : 2);
  syncStaffSkill(c);
  news(c, 'team', `${TEAM_BY_ID[c.userTeamId].name} hire ${s.first} ${s.last} as ${roleName(s.role).toLowerCase()}`, undefined, c.userTeamId);
  c.revision++;
  return null;
}

// ---------------- owner goals and job security ----------------
function strengthRank(c: Career, teamId: string) {
  const score = (t: string) => {
    const q = orgPlayers(c, t, 'NHL').map(quality).sort((a, b) => b - a).slice(0, 20);
    return q.reduce((s, x) => s + x, 0) / Math.max(1, q.length);
  };
  const all = TEAMS.map((t) => ({ t: t.id, s: score(t.id) })).sort((a, b) => b.s - a.s);
  return all.findIndex((x) => x.t === teamId) + 1;
}

/** Owner's goals for the season, set in the preseason from how good the roster looks. */
export function setGoals(c: Career) {
  const o = c.owner;
  if (!o) return;
  const rank = strengthRank(c, c.userTeamId);
  const goals: OwnerGoal[] = [];
  if (rank <= 6) goals.push({ id: 'g1', kind: 'round', target: 2, text: 'Reach the second round of the playoffs' });
  else if (rank <= 14) goals.push({ id: 'g1', kind: 'playoffs', target: 1, text: 'Make the playoffs' });
  else if (rank <= 22) goals.push({ id: 'g1', kind: 'points', target: 88, text: 'Finish with at least 88 points' });
  else goals.push({ id: 'g1', kind: 'points', target: 76, text: 'Show progress: at least 76 points' });
  if (o.focus === 'youth') goals.push({ id: 'g2', kind: 'youth', target: 3, text: 'Give minutes to youth: 3 players aged 23 or younger play 40+ NHL games' });
  else if (o.focus === 'money') goals.push({ id: 'g2', kind: 'profit', target: 0, text: 'Turn a profit this season' });
  else goals.push({ id: 'g2', kind: 'points', target: rank <= 14 ? 95 : 84, text: `Win games: ${rank <= 14 ? 95 : 84}+ points` });
  o.goals = goals;
  o.warned = false;
}

export function goalProgress(c: Career, g: OwnerGoal): { now: string; met: boolean | null } {
  const rows = computeStandings(c.games);
  const me = rows.get(c.userTeamId)!;
  const over = c.phase === 'complete' || c.phase === 'offseason';
  switch (g.kind) {
    case 'points': {
      const pace = me.gp ? Math.round((me.pts / me.gp) * 84) : 0;
      return { now: over ? `${me.pts} pts` : `${me.pts} pts (pace ${pace})`, met: over ? me.pts >= g.target : null };
    }
    case 'playoffs':
    case 'round': {
      const mine = c.series.filter((s) => s.high === c.userTeamId || s.low === c.userTeamId);
      const reached = mine.length ? Math.max(...mine.map((s) => s.round)) + (mine.some((s) => s.round === 4 && s.winner === c.userTeamId) ? 1 : 0) : 0;
      const need = g.kind === 'playoffs' ? 1 : g.target;
      if (c.phase === 'regular' || c.phase === 'preseason') return { now: 'Regular season', met: null };
      return { now: reached ? `Reached round ${Math.min(4, reached)}` : 'Missed playoffs', met: reached >= need ? true : c.phase === 'playoffs' && mine.some((s) => !s.winner) ? null : false };
    }
    case 'youth': {
      const { sk, gk } = seasonTotals(c, 'NHL', 'RS');
      const n = Object.values(c.players).filter((p) => p.orgId === c.userTeamId && c.season - +p.birth.slice(0, 4) <= 23 && ((sk.get(p.id)?.gp ?? 0) + (gk.get(p.id)?.gp ?? 0)) >= 40).length;
      return { now: `${n} of ${g.target}`, met: over ? n >= g.target : n >= g.target ? true : null };
    }
    case 'profit': {
      const b = c.biz?.[c.userTeamId];
      if (!b) return { now: '—', met: null };
      const last = b.history[b.history.length - 1];
      const p = over && last?.season === c.season ? last.profit : revenue(b.ledger) - expenses(b.ledger);
      return { now: `${p >= 0 ? '+' : '-'}$${(Math.abs(p) / 1e6).toFixed(1)}M`, met: over ? p >= g.target : null };
    }
    case 'payroll': {
      const s = capSheet(c, c.userTeamId, c.season).space;
      return { now: `$${(s / 1e6).toFixed(1)}M space`, met: over ? s >= g.target : null };
    }
  }
}

/** Season over: grade the GM. Returns true if fired. */
export function reviewGm(c: Career): boolean {
  const o = c.owner;
  if (!o || o.fired) return false;
  let delta = 0;
  for (const g of o.goals) {
    const met = goalProgress(c, g).met;
    g.met = !!met;
    delta += met ? 14 : -(10 + 14 * (1 - o.patience));
  }
  if (c.champion === c.userTeamId) delta += 35;
  const yearsIn = (c.gmSeasons ?? 0) + 1;
  c.gmSeasons = yearsIn;
  if (yearsIn === 1) delta = Math.max(delta, -18); // owners give a new GM some time
  o.security = Math.max(0, Math.min(100, o.security + delta));
  const fired = o.security < 20;
  note(c, 'action', fired ? 'You have been fired' : 'Owner review', fired
    ? `${o.first} ${o.last} has decided to make a change. Goals: ${o.goals.map((g) => `${g.text} — ${g.met ? 'met' : 'missed'}`).join('; ')}.`
    : `${o.first} ${o.last}: ${o.goals.map((g) => `${g.text} — ${g.met ? 'met' : 'missed'}`).join('; ')}. Job security is now ${Math.round(o.security)}/100.`);
  if (fired) {
    o.fired = true;
    // a few struggling teams also changed GMs and want to talk
    const rows = leagueTable(computeStandings(c.games), c.games).reverse();
    o.offers = rows.map((r) => r.teamId).filter((t) => t !== c.userTeamId).slice(0, 8).filter((_, i) => rngFor(c.seed, 'offer', c.season, i).chance(0.5)).slice(0, 3);
    if (!o.offers.length) o.offers = [rows[0].teamId === c.userTeamId ? rows[1].teamId : rows[0].teamId];
    news(c, 'job', `${TEAM_BY_ID[c.userTeamId].name} fire GM ${c.gmName}`, `The owner cited missed goals: ${o.goals.filter((g) => !g.met).map((g) => g.text.toLowerCase()).join('; ') || 'results'}.`, c.userTeamId);
  }
  return fired;
}

/** Mid-season check-in: one warning if the team is well off the owner's pace. */
export function ownerCheckIn(c: Career) {
  const o = c.owner;
  if (!o || o.warned || c.phase !== 'regular') return;
  const me = computeStandings(c.games).get(c.userTeamId)!;
  if (me.gp < 42) return;
  const behind = o.goals.filter((g) => g.kind === 'points' && (me.pts / me.gp) * 84 < g.target - 6);
  const rank = leagueTable(computeStandings(c.games), c.games).findIndex((r) => r.teamId === c.userTeamId);
  if (behind.length || (o.goals.some((g) => g.kind === 'playoffs' || g.kind === 'round') && rank > 20)) {
    o.warned = true;
    note(c, 'action', `A word from ${o.first} ${o.last}`, `We're halfway and well short of where I expected. I want to see a push before the deadline. (Job security ${Math.round(o.security)}/100.)`);
    news(c, 'job', `Pressure grows on ${TEAM_BY_ID[c.userTeamId].name} GM ${c.gmName}`, `At ${me.w}-${me.l}-${me.otl}, the club is behind its owner's targets.`, c.userTeamId);
  }
}

/** Take a job offer after being fired: same career, new team and owner. */
export function takeJob(c: Career, teamId: string) {
  if (!c.owner?.fired || !c.owner.offers.includes(teamId)) return;
  c.userTeamId = teamId;
  c.owner = newOwner(c, teamId);
  c.owner.security = 55;
  c.gmSeasons = 0;
  c.scouting = { points: c.scouting?.points ?? 0, focus: {} };
  setGoals(c);
  note(c, 'info', `Welcome to ${TEAM_BY_ID[teamId].city}`, `You are the new GM of the ${TEAM_BY_ID[teamId].name}. Owner: ${c.owner.first} ${c.owner.last}.`);
  news(c, 'job', `${TEAM_BY_ID[teamId].name} name ${c.gmName} general manager`, undefined, teamId);
  c.revision++;
}

/** Owner override (personal sandbox): keep the job anyway. */
export function stayAnyway(c: Career) {
  if (!c.owner) return;
  c.owner.fired = false;
  c.owner.offers = [];
  c.owner.security = 35;
  c.revision++;
}

// ---------------- AI staff churn ----------------
export function aiStaffMoves(c: Career) {
  const rows = computeStandings(c.games);
  const table = leagueTable(rows, c.games);
  for (const t of TEAMS) {
    if (t.id === c.userTeamId) continue;
    const r = rngFor(c.seed, 'aistaff', c.season, t.id);
    const hc = staffIn(c, t.id, 'HC');
    const rank = table.findIndex((x) => x.teamId === t.id);
    if (hc && rank >= 18 && r.chance(rank >= 26 ? 0.55 : 0.25)) {
      hc.teamId = 'FA';
      news(c, 'league', `${t.name} fire head coach ${hc.first} ${hc.last}`, `${rows.get(t.id)!.w}-${rows.get(t.id)!.l}-${rows.get(t.id)!.otl} this season.`, t.id);
    }
    for (const [role] of ROLES) {
      if (staffIn(c, t.id, role)) continue;
      const best = Object.values(c.staff!).filter((s) => s.teamId === 'FA' && s.role === role).sort((a, b) => b.skill - a.skill)[r.int(0, 2)];
      if (!best) continue;
      best.teamId = t.id;
      best.hired = c.season + 1;
      best.end = c.season + 3;
      if (role === 'HC') news(c, 'league', `${t.name} hire ${best.first} ${best.last} as head coach`, undefined, t.id);
    }
  }
  // contracts run out; fresh candidates join the pool
  const r = rngFor(c.seed, 'staffpool', c.season);
  let n = Object.keys(c.staff!).length;
  for (let i = 0; i < 8; i++) { const s = makeStaff(c, r, `s${n++}`, ROLES[i % ROLES.length][0], 'FA', 52); c.staff![s.id] = s; }
  for (const s of Object.values(c.staff!)) {
    s.age++;
    if (s.teamId === 'FA' && s.age > 70) delete c.staff![s.id];
    if (s.teamId === c.userTeamId && s.end <= c.season) {
      s.end = c.season + 2; // the user's staff re-sign automatically (lean paperwork)
      s.salary = staffSalary(s.role, s.skill);
    }
  }
  syncStaffSkill(c);
}

// ---------------- media ----------------
export function news(c: Career, tag: NewsItem['tag'], headline: string, body?: string, teamId?: string) {
  (c.news ??= []).unshift({ id: `n${c.season}-${c.day}-${c.news.length}`, season: c.season, day: c.day, tag, headline, body, teamId });
  if (c.news.length > 150) c.news.length = 150;
}

/** Weekly round-up from sim facts only. */
export function weeklyNews(c: Career) {
  if (c.phase !== 'regular' || c.day % 7 !== 0 || c.day === 0) return;
  const rows = computeStandings(c.games);
  const table = leagueTable(rows, c.games);
  const top = table[0];
  news(c, 'league', `${TEAM_BY_ID[top.teamId].name} lead the league with ${top.pts} points`, `${top.w}-${top.l}-${top.otl} through ${top.gp} games.`, top.teamId);
  const { sk } = seasonTotals(c, 'NHL', 'RS');
  const lead = [...sk.entries()].sort((a, b) => b[1].g + b[1].a - (a[1].g + a[1].a))[0];
  if (lead) {
    const p = c.players[lead[0]];
    news(c, 'league', `${p.first} ${p.last} tops the scoring race`, `${lead[1].g} goals, ${lead[1].a} assists in ${lead[1].gp} games for ${TEAM_BY_ID[p.orgId]?.name ?? ''}.`, p.orgId);
  }
  const hot = [...rows.values()].find((r) => /^W([6-9]|\d\d)/.test(r.streak));
  if (hot) news(c, 'league', `${TEAM_BY_ID[hot.teamId].name} have won ${hot.streak.slice(1)} straight`, undefined, hot.teamId);
  const me = rows.get(c.userTeamId)!;
  if (/^L[4-9]/.test(me.streak)) news(c, 'team', `${TEAM_BY_ID[c.userTeamId].name} skid reaches ${me.streak.slice(1)} games`, `Fans are asking what the GM will do.`, c.userTeamId);
  else if (/^W[4-9]/.test(me.streak)) news(c, 'team', `${TEAM_BY_ID[c.userTeamId].name} rolling: ${me.streak.slice(1)} straight wins`, undefined, c.userTeamId);
}

// ---------------- delegation (assistant GM) ----------------
export const delegate = (c: Career) => c.settings.delegate ?? { lines: false, resign: false, fa: false, draft: false };
