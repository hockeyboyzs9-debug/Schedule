// Season stat accumulation and leaders.
import { statKey, type Career, type GameKind, type GoalieLine, type Level, type SkaterLine, type StatEntry } from './types';

export function addSkater(a: SkaterLine, b: SkaterLine) {
  for (const k in b) (a as Record<string, number>)[k] = ((a as Record<string, number>)[k] ?? 0) + (b as Record<string, number>)[k];
}
export function addGoalie(a: GoalieLine, b: GoalieLine) {
  for (const k in b) (a as Record<string, number>)[k] = ((a as Record<string, number>)[k] ?? 0) + (b as Record<string, number>)[k];
}

export function record(c: Career, pid: string, teamId: string, level: Level, kind: GameKind, line: { sk?: SkaterLine; gk?: GoalieLine }) {
  const key = statKey(pid, c.season, teamId, level, kind);
  const e: StatEntry = (c.stats[key] ??= { pid, season: c.season, teamId, level, kind });
  if (line.sk) {
    if (!e.sk) e.sk = { ...line.sk };
    else addSkater(e.sk, line.sk);
  }
  if (line.gk) {
    if (!e.gk) e.gk = { ...line.gk };
    else addGoalie(e.gk, line.gk);
  }
}

/** One row per player for a level/phase, summed across teams. */
export function seasonTotals(c: Career, level: Level, kind: GameKind, season = c.season) {
  const sk = new Map<string, SkaterLine>();
  const gk = new Map<string, GoalieLine>();
  for (const e of Object.values(c.stats)) {
    if (e.level !== level || e.kind !== kind || e.season !== season) continue;
    if (e.sk) {
      const cur = sk.get(e.pid);
      if (cur) addSkater(cur, e.sk);
      else sk.set(e.pid, { ...e.sk });
    }
    if (e.gk) {
      const cur = gk.get(e.pid);
      if (cur) addGoalie(cur, e.gk);
      else gk.set(e.pid, { ...e.gk });
    }
  }
  return { sk, gk };
}

export const svPct = (g: GoalieLine) => (g.sa ? (g.sa - g.ga) / g.sa : 0);
export const gaa = (g: GoalieLine) => (g.toi ? (g.ga * 3600) / g.toi : 0);
export const fmtToi = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
export const fmtSv = (v: number) => (v >= 1 ? '1.000' : v.toFixed(3).replace(/^0/, ''));
