// Contracts, payroll and cap space; estimated starting contracts; player asking prices and decisions.
import { capYear, CBA, maxTerm } from './cba';
import { ageOn, goalieOf, ovr } from './ratings';
import { rngFor } from './rng';
import { TEAMS } from './teams';
import type { Career, Contract, Player } from './types';

const round50k = (x: number) => Math.round(x / 50_000) * 50_000;

export const seasonStart = (season: number) => `${season}-07-01`;
export const ageAt = (p: Player, season: number) => ageOn(p, `${season}-09-15`);

/** Comparable quality on one scale for all positions. */
export function quality(p: Player): number {
  if (p.pos === 'G') return goalieOf(p);
  return ovr(p) + (p.pos === 'D' ? 2 : 0);
}

/** What a player of this quality and age earns on an open market (cap hit, dollars). */
export function marketValue(p: Player, season: number): number {
  const cy = capYear(season);
  const q = quality(p);
  const t = Math.max(0, (q - 62) / 32);
  let v = cy.minSalary + 12_500_000 * Math.pow(t, 1.7) * (cy.upper / 104_000_000);
  const age = ageAt(p, season);
  if (age >= 35) v *= 0.7;
  else if (age >= 32) v *= 0.85;
  return Math.round(Math.max(cy.minSalary, Math.min(cy.upper * CBA.maxSalaryPct, v)));
}

export function isUfaAtExpiry(p: Player, c: Contract): boolean {
  const ageNextJuly = ageOn(p, `${c.end + 1}-06-30`);
  const yrs = (p.proYears ?? 0) + (c.end - c.start + 1);
  return ageNextJuly >= CBA.ufaAge || yrs >= CBA.ufaYears;
}

/** Preferred term by age (years). */
export function preferredYears(p: Player, season: number): number {
  const a = ageAt(p, season);
  const q = quality(p);
  if (a <= 25) return q >= 80 ? 7 : q >= 72 ? 4 : 2;
  if (a <= 29) return q >= 82 ? 6 : q >= 74 ? 4 : 2;
  if (a <= 32) return q >= 80 ? 4 : 2;
  return 1;
}

/** Estimated starting contracts for the whole league, scaled so every team starts cap-compliant. */
export function assignInitialContracts(c: Career) {
  const season = c.season;
  const cy = capYear(season);
  const r = rngFor(c.seed, 'contracts', season);
  for (const p of Object.values(c.players)) {
    const age = ageAt(p, season);
    p.proYears = Math.max(0, age - (p.level === 'JR' ? 99 : 20));
    if (p.level === 'JR') {
      p.contract = null; // rights held
      continue;
    }
    if (p.real === false) {
      p.contract = { aav: cy.minSalary + r.int(0, 3) * 25_000, start: season, end: season + r.int(0, 1), kind: 'STD', clause: null, est: true };
      continue;
    }
    if (age <= 21 || (age === 22 && quality(p) < 82)) {
      const left = Math.max(0, Math.min(2, 22 - age));
      p.contract = { aav: round50k(cy.elcMax * r.range(0.85, 1)), start: season - (2 - left), end: season + left, kind: 'ELC', clause: null, est: true };
      p.proYears = Math.max(0, 2 - left);
      continue;
    }
    const mv = marketValue(p, season) * r.range(0.78, 1.18) * (age <= 25 ? 0.82 : 1);
    const maxLeft = age <= 25 ? 7 : age <= 29 ? 6 : age <= 32 ? 4 : age <= 35 ? 2 : 1;
    const left = r.int(1, maxLeft);
    const total = Math.min(8, left + r.int(0, 3));
    const aav = Math.max(cy.minSalary, round50k(mv));
    const clause = aav >= 7_000_000 && age >= 27 ? (r.chance(0.6) ? 'NMC' : 'NTC') : aav >= 4_500_000 && age >= 28 && r.chance(0.35) ? 'NTC' : null;
    p.contract = { aav, start: season - (total - left), end: season + left - 1, kind: 'STD', clause, est: true };
  }
  // scale a team's veteran contracts down if it starts over the cap (never up by more than 8%)
  for (const t of TEAMS) {
    const nhl = Object.values(c.players).filter((p) => p.orgId === t.id && p.level === 'NHL' && p.contract);
    const fixed = nhl.filter((p) => p.contract!.kind === 'ELC' || p.contract!.aav <= cy.minSalary).reduce((s, p) => s + p.contract!.aav, 0);
    const flex = nhl.filter((p) => !(p.contract!.kind === 'ELC' || p.contract!.aav <= cy.minSalary));
    const flexSum = flex.reduce((s, p) => s + p.contract!.aav, 0);
    const target = cy.upper - r.int(3, 140) * 100_000 - fixed;
    const floorK = flexSum > 0 ? (cy.lower + 2_000_000 - fixed) / flexSum : 1;
    const k = flexSum > 0 ? Math.max(floorK, Math.min(1.25, target / flexSum)) : 1;
    for (const p of flex) p.contract!.aav = Math.max(cy.minSalary, Math.min(Math.round(cy.upper * CBA.maxSalaryPct), round50k(p.contract!.aav * k)));
    // 50-contract limit: drop fictional depth first, then leave the weakest unsigned prospects as rights-only
    const org = () => Object.values(c.players).filter((p) => p.orgId === t.id && p.contract);
    let extra = org().length - (CBA.maxContracts - 2);
    if (extra > 0) {
      const ahl = org().filter((p) => p.level === 'AHL').sort((a, b) => (a.real === false ? 0 : 1) - (b.real === false ? 0 : 1) || quality(a) - quality(b));
      const count = (pos: 'F' | 'D' | 'G') => org().filter((p) => p.level === 'AHL' && (pos === 'F' ? p.pos !== 'D' && p.pos !== 'G' : p.pos === pos)).length;
      for (const p of ahl) {
        if (extra <= 0) break;
        const grp = p.pos === 'G' ? 'G' : p.pos === 'D' ? 'D' : 'F';
        if (count(grp) <= (grp === 'F' ? 11 : grp === 'D' ? 6 : 2)) continue;
        if (p.real === false) delete c.players[p.id];
        else { p.contract = null; p.level = 'JR'; }
        extra--;
      }
    }
  }
}

