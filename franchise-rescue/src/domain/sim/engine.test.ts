import { describe, expect, it } from 'vitest';
import { newCareer, playGame } from '../career';
import { simulateGame } from './engine';
import { playableLineup } from '../lineup';
import { rngFor } from '../rng';
import type { Career, Game } from '../types';

const career = () => newCareer({ seed: 'eng-1', teamId: 't-tor', gmName: 'T', difficulty: 'forgiving' });

function side(c: Career, teamId: string) {
  const l = playableLineup(c, teamId);
  return { teamId, abbr: teamId, lineup: l, players: c.players, goalie: l.goalies[0], backup: l.goalies[1] };
}

describe('engine', () => {
  it('is deterministic for the same stream', () => {
    const c = career();
    const a = simulateGame(rngFor('s', 'g1'), side(c, 't-tor'), side(c, 't-mtl'), { kind: 'RS', recordPbp: true });
    const b = simulateGame(rngFor('s', 'g1'), side(c, 't-tor'), side(c, 't-mtl'), { kind: 'RS', recordPbp: true });
    expect(a).toEqual(b);
  });

  it('box scores reconcile with the result over many games', () => {
    const c = career();
    for (let i = 0; i < 300; i++) {
      const kind = i % 5 === 0 ? 'PO' : 'RS';
      const out = simulateGame(rngFor('s', 'rec', i), side(c, 't-tor'), side(c, 't-mtl'), { kind, recordPbp: i < 5 });
      const { result: r, box } = out;
      // final score = regulation/OT goals (+1 for a shootout winner)
      const soBonus = r.so ? 1 : 0;
      expect(r.home + r.away).toBe(box.teams[0].goals + box.teams[1].goals + soBonus);
      expect(r.home).not.toBe(r.away);
      expect(r.periods.reduce((s, p) => s + p[0], 0)).toBe(box.teams[0].goals);
      if (kind === 'PO') expect(r.decided).not.toBe('SO');
      for (const s of [0, 1] as const) {
        const players = box.players[s];
        const g = players.reduce((n, p) => n + (p.sk?.g ?? 0), 0);
        const a = players.reduce((n, p) => n + (p.sk?.a ?? 0), 0);
        const sog = players.reduce((n, p) => n + (p.sk?.sog ?? 0), 0);
        expect(g).toBe(box.teams[s].goals);
        expect(sog).toBe(box.teams[s].sog);
        expect(a).toBeLessThanOrEqual(2 * g);
        // goalie saves line up with the other team's shots (empty-net goals don't count against goalies)
        const gl = players.filter((p) => p.gk);
        const sa = gl.reduce((n, p) => n + p.gk!.sa, 0);
        const ga = gl.reduce((n, p) => n + p.gk!.ga, 0);
        const enAgainst = box.goals.filter((x) => x.team !== s && x.en).length;
        expect(ga).toBe(box.teams[1 - s].goals - enAgainst);
        expect(sa).toBe(box.teams[1 - s].sog - enAgainst);
        // exactly one decision per team
        const dec = gl.reduce((n, p) => n + p.gk!.w + p.gk!.l + p.gk!.otl, 0);
        expect(dec).toBe(1);
        // plus/minus sums to zero across both teams is not guaranteed (strength), but TOI is bounded
        const gameLen = Math.max(3600, ...out.box.goals.map(() => 0));
        for (const p of players) if (p.sk) expect(p.sk.toi).toBeLessThanOrEqual(gameLen + 1200 * 4);
        // every skater toi totals ~ 5 skaters x game length (penalties/empty net shift it a little)
        const tot = players.reduce((n, p) => n + (p.sk?.toi ?? 0), 0);
        expect(tot).toBeGreaterThan(3600 * 4.3);
      }
    }
  });

  it('records play-by-play for the user game only', () => {
    const c = career();
    const g = c.games.find((x) => x.home === 't-tor' || x.away === 't-tor')!;
    const other = c.games.find((x) => x.day === g.day && x !== g) as Game;
    playGame(c, g);
    playGame(c, other);
    expect(c.pbp[g.id]?.length).toBeGreaterThan(100);
    expect(c.pbp[other.id]).toBeUndefined();
    const goals = c.pbp[g.id].filter((e) => e.k === 'goal').length;
    expect(goals).toBe(c.boxes[g.id].goals.length);
  });
});
