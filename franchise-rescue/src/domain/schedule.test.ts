import { describe, expect, it } from 'vitest';
import { buildSchedule, matchups } from './schedule';
import { TEAMS } from './teams';

describe('schedule', () => {
  it('has 84 games per team, 42 at home', () => {
    const m = matchups();
    expect(m.length).toBe((32 * 84) / 2);
    for (const t of TEAMS) {
      expect(m.filter((g) => g.home === t.id || g.away === t.id).length).toBe(84);
      expect(m.filter((g) => g.home === t.id).length).toBe(42);
    }
  });

  it('assigns days with no doubleheaders and no three-in-a-row', () => {
    const games = buildSchedule('seed-a', 2026);
    expect(games.length).toBe(1344);
    const days = new Map<string, number[]>();
    for (const g of games) for (const t of [g.home, g.away]) days.set(t, [...(days.get(t) ?? []), g.day]);
    let maxB2B = 0;
    for (const [, ds] of days) {
      ds.sort((a, b) => a - b);
      let b2b = 0;
      for (let i = 1; i < ds.length; i++) {
        expect(ds[i]).toBeGreaterThan(ds[i - 1]);
        if (ds[i] === ds[i - 1] + 1) b2b++;
        if (i > 1) expect(ds[i] - ds[i - 2]).toBeGreaterThan(2);
      }
      maxB2B = Math.max(maxB2B, b2b);
    }
    const lastDay = games[games.length - 1].day;
    expect(lastDay).toBeLessThan(200);
    expect(maxB2B).toBeLessThanOrEqual(20);
  });

  it('is deterministic', () => {
    expect(buildSchedule('x', 2026)).toEqual(buildSchedule('x', 2026));
  });
});
