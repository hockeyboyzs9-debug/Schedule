// Season-level calibration against approximate recent NHL league averages (per team per game).
// Targets (approximate 2023-25 NHL, R-CAL-1, source to verify): goals 3.0-3.2, SOG 27.5-30.5, SV% .895-.910,
// PP% 19-24, PP opportunities 2.6-3.4, shot attempts 50-62, hits 18-26, blocks 12-17, OT share 20-26%,
// shootouts 5-12% of games.
import { describe, expect, it } from 'vitest';
import { newCareer, simDay } from '../career';
import { seasonTotals } from '../stats';

describe('calibration', () => {
  it('a full regular season lands in NHL ranges', () => {
    const t0 = Date.now();
    const c = newCareer({ seed: 'calib-1', teamId: 't-bos', gmName: 'T', difficulty: 'forgiving' });
    while (c.phase === 'preseason' || c.phase === 'regular') simDay(c);
    const ms = Date.now() - t0;
    const rs = c.games.filter((g) => g.kind === 'RS');
    const n = rs.length * 2;
    let goals = 0, sog = 0, att = 0, ppo = 0, ppg = 0, hits = 0, blk = 0, pim = 0, ot = 0, so = 0, homeW = 0;
    for (const g of rs) {
      const b = c.boxes[g.id];
      for (const t of b.teams) { goals += t.goals; sog += t.sog; att += t.att; ppo += t.ppOpp; ppg += t.ppg; hits += t.hits; blk += t.blk; pim += t.pim; }
      if (g.result!.decided === 'OT') ot++;
      if (g.result!.decided === 'SO') so++;
      if (g.result!.home > g.result!.away) homeW++;
    }
    const { sk, gk } = seasonTotals(c, 'NHL', 'RS');
    const top = [...sk.entries()].sort((a, b) => b[1].g + b[1].a - a[1].g - a[1].a).slice(0, 5);
    const topG = [...sk.values()].sort((a, b) => b.g - a.g)[0];
    let sa = 0, ga = 0;
    for (const g of gk.values()) { sa += g.sa; ga += g.ga; }
    const m = {
      ms,
      goals: goals / n, sog: sog / n, att: att / n, svPct: 1 - ga / sa, ppPct: ppg / ppo, ppOpp: ppo / n,
      hits: hits / n, blk: blk / n, pim: pim / n, otShare: (ot + so) / rs.length, soShare: so / rs.length, homeWin: homeW / rs.length,
      topPts: top.map(([, l]) => `${l.g}+${l.a}=${l.g + l.a}`).join(' '), topGoals: topG.g,
    };
    console.log(JSON.stringify(m, null, 1));
    expect(m.goals).toBeGreaterThan(2.8); expect(m.goals).toBeLessThan(3.35);
    expect(m.sog).toBeGreaterThan(26.5); expect(m.sog).toBeLessThan(31.5);
    expect(m.svPct).toBeGreaterThan(0.89); expect(m.svPct).toBeLessThan(0.913);
    expect(m.ppPct).toBeGreaterThan(0.17); expect(m.ppPct).toBeLessThan(0.26);
    expect(m.ppOpp).toBeGreaterThan(2.4); expect(m.ppOpp).toBeLessThan(3.6);
    expect(m.otShare).toBeGreaterThan(0.15); expect(m.otShare).toBeLessThan(0.3);
  }, 120000);
});
