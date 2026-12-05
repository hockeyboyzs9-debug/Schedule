import { describe, expect, it } from 'vitest';
import { callUp, newCareer, sendDown, simDay } from './career';
import { autoLineup, orgPlayers, validateLineup } from './lineup';
import { computeStandings, sortRows } from './standings';
import { rngFor } from './rng';
import type { Game } from './types';

describe('rng', () => {
  it('streams are reproducible and independent', () => {
    const a = rngFor('s', 'x'), b = rngFor('s', 'x'), c = rngFor('s', 'y');
    const xs = [a.next(), a.next()], ys = [b.next(), b.next()];
    expect(xs).toEqual(ys);
    expect(c.next()).not.toBe(xs[0]);
  });
});

describe('lineups', () => {
  it('auto lines are valid for every team', () => {
    const c = newCareer({ seed: 'l1', teamId: 't-bos', gmName: 'T', difficulty: 'realistic' });
    for (const t of Object.keys(c.lineups)) expect(validateLineup(c, t, c.lineups[t]).filter((i) => i.level === 'error')).toEqual([]);
  });
  it('flags injured and duplicate players; send down removes from lines', () => {
    const c = newCareer({ seed: 'l2', teamId: 't-bos', gmName: 'T', difficulty: 'realistic' });
    const l = c.lineups['t-bos'];
    const pid = l.fwd[0][1];
    c.players[pid].injury = { desc: 'Knee', gamesLeft: 3, since: 0 };
    expect(validateLineup(c, 't-bos', l).some((i) => i.text.includes('injured'))).toBe(true);
    c.players[pid].injury = null;
    const dup = { ...l, fwd: [[l.fwd[0][0], l.fwd[0][0], l.fwd[0][2]], ...l.fwd.slice(1)] };
    expect(validateLineup(c, 't-bos', dup).some((i) => i.text.includes('twice'))).toBe(true);
    c.players[pid].proYears = 0; // waiver-exempt for this check (waivers are tested in step2.test.ts)
    sendDown(c, pid);
    expect(c.players[pid].level).toBe('AHL');
    expect(c.lineups['t-bos'].fwd[0][1]).toBe('');
    callUp(c, pid);
    expect(c.players[pid].level).toBe('NHL');
    const rebuilt = autoLineup(orgPlayers(c, 't-bos', 'NHL'));
    expect(validateLineup(c, 't-bos', rebuilt).filter((i) => i.level === 'error')).toEqual([]);
  });
});

describe('standings', () => {
  it('ranks by points, then regulation wins', () => {
    const g = (home: string, away: string, h: number, a: number, decided: 'REG' | 'OT' | 'SO' = 'REG'): Game => ({
      id: Math.random() + '', day: 0, home, away, kind: 'RS', result: { home: h, away: a, decided, periods: [], shots: [0, 0], stars: [] },
    });
    const games = [g('t-bos', 't-buf', 3, 2), g('t-det', 't-fla', 3, 2, 'SO'), g('t-buf', 't-det', 1, 4)];
    const rows = computeStandings(games);
    expect(rows.get('t-bos')!.pts).toBe(2);
    expect(rows.get('t-fla')!.pts).toBe(1);
    expect(rows.get('t-det')!.pts).toBe(4);
    expect(rows.get('t-det')!.rw).toBe(1);
    const sorted = sortRows([rows.get('t-bos')!, rows.get('t-det')!, rows.get('t-fla')!], games).map((r) => r.teamId);
    expect(sorted).toEqual(['t-det', 't-bos', 't-fla']);
  });
});

describe('full season', () => {
  it('plays through the Cup final deterministically', () => {
    const run = () => {
      const c = newCareer({ seed: 'full-1', teamId: 't-col', gmName: 'T', difficulty: 'forgiving' });
      let guard = 0;
      while (c.phase !== 'complete' && guard++ < 400) simDay(c);
      return c;
    };
    const c = run();
    expect(c.phase).toBe('complete');
    expect(c.champion).toBeTruthy();
    const rs = c.games.filter((x) => x.kind === 'RS');
    expect(rs.every((x) => x.result)).toBe(true);
    // 15 series, each ends 4-x
    expect(c.series.length).toBe(15);
    for (const s of c.series) expect(Math.max(...s.wins)).toBe(4);
    const po = c.games.filter((x) => x.kind === 'PO');
    expect(po.length).toBeGreaterThanOrEqual(60);
    expect(po.every((x) => x.result && x.result.decided !== 'SO')).toBe(true);
    // 8 teams per conference made it
    const r1 = c.series.filter((s) => s.round === 1);
    expect(new Set(r1.flatMap((s) => [s.high, s.low])).size).toBe(16);
    const c2 = run();
    expect(c2.champion).toBe(c.champion);
    expect(c2.games.length).toBe(c.games.length);
  }, 120000);
});
