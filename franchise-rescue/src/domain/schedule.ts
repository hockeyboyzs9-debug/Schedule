// 84-game regular-season schedule (2025 MOU, unverified: see RULES_REGISTER R-SCHED-1).
// Division rivals 4x (2H/2A), same-conference other division 3x, other conference 2x (1H/1A).
import { rngFor } from './rng';
import { TEAMS } from './teams';
import type { Game } from './types';

type Pair = { home: string; away: string };

export function matchups(): Pair[] {
  const out: Pair[] = [];
  const byDiv = new Map<string, string[]>();
  for (const t of TEAMS) byDiv.set(t.div, [...(byDiv.get(t.div) ?? []), t.id]);
  const divs = [...byDiv.keys()];
  const conf = (d: string) => TEAMS.find((t) => t.div === d)!.conf;
  for (let a = 0; a < divs.length; a++) {
    const A = byDiv.get(divs[a])!;
    // division: 4 games, 2 each way
    for (let i = 0; i < A.length; i++)
      for (let j = i + 1; j < A.length; j++)
        for (let k = 0; k < 2; k++) out.push({ home: A[i], away: A[j] }, { home: A[j], away: A[i] });
    for (let b = a + 1; b < divs.length; b++) {
      const B = byDiv.get(divs[b])!;
      const same = conf(divs[a]) === conf(divs[b]);
      for (let i = 0; i < A.length; i++)
        for (let j = 0; j < B.length; j++) {
          out.push({ home: A[i], away: B[j] }, { home: B[j], away: A[i] });
          if (same) out.push((i + j) % 2 === 0 ? { home: A[i], away: B[j] } : { home: B[j], away: A[i] });
        }
    }
  }
  return out;
}

export type ScheduleOptions = { maxB2B?: number };

/** Assigns every matchup to a calendar day (0 = opening night). Deterministic for a seed. */
export function buildSchedule(seed: string, season: number, opts: ScheduleOptions = {}): Game[] {
  const maxB2B = opts.maxB2B ?? 14;
  const r = rngFor(seed, 'schedule', season);
  const pending = r.shuffle(matchups());
  const target = 176; // days the season should span (unverified; ~Oct 7 - Apr 1x)
  const left = new Map<string, number>(TEAMS.map((t) => [t.id, 84]));
  const last = new Map<string, number>(); // last day played
  const prev2 = new Map<string, number>(); // the day before that
  const b2b = new Map<string, number>(TEAMS.map((t) => [t.id, 0]));
  const games: Game[] = [];
  let day = 0;
  while (pending.length) {
    const daysLeft = Math.max(1, target - day);
    const today = new Set<string>();
    const urgency = (t: string) => left.get(t)! / daysLeft;
    // most urgent first; small random jitter so the calendar isn't rigid
    const order = pending
      .map((g, i) => ({ i, u: urgency(g.home) + urgency(g.away) + r.next() * 0.35 }))
      .sort((x, y) => y.u - x.u);
    const take: number[] = [];
    const cap = r.int(4, 13);
    for (const { i } of order) {
      if (take.length >= cap && day < target) break;
      const g = pending[i];
      let ok = true;
      for (const t of [g.home, g.away]) {
        if (today.has(t)) ok = false;
        const l = last.get(t);
        if (l === day - 1) {
          if (prev2.get(t) === day - 2) ok = false; // never three days in a row
          if (b2b.get(t)! >= maxB2B && day < target) ok = false;
          if (urgency(t) < 0.55 && day < target) ok = false;
        }
      }
      if (!ok) continue;
      take.push(i);
      today.add(g.home);
      today.add(g.away);
    }
    take.sort((a, b) => b - a);
    for (const i of take) {
      const g = pending.splice(i, 1)[0];
      for (const t of [g.home, g.away]) {
        if (last.get(t) === day - 1) b2b.set(t, b2b.get(t)! + 1);
        prev2.set(t, last.get(t) ?? -9);
        last.set(t, day);
        left.set(t, left.get(t)! - 1);
      }
      games.push({ id: '', day, home: g.home, away: g.away, kind: 'RS' });
    }
    day++;
  }
  games.sort((a, b) => a.day - b.day || a.home.localeCompare(b.home));
  games.forEach((g, i) => (g.id = `${season}-RS-${String(i + 1).padStart(4, '0')}`));
  return games;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function prettyDate(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
