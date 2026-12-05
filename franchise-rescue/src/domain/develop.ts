// Potential, scouting estimates and yearly development / aging (DECISIONS build step 3, D09).
// True potential is hidden. Every team (the user included) sees only its scouts' estimate (no omniscient AI).
import { overallOf, goalieOf, weightsFor } from './ratings';
import { rngFor } from './rng';
import type { Attrs, Career, Player } from './types';

const ageIn = (p: Player, season: number) => {
  const [by, bm] = p.birth.split('-').map(Number);
  return season - by - (bm > 9 ? 1 : 0);
};

/** Current overall on one scale (goalies use their goalie composite). */
export const curOvr = (p: Player) => (p.pos === 'G' ? Math.round(goalieOf(p)) : overallOf(p.pos, p.attrs));

/** Gives every player a hidden potential (ceiling overall) based on age and current level. */
export function assignPotential(c: Career, p: Player) {
  if (p.pot !== undefined) return;
  const r = rngFor(c.seed, 'pot', p.id);
  const age = ageIn(p, c.season);
  const o = curOvr(p);
  const yearsLeft = Math.max(0, (p.pos === 'G' ? 27 : 25) - age);
  const growth = Math.max(0, r.normal(yearsLeft * 1.7, 1.2 + yearsLeft * 1.3));
  p.pot = Math.round(Math.min(97, Math.max(o, o + growth)) * 10) / 10;
}

export function assignAllPotential(c: Career) {
  for (const p of Object.values(c.players)) assignPotential(c, p);
}

/** Scouts' uncertainty (standard deviation, overall points). Better scouts and focused scouting shrink it. */
export function scoutSd(c: Career, p: Player, teamId: string) {
  const age = ageIn(p, c.season);
  const base = age <= 18 ? 4.5 : age <= 20 ? 3.8 : age <= 22 ? 3 : age <= 25 ? 2 : 0.8;
  const focus = teamId === c.userTeamId ? (c.scouting?.focus[p.id] ?? 0) : 0;
  const skill = scoutSkill(c, teamId);
  return base * (focus >= 2 ? 0.35 : focus === 1 ? 0.6 : 1) * skill;
}

/** Multiplier on uncertainty from the team's scouting staff (1 = average). Step 4 staff plugs in here. */
export function scoutSkill(c: Career, teamId: string) {
  const s = c.staffSkill?.[teamId]?.scouting;
  return s === undefined ? 1 : Math.max(0.6, Math.min(1.4, 1.4 - (s - 40) / 75));
}

export type Estimate = { ovr: number; lo: number; hi: number; mid: number; sure: boolean };

/** A team's estimate of a player's potential (deterministic per season, so re-opening the screen doesn't reroll). */
export function potEstimate(c: Career, p: Player, teamId = c.userTeamId): Estimate {
  const sd = scoutSd(c, p, teamId);
  const focus = teamId === c.userTeamId ? (c.scouting?.focus[p.id] ?? 0) : 0;
  const r = rngFor(c.seed, 'scout', teamId, p.id, c.season, focus);
  const o = curOvr(p);
  const truePot = p.pot ?? o;
  const ovrSeen = p.level === 'JR' || p.orgId === 'DRAFT' ? Math.round(o + r.normal(0, sd * 0.45)) : o;
  const mid = Math.max(ovrSeen, truePot + r.normal(0, sd));
  const half = Math.max(1, sd * 0.8);
  return { ovr: ovrSeen, mid: Math.round(mid), lo: Math.round(Math.max(ovrSeen, mid - half)), hi: Math.round(Math.min(99, mid + half)), sure: sd < 1.2 };
}

export const potLabel = (e: Estimate) => (e.hi - e.lo <= 1 ? `${e.mid}` : `${e.lo}–${e.hi}`);

function shift(p: Player, delta: number, r: ReturnType<typeof rngFor>, age: number) {
  const w = weightsFor(p.pos);
  const a: Attrs = { ...p.attrs };
  const before = curOvr(p);
  // aging hits skating/endurance first; youth adds skill evenly
  for (const k of Object.keys(w) as Array<keyof Attrs>) {
    const phys = k === 'skating' || k === 'endurance' || k === 'reflexes';
    const bias = delta < 0 && age >= 30 ? (phys ? 1.35 : 0.85) : 1;
    a[k] = Math.max(20, Math.min(99, (a[k] ?? 50) + delta * bias * (1 + r.normal(0, 0.35))));
  }
  for (const k of Object.keys(a) as Array<keyof Attrs>) a[k] = Math.round((a[k] as number) * 10) / 10;
  p.attrs = a;
  // correct the drift so the overall moves by about `delta`
  const err = curOvr(p) - (before + delta);
  if (Math.abs(err) >= 1)
    for (const k of Object.keys(w) as Array<keyof Attrs>) p.attrs[k] = Math.max(20, Math.min(99, Math.round(((p.attrs[k] ?? 50) - err) * 10) / 10));
}

export type DevChange = { pid: string; before: number; after: number };

/** One offseason of development and aging for everyone still playing. Returns the changes. */
export function developAll(c: Career, nextSeason: number): DevChange[] {
  const out: DevChange[] = [];
  const gpMap = new Map<string, number>(); // games played this season (AHL counts a bit less)
  for (const e of Object.values(c.stats)) if (e.season === c.season) gpMap.set(e.pid, (gpMap.get(e.pid) ?? 0) + (e.sk?.gp ?? e.gk?.gp ?? 0) * (e.level === 'NHL' ? 1 : 0.6));
  for (const p of Object.values(c.players)) {
    if (p.orgId === 'RET' || p.orgId === 'DRAFT') continue;
    assignPotential(c, p);
    const r = rngFor(c.seed, 'dev', nextSeason, p.id);
    const age = ageIn(p, nextSeason) - (p.pos === 'G' ? 2 : 0); // goalies peak later
    const o = curOvr(p);
    const pot = p.pot!;
    const play = Math.min(1, (gpMap.get(p.id) ?? 0) / 60);
    const sk = c.staffSkill?.[p.orgId];
    const facK = 1 + ((c.biz?.[p.orgId]?.fac.training ?? 3) - 3) * 0.04; // training center
    const coachK = (1 + (((p.pos === 'G' ? sk?.goalie : sk?.development) ?? 50) - 50) / 160) * facK; // staff: about ±25%
    let d: number;
    if (age <= 25) d = Math.max(-1.5, (pot - o) * Math.max(0.05, r.normal(0.3 + play * 0.08, 0.1)) * coachK + r.normal(0, 0.9));
    else if (age <= 29) d = r.normal(0.1, 1);
    else if (age <= 32) d = r.normal(-1, 1.2);
    else if (age <= 35) d = r.normal(-2.3, 1.5);
    else d = r.normal(-3.6, 1.8);
    if (age > 25 && o + d > pot + 1) d = Math.min(d, pot + 1 - o);
    d = Math.round(d * 10) / 10;
    if (Math.abs(d) >= 0.2) shift(p, d, r, age);
    const after = curOvr(p);
    // potential drifts for young players (late bloomers and busts); veterans' ceiling is what they are
    if (age <= 22) p.pot = Math.round(Math.min(97, Math.max(after, pot + r.normal(0, 1.6))) * 10) / 10;
    else p.pot = Math.max(after, age >= 27 ? after : pot);
    (p.hist ??= []).push([c.season, o]);
    out.push({ pid: p.id, before: o, after });
  }
  return out;
}
