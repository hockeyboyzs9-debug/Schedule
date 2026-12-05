import { describe, expect, it } from 'vitest';
import { newCareer, simDay } from './career';
import { advanceOffseason, startOffseason } from './offseason';
import { coachEdge, fireStaff, goalProgress, hireStaff, reviewGm, ROLES, staffIn, takeJob, teamStaff } from './staff';
import { TEAMS } from './teams';
import type { Career } from './types';

const mk = (seed = 's4') => newCareer({ seed, teamId: 't-sjs', gmName: 'T', difficulty: 'forgiving' });
function simToEnd(c: Career) {
  let guard = 0;
  while (c.phase !== 'complete' && guard++ < 400) simDay(c);
}

describe('staff', () => {
  it('every team starts with a full fictional staff and a pool to hire from', () => {
    const c = mk();
    for (const t of TEAMS) expect(teamStaff(c, t.id)).toHaveLength(ROLES.length);
    expect(Object.values(c.staff!).filter((s) => s.teamId === 'FA').length).toBeGreaterThanOrEqual(30);
    for (const t of TEAMS) expect(Math.abs(coachEdge(c, t.id))).toBeLessThan(1);
  });
  it('fire and hire change the skills the sim reads', () => {
    const c = mk();
    const hc = staffIn(c, 't-sjs', 'HC')!;
    expect(fireStaff(c, hc.id)).toBeNull();
    expect(c.staffSkill!['t-sjs'].coaching).toBe(35);
    expect(c.staffOwed!).toBeGreaterThanOrEqual(0);
    const best = Object.values(c.staff!).filter((s) => s.teamId === 'FA' && s.role === 'HC' && s.id !== hc.id).sort((a, b) => b.skill - a.skill)[0];
    expect(hireStaff(c, best.id)).toBeNull();
    expect(c.staffSkill!['t-sjs'].coaching).toBe(best.skill);
    expect(hireStaff(c, hc.id)).toMatch(/already/);
  });
});

describe('owner and job security', () => {
  it('sets goals, grades them at season end, and can fire you', () => {
    const c = mk('own');
    expect(c.owner!.goals.length).toBe(2);
    simToEnd(c);
    for (const g of c.owner!.goals) expect(goalProgress(c, g).met).not.toBeNull();
    c.owner!.security = 15; // force a bad spot
    c.gmSeasons = 3;
    c.owner!.goals.forEach((g) => (g.target = 999)); // impossible goals
    expect(reviewGm(c)).toBe(true);
    expect(c.owner!.fired).toBe(true);
    expect(c.owner!.offers.length).toBeGreaterThan(0);
    const t = c.owner!.offers[0];
    takeJob(c, t);
    expect(c.userTeamId).toBe(t);
    expect(c.owner!.fired).toBe(false);
    expect(c.news!.some((n) => n.tag === 'job')).toBe(true);
  }, 60_000);
  it('the media reports during the season', () => {
    const c = mk('news');
    for (let i = 0; i < 30; i++) simDay(c);
    expect(c.news!.length).toBeGreaterThan(3);
  });
});

describe('delegation', () => {
  it('an assistant GM can run a whole offseason', () => {
    const c = mk('del');
    c.settings.delegate = { lines: true, resign: true, fa: true, draft: true };
    simToEnd(c);
    startOffseason(c);
    if (c.owner!.fired) takeJob(c, c.owner!.offers[0]);
    let guard = 0;
    while (c.phase === 'offseason' && guard++ < 20) {
      advanceOffseason(c);
      if (c.offseason?.stage === 'resign') expect(c.expiring).toEqual([]);
    }
    expect(c.phase).toBe('preseason');
    expect(c.season).toBe(2027);
    expect(Object.values(c.players).some((p) => p.draft && p.orgId === c.userTeamId)).toBe(true);
    expect(c.txns.some((t) => t.teams.includes(c.userTeamId) && (t.kind === 'resign' || t.kind === 'sign'))).toBe(true);
  }, 90_000);
});