/** The season cap decisions apply to: next season once the offseason has started. */
export const capSeason = (c: Career) => (c.phase === 'offseason' || c.phase === 'complete' ? c.season + 1 : c.season);

const covers = (ct: Contract, season: number) => ct.start <= season && ct.end >= season;

/** Cap charge of one player for his team this season (buried relief in the minors). */
export function capCharge(p: Player, season: number): number {
  const ct = p.contract;
  if (!ct || !covers(ct, season)) return 0;
  if (p.level === 'NHL') return ct.aav;
  if (p.level === 'AHL') return Math.max(0, ct.aav - (capYear(season).minSalary + CBA.buriedExtra));
  return 0;
}

export type CapSheet = { cap: number; floor: number; payroll: number; dead: number; ltir: number; space: number; contracts: number };

export function capSheet(c: Career, teamId: string, season = c.season): CapSheet {
  const cy = capYear(season);
  let payroll = 0, ltir = 0, contracts = 0;
  for (const p of Object.values(c.players)) {
    if (p.orgId !== teamId) continue;
    if (p.contract && covers(p.contract, season)) contracts++;
    payroll += capCharge(p, season);
    if (c.phase !== 'offseason' && p.level === 'NHL' && p.injury && p.injury.gamesLeft >= CBA.ltirGames && p.contract) ltir += p.contract.aav;
  }
  const dead = c.deadCap.filter((d) => d.teamId === teamId && d.start <= season && d.end >= season).reduce((s, d) => s + d.amount, 0);
  const total = payroll + dead;
  return { cap: cy.upper, floor: cy.lower, payroll: total, dead, ltir, space: cy.upper - total + ltir, contracts };
}

/** What a player asks for (cap hit) to sign: market value, nudged by status and leverage. */
export function askingPrice(c: Career, p: Player, teamId: string, season: number, ufa: boolean): number {
  const r = rngFor(c.seed, 'ask', season, p.id);
  const base = marketValue(p, season) * (ufa ? 1.08 : 0.92) * r.range(0.95, 1.08);
  // a player re-signing with his own team gives a small hometown discount when it's a winning team
  const own = p.orgId === teamId ? 0.97 : 1;
  return Math.max(capYear(season).minSalary, round50k(base * own));
}

/** Player's answer to an offer. Score >= 1 means yes. */
export function offerScore(c: Career, p: Player, teamId: string, aav: number, years: number, season: number, ufa: boolean): number {
  const ask = askingPrice(c, p, teamId, season, ufa);
  const pref = preferredYears(p, season);
  const termPenalty = 1 - Math.min(0.25, Math.abs(years - pref) * 0.04);
  return (aav / ask) * termPenalty;
}

export function validOffer(c: Career, p: Player, teamId: string, aav: number, years: number, season: number): string | null {
  const cy = capYear(season);
  const resign = p.orgId === teamId;
  if (years < 1 || years > maxTerm(resign)) return `Term must be 1–${maxTerm(resign)} years.`;
  if (aav < cy.minSalary) return `Below the league minimum (${cy.minSalary.toLocaleString()}).`;
  if (aav > Math.round(cy.upper * CBA.maxSalaryPct)) return 'Above the maximum player salary (20% of the cap).';
  const sheet = capSheet(c, teamId, season);
  const already = resign && p.contract && covers(p.contract, season) ? p.contract.aav : 0;
  if (sheet.space + already < aav) return `Not enough cap space (${Math.round(sheet.space / 1000).toLocaleString()}K left).`;
  if (!already && sheet.contracts >= CBA.maxContracts) return 'Your organization already has 50 contracts.';
  return null;
}

export function signContract(p: Player, teamId: string, aav: number, years: number, season: number, est = false) {
  p.orgId = teamId;
  p.contract = { aav: Math.round(aav), start: season, end: season + years - 1, kind: 'STD', clause: aav >= 7_000_000 && years >= 4 ? 'NTC' : null, est };
  if (p.level === 'JR') p.level = 'AHL';
}

/** Buyout: 2/3 of remaining money (1/3 if under 26) spread over twice the remaining years. */
export function buyoutCost(p: Player, season: number): { perYear: number; years: number } | null {
  const ct = p.contract;
  if (!ct || ct.kind === 'ELC' || ct.end < season) return null;
  const left = ct.end - season + 1;
  const share = ageAt(p, season) < 26 ? 1 / 3 : 2 / 3;
  const years = left * 2;
  return { perYear: Math.round((ct.aav * left * share) / years), years };
}
