import { describe, expect, it } from 'vitest';
import { demand, expenses, revenue, setPrice, signSponsor, upgradeFacility } from './business';
import { newCareer, simDay } from './career';
import { advanceOffseason, startOffseason } from './offseason';
import { goalProgress } from './staff';
import { TEAMS } from './teams';

const mk = (seed = 's5') => newCareer({ seed, teamId: 't-wpg', gmName: 'T', difficulty: 'forgiving' });

describe('business', () => {
  it('every team has a business with integer money', () => {
    const c = mk();
    for (const t of TEAMS) {
      const b = c.biz![t.id];
      expect(b.capacity).toBeGreaterThan(15000);
      expect(Number.isInteger(b.cash)).toBe(true);
      expect(b.sponsors.length).toBeGreaterThan(0);
    }
  });
  it('higher prices mean fewer fans', () => {
    const c = mk();
    expect(demand(c, 't-wpg', 60)).toBeGreaterThan(demand(c, 't-wpg', 160));
    setPrice(c, 1000);
    expect(c.biz!['t-wpg'].price).toBe(300);
  });
  it('a season produces books, attendance and history; upgrades cost cash', () => {
    const c = mk('bk');
    const b = c.biz!['t-wpg'];
    b.cash = 40_000_000;
    expect(upgradeFacility(c, 'training')).toBeNull();
    expect(b.fac.training).toBe(4);
    expect(b.cash).toBe(40_000_000 - 28_000_000);
    expect(upgradeFacility(c, 'training')).toMatch(/cash/);
    const offer = b.offers[0];
    if (offer && b.sponsors.length < 3) expect(signSponsor(c, offer.id)).toBeNull();
    let guard = 0;
    while (c.phase !== 'complete' && guard++ < 400) simDay(c);
    expect(b.games).toBe(42);
    expect(b.fans / b.games).toBeLessThanOrEqual(b.capacity);
    expect(revenue(b.ledger)).toBeGreaterThan(100_000_000);
    expect(expenses(b.ledger)).toBeGreaterThan(80_000_000);
    startOffseason(c);
    expect(b.history).toHaveLength(1);
    const profits = TEAMS.map((t) => c.biz![t.id].history[0].profit);
    expect(Math.min(...profits)).toBeLessThan(Math.max(...profits));
    for (const g of c.owner!.goals) expect(goalProgress(c, g).met).not.toBeNull();
    while (c.phase === 'offseason') {
      if (c.owner!.fired) c.owner!.fired = false;
      advanceOffseason(c);
    }
    expect(b.ledger.gate).toBe(0);
    expect(b.sponsors.every((s) => s.end >= c.season)).toBe(true);
  }, 120_000);
  it('a full season stays deterministic with business and staff in the loop', () => {
    const run = () => {
      const c = mk('det5');
      for (let i = 0; i < 40; i++) simDay(c);
      return JSON.stringify([c.games.filter((g) => g.result).map((g) => g.result), c.biz!['t-wpg'].ledger, c.biz!['t-wpg'].hype]);
    };
    expect(run()).toBe(run());
  });
});
