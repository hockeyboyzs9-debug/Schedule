import { describe, expect, it } from 'vitest';
import { capYear, CBA } from './cba';
import { callUp, newCareer, needsWaivers, sendDown, simDay } from './career';
import { buyoutCost, capSheet, quality } from './contracts';
import { orgPlayers, validateLineup } from './lineup';
import { advanceOffseason, FA, freeAgents, makeOffer, offerResign, startOffseason } from './offseason';
import { TEAMS } from './teams';
import { aiVerdict, checkTrade, executeTrade, playerValue, shopAssets, whatWouldItTake, type TradeProposal } from './trade';
import type { Career } from './types';

const mk = (seed = 's2', diff: Career['difficulty'] = 'forgiving') => newCareer({ seed, teamId: 't-bos', gmName: 'T', difficulty: diff });

function simToEnd(c: Career) {
  let guard = 0;
  while (c.phase !== 'complete' && guard++ < 400) simDay(c);
}

describe('contracts and cap', () => {
  it('every team starts between the floor and the cap, within 50 contracts', () => {
    const c = mk();
    for (const t of TEAMS) {
      const s = capSheet(c, t.id);
      expect(s.space).toBeGreaterThanOrEqual(0);
      expect(s.payroll).toBeGreaterThanOrEqual(capYear(2026).lower);
      expect(s.contracts).toBeLessThanOrEqual(CBA.maxContracts);
    }
    const signed = Object.values(c.players).filter((p) => p.contract);
    for (const p of signed) {
      expect(Number.isInteger(p.contract!.aav)).toBe(true);
      expect(p.contract!.aav).toBeGreaterThanOrEqual(capYear(2026).minSalary);
      expect(p.contract!.aav).toBeLessThanOrEqual(capYear(2026).upper * CBA.maxSalaryPct);
      expect(p.contract!.end).toBeGreaterThanOrEqual(2026);
    }
  });
  it('is deterministic for a seed', () => {
    const a = mk('det'), b = mk('det');
    const sum = (c: Career) => Object.values(c.players).reduce((s, p) => s + (p.contract?.aav ?? 0), 0);
    expect(sum(a)).toBe(sum(b));
  });
  it('buyouts cost two-thirds over twice the term', () => {
    const c = mk();
    const p = Object.values(c.players).find((x) => x.contract && x.contract.kind === 'STD' && x.contract.end > 2027 && x.birth < '1999-01-01')!;
    const b = buyoutCost(p, 2026)!;
    const left = p.contract!.end - 2026 + 1;
    expect(b.years).toBe(left * 2);
    expect(Math.abs(b.perYear * b.years - (p.contract!.aav * left * 2) / 3)).toBeLessThan(5);
  });
  it('call-ups respect the cap', () => {
    const c = mk();
    const p = orgPlayers(c, 't-bos', 'AHL').find((x) => x.contract)!;
    p.contract!.aav = 30_000_000; // impossible to fit
    expect(callUp(c, p.id)).toMatch(/cap space/);
    expect(p.level).toBe('AHL');
  });
  it('waiver-exempt players go down freely; others can be claimed', () => {
    const c = mk();
    const exempt = orgPlayers(c, 't-bos', 'NHL').find((x) => !needsWaivers(c, x))!;
    if (exempt) {
      sendDown(c, exempt.id);
      expect(c.players[exempt.id].orgId).toBe('t-bos');
    }
    const best = orgPlayers(c, 't-bos', 'NHL').filter((x) => needsWaivers(c, x)).sort((a, b) => quality(b) - quality(a))[0];
    const msg = sendDown(c, best.id);
    expect(msg).toBeTruthy();
    expect(['t-bos', ...TEAMS.map((t) => t.id)]).toContain(c.players[best.id].orgId);
  });
});

