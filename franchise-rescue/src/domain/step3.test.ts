import { describe, expect, it } from 'vitest';
import { newCareer, simDay } from './career';
import { capSheet } from './contracts';
import { curOvr, developAll, potEstimate, scoutSd } from './develop';
import { CLASS_SIZE, DRAFT, draftPlayer, draftProspects, myBoard, onClock, openDraft, scoutProspect, signElc, simDraft } from './draft';
import { validateLineup } from './lineup';
import { advanceOffseason, startOffseason } from './offseason';
import { TEAMS } from './teams';
import type { Career } from './types';

const mk = (seed = 's3') => newCareer({ seed, teamId: 't-chi', gmName: 'T', difficulty: 'forgiving' });
function simToEnd(c: Career) {
  let guard = 0;
  while (c.phase !== 'complete' && guard++ < 400) simDay(c);
}

describe('potential and scouting', () => {
  it('everyone has a hidden potential at least their current overall', () => {
    const c = mk();
    for (const p of Object.values(c.players)) expect(p.pot!).toBeGreaterThanOrEqual(curOvr(p) - 0.5);
  });
  it('a draft class exists from day one and scouting narrows the estimate', () => {
    const c = mk();
    expect(draftProspects(c)).toHaveLength(CLASS_SIZE);
    const p = myBoard(c)[0].p;
    const before = scoutSd(c, p, 't-chi');
    expect(scoutProspect(c, p.id)).toBeNull();
    expect(scoutProspect(c, p.id)).toBeNull();
    expect(scoutProspect(c, p.id)).toMatch(/fully/);
    const after = potEstimate(c, p);
    expect(scoutSd(c, p, 't-chi')).toBeLessThan(before / 2);
    // estimates are stable (no reroll on re-open)
    expect(potEstimate(c, p)).toEqual(after);
  });
  it('young players improve and old players decline on average', () => {
    const c = mk('dev');
    const ch = developAll(c, 2027);
    const age = (pid: string) => 2027 - +c.players[pid].birth.slice(0, 4);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    const young = avg(ch.filter((x) => age(x.pid) <= 21).map((x) => x.after - x.before));
    const old = avg(ch.filter((x) => age(x.pid) >= 34 && c.players[x.pid].pos !== 'G').map((x) => x.after - x.before));
    expect(young).toBeGreaterThan(1);
    expect(old).toBeLessThan(-1);
  });
});

describe('draft', () => {
  it('runs a lottery and 7 rounds; the user picks on the clock', () => {
    const c = mk('dr');
    simToEnd(c);
    startOffseason(c);
    openDraft(c);
    const d = c.draft!;
    expect(d.order.length).toBe(32 * 7);
    expect(d.lottery).toHaveLength(2);
    // lottery winners never jump more than 10 spots
    for (const l of d.lottery) expect(l.from - l.to).toBeLessThanOrEqual(10);
    simDraft(c);
    const pk = onClock(c);
    if (pk) {
      expect(pk.owner).toBe('t-chi');
      expect(draftPlayer(c, 'nope')).toBeTruthy();
      const top = myBoard(c)[0].p;
      expect(draftPlayer(c, top.id)).toBeNull();
      expect(c.players[top.id].orgId).toBe('t-chi');
    }
    simDraft(c, true);
    expect(d.done).toBe(true);
    expect(Object.values(c.players).some((p) => p.orgId === DRAFT)).toBe(false);
    const drafted = Object.values(c.players).filter((p) => p.draft?.year === 2027);
    expect(drafted).toHaveLength(32 * 7);
    expect(c.picks.some((p) => p.year === 2027)).toBe(false);
    const mine = drafted.find((p) => p.orgId === 't-chi');
    if (mine) {
      expect(signElc(c, mine.id)).toBeNull();
      expect(mine.contract?.kind).toBe('ELC');
    }
  }, 60_000);
  it('three seasons in a row stay healthy', () => {
    const c = mk('long');
    for (let s = 0; s < 3; s++) {
      simToEnd(c);
      startOffseason(c);
      while (c.phase === 'offseason') advanceOffseason(c);
      expect(c.phase).toBe('preseason');
      for (const t of TEAMS) {
        expect(validateLineup(c, t.id, c.lineups[t.id]).filter((i) => i.level === 'error')).toEqual([]);
        expect(capSheet(c, t.id).contracts).toBeLessThanOrEqual(50);
      }
      expect(draftProspects(c)).toHaveLength(CLASS_SIZE);
    }
    expect(c.season).toBe(2029);
    expect(c.history).toHaveLength(3);
    // league quality stays in a sensible band (no runaway inflation or collapse)
    const nhl = Object.values(c.players).filter((p) => p.level === 'NHL' && TEAMS.some((t) => t.id === p.orgId));
    const avg = nhl.reduce((s, p) => s + curOvr(p), 0) / nhl.length;
    console.log('avg NHL overall after 3 seasons', avg.toFixed(1), 'players', Object.keys(c.players).length);
    expect(avg).toBeGreaterThan(68);
    expect(avg).toBeLessThan(84);
    // draft picks from earlier years have reached pro hockey
    expect(Object.values(c.players).some((p) => p.draft && p.level !== 'JR' && p.contract)).toBe(true);
  }, 300_000);
});