describe('trades', () => {
  it('AI asks more on harder difficulty', () => {
    const t = (c: Career): TradeProposal => {
      const mine = orgPlayers(c, 't-bos').filter((p) => p.contract && p.contract.clause !== 'NMC' && p.pos !== 'G').sort((a, b) => quality(b) - quality(a))[4];
      const theirs = orgPlayers(c, 't-tor').filter((p) => p.contract && p.contract.clause !== 'NMC' && p.pos !== 'G').sort((a, b) => quality(b) - quality(a))[4];
      return { a: { teamId: 't-bos', players: [mine.id], picks: [], retain: {} }, b: { teamId: 't-tor', players: [theirs.id], picks: [], retain: {} } };
    };
    const easy = mk('tr', 'forgiving'), hard = mk('tr', 'hard');
    expect(aiVerdict(easy, t(easy)).ratio).toBeGreaterThan(aiVerdict(hard, t(hard)).ratio);
  });
  it('executes atomically and books retained salary', () => {
    const c = mk('tr2');
    const ask = { teamId: 't-tor', players: [orgPlayers(c, 't-tor', 'NHL').filter((p) => p.contract?.clause == null && p.pos !== 'G').sort((a, b) => quality(b) - quality(a))[5].id], picks: [], retain: {} };
    const t = whatWouldItTake(c, ask);
    expect(t).not.toBeNull();
    const before = JSON.stringify(c.players);
    // an illegal version changes nothing
    const bad: TradeProposal = { a: { ...t!.a, retain: { [t!.a.players[0] ?? 'x']: 0.9 } }, b: t!.b };
    if (t!.a.players.length) {
      expect(executeTrade(c, bad).ok).toBe(false);
      expect(JSON.stringify(c.players)).toBe(before);
    }
    expect(checkTrade(c, t!).problems).toEqual([]);
    const ok = executeTrade(c, t!);
    expect(ok.ok).toBe(true);
    expect(c.players[ask.players[0]].orgId).toBe('t-bos');
    for (const id of t!.a.players) expect(c.players[id].orgId).toBe('t-tor');
    for (const tm of ['t-bos', 't-tor']) expect(validateLineup(c, tm, c.lineups[tm]).every((i) => !i.text.includes('not on'))).toBe(true);
    // retention: next trade with 50% retained adds dead cap
    const p = orgPlayers(c, 't-bos', 'NHL').find((x) => x.contract && !x.contract.clause && x.contract.aav > 2_000_000 && x.pos !== 'G')!;
    const aav = p.contract!.aav;
    const shop = shopAssets(c, { teamId: 't-bos', players: [p.id], picks: [], retain: { [p.id]: 0.5 } });
    if (shop.length) {
      executeTrade(c, shop[0].t);
      expect(c.deadCap.some((d) => d.pid === p.id && Math.abs(d.amount - aav / 2) < 2)).toBe(true);
    }
  });
  it('NMC players cannot be traded', () => {
    const c = mk('nmc');
    const p = Object.values(c.players).find((x) => x.contract?.clause === 'NMC')!;
    const other = TEAMS.find((t) => t.id !== p.orgId)!.id;
    const t: TradeProposal = { a: { teamId: p.orgId, players: [p.id], picks: [], retain: {} }, b: { teamId: other, players: [], picks: [c.picks.find((k) => k.owner === other)!.id], retain: {} } };
    expect(checkTrade(c, t).problems.join(' ')).toMatch(/no-move/);
  });
  it('younger, better players are worth more', () => {
    const c = mk();
    const ps = Object.values(c.players).filter((p) => p.contract);
    const top = ps.sort((a, b) => quality(b) - quality(a))[0];
    const low = ps[ps.length - 1];
    expect(playerValue(c, top)).toBeGreaterThan(playerValue(c, low));
  });
});

describe('offseason and season 2', () => {
  it('runs a full season, the offseason, and into a playable 2027-28', () => {
    const c = mk('cycle');
    simToEnd(c);
    expect(c.phase).toBe('complete');
    startOffseason(c);
    expect(c.history).toHaveLength(1);
    expect(c.history[0].awards.length).toBeGreaterThanOrEqual(7);
    expect(c.boxes).toEqual({});
    advanceOffseason(c); // draft (lottery + order)
    expect(c.offseason!.stage).toBe('draft');
    advanceOffseason(c); // re-sign window (draft auto-completes)
    expect(c.offseason!.stage).toBe('resign');
    // user re-signs one expiring player with a generous offer
    const exp = c.expiring.map((id) => c.players[id]).sort((a, b) => quality(b) - quality(a))[0];
    if (exp) {
      const r = offerResign(c, exp.id, Math.min(capYear(2027).upper * 0.2, 15_000_000), 3);
      expect(typeof r.text).toBe('string');
    }
    advanceOffseason(c); // free agency opens
    expect(c.offseason!.stage).toBe('fa');
    const fas = freeAgents(c);
    expect(fas.length).toBeGreaterThan(20);
    const target = fas.sort((a, b) => quality(b) - quality(a))[0];
    makeOffer(c, target.id, Math.min(capSheet(c, 't-bos', 2027).space, 9_000_000), 4);
    for (let i = 0; i < CBA.faDays; i++) advanceOffseason(c);
    expect(c.offseason!.stage).toBe('ready');
    expect(Object.values(c.players).filter((p) => p.orgId !== FA && p.orgId !== 'RET' && p.contract).every((p) => p.contract!.end >= 2027)).toBe(true);
    advanceOffseason(c); // start 2027-28
    expect(c.season).toBe(2027);
    expect(c.phase).toBe('preseason');
    expect(c.games.filter((g) => g.kind === 'RS')).toHaveLength(32 * 42);
    for (const t of TEAMS) {
      expect(validateLineup(c, t.id, c.lineups[t.id]).filter((i) => i.level === 'error')).toEqual([]);
      expect(capSheet(c, t.id).contracts).toBeLessThanOrEqual(CBA.maxContracts);
    }
    expect(c.picks.some((p) => p.year === 2030)).toBe(true);
    expect(c.picks.some((p) => p.year <= 2027)).toBe(false);
    for (let i = 0; i < 20; i++) simDay(c);
    expect(c.games.filter((g) => g.result).length).toBeGreaterThan(100);
    // last season's stats are kept, separate from this season's
    expect(Object.values(c.stats).some((e) => e.season === 2026)).toBe(true);
    expect(Object.values(c.stats).some((e) => e.season === 2027)).toBe(true);
  }, 120_000);
});
