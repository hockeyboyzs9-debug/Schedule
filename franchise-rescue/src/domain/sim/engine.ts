// Event-driven NHL game engine (DECISIONS S01).
// A semi-Markov possession model: faceoffs, breakouts, zone entries (carry/dump), offensive-zone cycles,
// shot attempts (blocked / missed / on net, by danger), saves, rebounds and freezes, turnovers, hits,
// penalties and special teams, line changes with fatigue, pulled goalies, 3v3 OT, shootouts and playoff OT.
// Every number that matters is derived from the event log, so the box score always reconciles.
// Time is integer seconds. All randomness comes from the Rng passed in (one stream per game).
import { attr, defOf, goalieOf, offOf, ovr } from '../ratings';
import type { Rng } from '../rng';
import type { BoxScore, Decided, GameKind, GameResult, GoalieLine, Lineup, PbpEvent, Player, SkaterLine, TeamGameLine } from '../types';

export type SideInput = {
  teamId: string;
  abbr: string;
  lineup: Lineup;
  players: Record<string, Player>;
  goalie: string; // starter tonight
  backup: string;
  /** Coaching effect in rating points (about -0.8..+0.8), from the head coach. */
  coach?: number;
};

export type SimOptions = { kind: GameKind; recordPbp: boolean };

export type SimOutput = { result: GameResult; box: BoxScore; pbp?: PbpEvent[] };

// ----- tunables (calibrated by calibration.test.ts against NHL league averages) -----
export const TUNE = {
  homeEdge: 0.04,
  // defensive zone
  dzTurnover: 0.15, dzIcing: 0.045, pkClear: 0.42,
  // neutral zone
  carryShare: 0.56, carrySuccess: 0.63, dumpRecover: 0.36, offside: 0.045, nzTurnover: 0.5,
  // offensive zone, per step
  ozShot: 0.37, ozCycle: 0.38, ozTurnover: 0.19, ozStoppage: 0.035,
  // shots
  blockRate: [0.3, 0.22, 0.12], missRate: [0.27, 0.26, 0.28],
  goalBase: [0.0375, 0.097, 0.213],
  freeze: 0.4, rebound: 0.11,
  // events
  penaltyPerStep: 0.0136, hitPerStep: 0.078,
  // fatigue: effectiveness lost per second beyond 45s on a shift
  fatigue: 1 / 260,
};

type SideIdx = 0 | 1;
const other = (s: SideIdx): SideIdx => (s === 0 ? 1 : 0);
type Zone = 'D' | 'N' | 'O';
type Pen = { side: SideIdx; pid: string; left: number; minor: boolean; dbl: boolean; fight?: boolean };

const blankSk = (): SkaterLine => ({
  gp: 1, g: 0, a: 0, pm: 0, pim: 0, sog: 0, att: 0, hits: 0, blk: 0, gv: 0, tk: 0, fow: 0, fol: 0,
  ppg: 0, ppa: 0, shg: 0, sha: 0, gwg: 0, toi: 0, toiPP: 0, toiSH: 0,
});
const blankGk = (): GoalieLine => ({ gp: 0, gs: 0, w: 0, l: 0, otl: 0, sa: 0, ga: 0, so: 0, toi: 0 });
const blankTeam = (): TeamGameLine => ({ goals: 0, sog: 0, att: 0, ppOpp: 0, ppg: 0, pim: 0, fow: 0, hits: 0, blk: 0 });

const INFRACTIONS = ['Tripping', 'Hooking', 'Slashing', 'Holding', 'Interference', 'High-sticking', 'Roughing', 'Cross-checking', 'Holding the stick', 'Delay of game'];

export function simulateGame(r: Rng, home: SideInput, away: SideInput, opts: SimOptions): SimOutput {
  const sides = [home, away] as const;
  const P = (id: string) => (home.players[id] ?? away.players[id])!;
  const nm = (id: string) => {
    const p = P(id);
    return p ? `${p.first[0]}. ${p.last}` : '?';
  };
  const pbp: PbpEvent[] | undefined = opts.recordPbp ? [] : undefined;

  // ----- per-game form -----
  const teamForm = [r.normal(0, 0.8) + (home.coach ?? 0), r.normal(0, 0.8) + (away.coach ?? 0)];
  const gRating = (s: SideIdx, gid: string) => {
    const g = P(gid);
    return goalieOf(g) + gForm[s];
  };
  const gForm = [0, 1].map((s) => r.normal(0, (100 - attr(P(sides[s].goalie), 'consistency')) / 11));

  // ----- box score -----
  const dressed: string[][] = sides.map((sd) => [...sd.lineup.fwd.flat(), ...sd.lineup.def.flat()].filter(Boolean));
  const sk: Record<string, SkaterLine> = {};
  for (const ids of dressed) for (const id of ids) sk[id] = blankSk();
  const gk: Record<string, GoalieLine> = {};
  for (const sd of sides) {
    gk[sd.goalie] = { ...blankGk(), gp: 1, gs: 1 };
    gk[sd.backup] = blankGk();
  }
  const team = [blankTeam(), blankTeam()];
  const goals: BoxScore['goals'] = [];
  const penalties: BoxScore['penalties'] = [];
  const periodGoals: Array<[number, number]> = [];

  // ----- live state -----
  let t = 0; // game seconds elapsed
  let period = 1;
  let periodEnd = 1200;
  const regLen = 3600;
  const score: [number, number] = [0, 0];
  const isOT = () => period > 3;
  const rsOT = () => isOT() && opts.kind === 'RS';
  const inNet: [string | null, string | null] = [home.goalie, away.goalie];
  const goalieOfRecord: [string, string] = [home.goalie, away.goalie];
  const goalieIn: Array<Record<string, number>> = [{ [home.goalie]: 0 }, { [away.goalie]: 0 }]; // entry time
  let pens: Pen[] = [];
  const onIce: [string[], string[]] = [[], []];
  const shiftStart: [number, number] = [0, 0];
  const shiftLen: [number, number] = [45, 45];
  const fLine: [number, number] = [0, 0];
  const dPair: [number, number] = [0, 0];
  const lineTOI = [[0, 0, 0, 0], [0, 0, 0, 0]];
  const pairTOI = [[0, 0, 0], [0, 0, 0]];
  const LINE_SHARE = [0.31, 0.28, 0.23, 0.18];
  const PAIR_SHARE = [0.38, 0.34, 0.28];
  let mode: [string, string] = ['ES', 'ES'];
  const unit: [number, number] = [0, 0];
  const unitStart: [number, number] = [0, 0];
  let poss: SideIdx = 0;
  let zone: Zone = 'N';
  let touches: string[] = []; // possessing side's recent puck touches (most recent first)
  let ctrl = false; // controlled entry bonus
  let rebound = false;
  let faceoffAt: { kind: 'C' } | { kind: 'Z'; side: SideIdx } | null = { kind: 'C' };
  const goalTimes: Array<{ side: SideIdx; goalie: string | null }> = [];

  const log = (e: Omit<PbpEvent, 't' | 'p'>) => {
    if (pbp) pbp.push({ t, p: period, ...e, score: [score[0], score[1]] });
  };

  // ----- strength -----
  // coincidental majors (fights) never change manpower
  const penCount = (s: SideIdx) => Math.min(2, pens.filter((p) => p.side === s && !p.fight).length);
  const skaters = (s: SideIdx): number => {
    const o = other(s);
    if (rsOT()) {
      const diff = penCount(o) - penCount(s);
      return Math.min(5, 3 + Math.max(0, diff));
    }
    return 5 - penCount(s) + (inNet[s] === null ? 1 : 0);
  };
  /** Manpower from penalties only (pulled goalie doesn't make a power play). */
  const penStrength = (s: SideIdx) => {
    const a = skaters(s) - (inNet[s] === null ? 1 : 0);
    const b = skaters(other(s)) - (inNet[other(s)] === null ? 1 : 0);
    return a > b ? 'PP' : a < b ? 'SH' : 'EV';
  };
  const inBox = (id: string) => pens.some((p) => p.pid === id && p.left > 0);

  // ----- deployment -----
  const bestAvailable = (s: SideIdx, exclude: Set<string>, pred: (p: Player) => boolean, score: (p: Player) => number) =>
    dressed[s].filter((id) => !exclude.has(id) && !inBox(id) && pred(P(id))).sort((a, b) => score(P(b)) - score(P(a)))[0];

  const deploy = (s: SideIdx) => {
    const sd = sides[s];
    const n = skaters(s);
    const no = skaters(other(s));
    const ppAdv = penStrength(s);
    let want: string[];
    let m = 'ES';
    if (ppAdv === 'PP' && !rsOT()) {
      m = 'PP';
      want = sd.lineup.pp[unit[s]] ?? sd.lineup.pp[0];
    } else if (ppAdv === 'SH' && !rsOT()) {
      m = 'PK';
      want = sd.lineup.pk[unit[s]] ?? sd.lineup.pk[0];
      if (n === 3) want = [want[0], want[2], want[3]];
    } else {
      const line = sd.lineup.fwd[fLine[s]];
      const pair = sd.lineup.def[dPair[s]];
      const base = n - (inNet[s] === null ? 1 : 0);
      if (base >= 5 || no > 5) want = [...line, ...pair];
      else if (base === 4) want = [line[1], line[0], ...pair];
      else want = [line[1], line[0], pair[0]];
      if (rsOT() && n > 3) want = [line[1], line[0], line[2], ...pair].slice(0, n);
    }
    const chosen = new Set<string>();
    for (const id of want) if (id && !inBox(id) && sk[id] && chosen.size < n) chosen.add(id);
    // fill holes (penalty box, missing) with best available
    while (chosen.size < n) {
      const id = bestAvailable(s, chosen, () => true, (p) => ovr(p));
      if (!id) break;
      chosen.add(id);
    }
    if (inNet[s] === null && chosen.size < n) {
      const id = bestAvailable(s, chosen, (p) => p.pos !== 'D', offOf);
      if (id) chosen.add(id);
    }
    onIce[s] = [...chosen];
    mode[s] = m;
  };

  const nextLine = (s: SideIdx) => {
    const tot = lineTOI[s].reduce((a, b) => a + b, 0) + 1;
    let best = 0, bv = -Infinity;
    for (let i = 0; i < 4; i++) {
      if (i === fLine[s]) continue;
      const v = LINE_SHARE[i] * tot - lineTOI[s][i];
      if (v > bv) { bv = v; best = i; }
    }
    fLine[s] = best;
    const totD = pairTOI[s].reduce((a, b) => a + b, 0) + 1;
    let bd = 0, bdv = -Infinity;
    for (let i = 0; i < 3; i++) {
      if (i === dPair[s]) continue;
      const v = PAIR_SHARE[i] * totD - pairTOI[s][i];
      if (v > bdv) { bdv = v; bd = i; }
    }
    dPair[s] = bd;
  };

  const change = (s: SideIdx) => {
    if (mode[s] === 'ES') nextLine(s);
    else unit[s] = unit[s] === 0 ? 1 : 0;
    shiftStart[s] = t;
    shiftLen[s] = mode[s] === 'ES' ? Math.round(r.range(38, 52) * (rsOT() ? 0.8 : 1)) : unit[s] === 0 ? 70 : 50;
    unitStart[s] = t;
    deploy(s);
  };

  const fatigueMult = (s: SideIdx) => {
    const over = Math.max(0, t - shiftStart[s] - 45);
    return 1 - over * TUNE.fatigue;
  };

  // ----- clock -----
  const tick = (dt: number) => {
    dt = Math.max(1, Math.round(dt));
    if (t + dt > periodEnd) dt = periodEnd - t;
    if (dt <= 0) return;
    for (const s of [0, 1] as SideIdx[]) {
      const st = penStrength(s);
      for (const id of onIce[s]) {
        const line = sk[id];
        if (!line) continue;
        line.toi += dt;
        if (st === 'PP') line.toiPP += dt;
        else if (st === 'SH') line.toiSH += dt;
      }
      if (mode[s] === 'ES') {
        lineTOI[s][fLine[s]] += dt;
        pairTOI[s][dPair[s]] += dt;
      }
    }
    t += dt;
    let expired = false;
    for (const p of pens) {
      p.left -= dt;
      if (p.left <= 0) expired = true;
    }
    if (expired) {
      pens = pens.filter((p) => p.left > 0);
      deploy(0);
      deploy(1);
    }
    // on-the-fly changes
    for (const s of [0, 1] as SideIdx[]) {
      const defendingDeep = poss !== s && zone === 'O';
      if (t - shiftStart[s] >= shiftLen[s] && (!defendingDeep || t - shiftStart[s] > shiftLen[s] + 25)) change(s);
    }
  };

  // ----- helpers -----
  const avg = (ids: string[], f: (p: Player) => number) => (ids.length ? ids.reduce((a, id) => a + f(P(id)), 0) / ids.length : 40);
  const edge = (a: SideIdx) => {
    const b = other(a);
    const off = avg(onIce[a], offOf) * fatigueMult(a) + teamForm[a];
    const def = avg(onIce[b], defOf) * fatigueMult(b) + teamForm[b];
    // score effects: trailing teams push, leading teams sit back
    const deficit = Math.max(-2, Math.min(2, score[b] - score[a]));
    const push = deficit * (period >= 3 ? 0.22 : 0.12);
    return (off - def) / 17 + (a === 0 ? TUNE.homeEdge : -TUNE.homeEdge) + push;
  };
  const manDiff = (a: SideIdx) => skaters(a) - skaters(other(a));
  const pickW = (ids: string[], w: (p: Player) => number) => ids[r.weighted(ids.map((id) => Math.max(0.01, w(P(id)))))];
  const clamp = (x: number, lo = 0.02, hi = 0.95) => Math.max(lo, Math.min(hi, x));

  const turnover = (from: SideIdx, nextZone: Zone) => {
    const to = other(from);
    if (r.chance(0.55)) {
      const id = pickW(onIce[from], (p) => 110 - attr(p, 'handling'));
      sk[id].gv++;
      log({ k: 'giveaway', team: from, pid: id, txt: `Giveaway by ${nm(id)}` });
    } else {
      const id = pickW(onIce[to], (p) => attr(p, 'defIQ') + attr(p, 'skating') * 0.5);
      sk[id].tk++;
      log({ k: 'takeaway', team: to, pid: id, txt: `Takeaway by ${nm(id)}` });
    }
    poss = to;
    zone = nextZone;
    touches = [];
    ctrl = false;
    rebound = false;
  };

  const maybeHit = () => {
    if (!r.chance(TUNE.hitPerStep)) return;
    const s: SideIdx = r.chance(0.62) ? other(poss) : poss;
    const hitter = pickW(onIce[s], (p) => attr(p, 'physical') ** 2);
    const victim = pickW(onIce[other(s)], () => 1);
    if (!hitter || !victim) return;
    sk[hitter].hits++;
    team[s].hits++;
    log({ k: 'hit', team: s, pid: hitter, pid2: victim, txt: `${nm(hitter)} hits ${nm(victim)}` });
  };

  // ----- penalties -----
  const callPenalty = () => {
    // defending side commits more often
    const s: SideIdx = r.chance(0.6) ? other(poss) : poss;
    const roll = r.next();
    if (roll < 0.028 && !isOT()) {
      // fight: coincidental majors, no manpower change
      const a = pickW(onIce[0], (p) => attr(p, 'physical') ** 2);
      const b = pickW(onIce[1], (p) => attr(p, 'physical') ** 2);
      if (!a || !b) return;
      for (const [side, id] of [[0, a], [1, b]] as Array<[SideIdx, string]>) {
        sk[id].pim += 5;
        team[side].pim += 5;
        penalties.push({ period, time: t - (period - 1) * 1200, team: side, pid: id, minutes: 5, infraction: 'Fighting' });
        pens.push({ side, pid: id, left: 300, minor: false, dbl: false, fight: true });
      }
      log({ k: 'penalty', team: 0, pid: a, pid2: b, txt: `Fight: ${nm(a)} and ${nm(b)}, 5 minutes each` });
      faceoffAt = { kind: 'C' };
      deploy(0);
      deploy(1);
      return;
    }
    const coincidental = roll < 0.06;
    const dbl = !coincidental && roll < 0.1;
    const offenders: Array<[SideIdx, string]> = [];
    const pickOffender = (side: SideIdx) => pickW(onIce[side], (p) => (105 - attr(p, 'discipline')) * (0.6 + attr(p, 'physical') / 100));
    offenders.push([s, pickOffender(s)]);
    if (coincidental) offenders.push([other(s), pickOffender(other(s))]);
    const before = [penStrength(0), penStrength(1)];
    for (const [side, id] of offenders) {
      if (!id) continue;
      const inf = coincidental ? 'Roughing' : dbl ? 'High-sticking (double minor)' : r.pick(INFRACTIONS);
      const mins = dbl ? 4 : 2;
      sk[id].pim += mins;
      team[side].pim += mins;
      penalties.push({ period, time: t - (period - 1) * 1200, team: side, pid: id, minutes: mins, infraction: inf });
      pens.push({ side, pid: id, left: mins * 60, minor: true, dbl });
      log({ k: 'penalty', team: side, pid: id, txt: `${nm(id)} ${mins} min, ${inf}` });
    }
    const after = [penStrength(0), penStrength(1)];
    for (const side of [0, 1] as SideIdx[]) if (after[side] === 'PP' && before[side] !== 'PP') team[side].ppOpp++;
    // faceoff in the offender's zone (or center for coincidental)
    faceoffAt = coincidental ? { kind: 'C' } : { kind: 'Z', side: s };
    unit[0] = 0; unit[1] = 0;
    for (const side of [0, 1] as SideIdx[]) {
      shiftStart[side] = t;
      shiftLen[side] = penStrength(side) === 'EV' ? 45 : 70;
      deploy(side);
    }
  };

  // ----- goals -----
  const goalScored = (s: SideIdx, shooter: string, x: number, y: number) => {
    const o = other(s);
    const strength = penStrength(s);
    const en = inNet[o] === null;
    score[s]++;
    team[s].goals++;
    sk[shooter].g++;
    // assists
    const assists: string[] = [];
    const prior = touches.filter((id) => id !== shooter && sk[id]);
    if (prior[0] && r.chance(0.93)) assists.push(prior[0]);
    else if (!prior[0] && r.chance(0.72)) {
      const id = pickW(onIce[s].filter((i) => i !== shooter), (p) => attr(p, 'passing') + attr(p, 'offIQ'));
      if (id) assists.push(id);
    }
    if (assists.length) {
      const second = prior.find((id) => id !== assists[0]);
      if (second && r.chance(0.82)) assists.push(second);
      else if (!second && r.chance(0.55)) {
        const id = pickW(onIce[s].filter((i) => i !== shooter && i !== assists[0]), (p) => attr(p, 'passing'));
        if (id) assists.push(id);
      }
    }
    for (const a of assists) sk[a].a++;
    if (strength === 'PP') {
      team[s].ppg++;
      sk[shooter].ppg++;
      for (const a of assists) sk[a].ppa++;
    } else if (strength === 'SH') {
      sk[shooter].shg++;
      for (const a of assists) sk[a].sha++;
    }
    if (strength !== 'PP') {
      for (const id of onIce[s]) if (sk[id]) sk[id].pm++;
      for (const id of onIce[o]) if (sk[id]) sk[id].pm--;
    }
    if (!en && inNet[o]) gk[inNet[o]!].ga++;
    goalTimes.push({ side: s, goalie: inNet[s] });
    goals.push({ period, time: t - (period - 1) * 1200, team: s, scorer: shooter, assists, strength: strength === 'EV' ? 'EV' : strength, en });
    const astText = assists.length ? ` (${assists.map(nm).join(', ')})` : ' (unassisted)';
    log({ k: 'goal', team: s, pid: shooter, x, y, txt: `GOAL ${sides[s].abbr}! ${nm(shooter)}${astText}${strength !== 'EV' ? ' ' + strength : ''}${en ? ' EN' : ''}` });
    // power-play goal releases a minor
    if (strength === 'PP') {
      const minors = pens.filter((p) => p.side === o && p.minor).sort((a, b) => a.left - b.left);
      const m = minors[0];
      if (m) {
        if (m.dbl && m.left > 120) m.left = 120;
        else m.left = 0;
        pens = pens.filter((p) => p.left > 0);
      }
    }
    faceoffAt = { kind: 'C' };
    touches = [];
    rebound = false;
    ctrl = false;
    // goalie returns after the scoring team... (pulled goalies decided at the faceoff)
    for (const side of [0, 1] as SideIdx[]) {
      shiftStart[side] = t;
      if (mode[side] === 'ES') nextLine(side);
      deploy(side);
    }
  };

  // ----- shots -----
  const shotAttempt = (s: SideIdx) => {
    const o = other(s);
    const d = edge(s);
    const m = manDiff(s);
    const pp = penStrength(s) === 'PP';
    const shooter = pickW(onIce[s], (p) => {
      const base = (attr(p, 'shooting') / 70) ** 2.2 * (0.7 + attr(p, 'offIQ') / 200);
      return p.pos === 'D' ? base * (pp ? 0.75 : 0.62) : base;
    });
    if (!shooter) return;
    const isD = P(shooter).pos === 'D';
    const passes = Math.min(3, touches.filter((id) => id !== shooter).length);
    let pHigh = 0.1 + (pp ? 0.06 : 0) + (rsOT() ? 0.3 : 0) + 0.035 * passes + 0.08 * d + 0.05 * Math.max(-1, Math.min(2, m)) + (rebound ? 0.42 : 0) + (ctrl ? 0.05 : 0);
    let pMed = 0.33;
    if (isD) { pHigh *= 0.3; pMed *= 0.65; }
    const danger = r.chance(clamp(pHigh, 0.02, 0.8)) ? 2 : r.chance(pMed) ? 1 : 0;
    const x = danger === 2 ? r.range(74, 86) : danger === 1 ? r.range(60, 78) : r.range(isD ? 28 : 38, 66);
    const yr = danger === 2 ? 12 : danger === 1 ? 24 : 38;
    const y = r.range(-yr, yr);
    const sl = sk[shooter];
    sl.att++;
    team[s].att++;
    const emptyNet = inNet[o] === null;
    // blocked?
    const blockP = TUNE.blockRate[danger] * (emptyNet ? 0.5 : 1);
    if (r.chance(blockP)) {
      const blocker = pickW(onIce[o], (p) => attr(p, 'blocking') ** 2 * (p.pos === 'D' ? 1.6 : 1));
      if (blocker) {
        sk[blocker].blk++;
        team[o].blk++;
      }
      log({ k: 'block', team: s, pid: shooter, pid2: blocker, x, y, txt: `${nm(shooter)} shot blocked by ${blocker ? nm(blocker) : '?'}` });
      rebound = false;
      if (r.chance(0.48)) { touches = [shooter]; zone = 'O'; } else turnoverClean(o, 'D');
      return;
    }
    const missP = TUNE.missRate[danger] * (1 + (70 - attr(P(shooter), 'shooting')) / 140);
    if (r.chance(missP)) {
      log({ k: 'miss', team: s, pid: shooter, x, y, txt: `${nm(shooter)} misses the net` });
      rebound = false;
      if (r.chance(0.52)) { touches = [shooter]; zone = 'O'; } else turnoverClean(o, 'D');
      return;
    }
    // on net
    sl.sog++;
    team[s].sog++;
    if (emptyNet) {
      goalScored(s, shooter, x, y);
      return;
    }
    const g = inNet[o]!;
    gk[g].sa++;
    const sh = attr(P(shooter), 'shooting');
    const gr = gRating(o, g);
    const pGoal = clamp(TUNE.goalBase[danger] * Math.exp((sh - 74) / 40 - (gr - 76) / 40) * (pp ? 1.3 : 1), 0.005, 0.6);
    if (r.chance(pGoal)) {
      goalScored(s, shooter, x, y);
      return;
    }
    log({ k: 'save', team: s, pid: shooter, pid2: g, x, y, txt: `${nm(shooter)} shot saved by ${nm(g)}` });
    const reb = TUNE.rebound * (1.25 - attr(P(g), 'rebound') / 160) * (danger === 0 ? 0.8 : 1.15);
    const frz = TUNE.freeze * (0.8 + attr(P(g), 'rebound') / 250);
    const roll = r.next();
    if (roll < reb && !rebound) {
      rebound = true;
      touches = [shooter, ...touches];
      tick(r.int(1, 2));
      if (t < periodEnd) shotAttempt(s);
      rebound = false;
    } else if (roll < reb + frz) {
      rebound = false;
      faceoffAt = { kind: 'Z', side: o };
    } else {
      rebound = false;
      if (r.chance(0.38)) { touches = [shooter]; zone = 'O'; } else turnoverClean(o, 'D');
    }
  };

  /** Possession changes without a giveaway/takeaway being charged (rebound recovered, clear). */
  const turnoverClean = (to: SideIdx, z: Zone) => {
    poss = to;
    zone = z;
    touches = [];
    ctrl = false;
  };

  // ----- goalie pulls -----
  const considerPull = () => {
    if (isOT()) return;
    for (const s of [0, 1] as SideIdx[]) {
      const deficit = score[other(s)] - score[s];
      const left = regLen - t;
      if (period === 3 && inNet[s] !== null && deficit >= 1 && deficit <= 3 && left <= (deficit === 1 ? 95 : deficit === 2 ? 170 : 210) && poss === s) {
        pullGoalie(s);
      } else if (inNet[s] === null && (deficit <= 0 || period !== 3)) {
        returnGoalie(s);
      }
    }
  };
  const gToi: Record<string, number> = {};
  const pullGoalie = (s: SideIdx) => {
    const g = inNet[s]!;
    gToi[g] = (gToi[g] ?? 0) + (t - goalieIn[s][g]);
    inNet[s] = null;
    log({ k: 'pull', team: s, txt: `${sides[s].abbr} pull the goalie` });
    deploy(s);
  };
  const returnGoalie = (s: SideIdx) => {
    const g = goalieOfRecord[s];
    inNet[s] = g;
    goalieIn[s][g] = t;
    deploy(s);
  };

  // goalie change for poor play (starter chased after many goals)
  const maybeChaseGoalie = (s: SideIdx) => {
    const g = inNet[s];
    if (!g || g !== sides[s].goalie || !gk[sides[s].backup] || !sides[s].backup) return;
    const ga = gk[g].ga;
    if (period <= 3 && t < 3000 && (ga >= 5 || (ga >= 4 && t < 2400)) && r.chance(0.55)) {
      gToi[g] = (gToi[g] ?? 0) + (t - goalieIn[s][g]);
      const b = sides[s].backup;
      inNet[s] = b;
      goalieOfRecord[s] = b;
      goalieIn[s][b] = t;
      gk[b].gp = 1;
      log({ k: 'goalie', team: s, pid: b, txt: `Goalie change ${sides[s].abbr}: ${nm(b)} replaces ${nm(g)}` });
    }
  };

  // ----- faceoffs -----
  const faceoff = () => {
    const at = faceoffAt!;
    faceoffAt = null;
    considerPull();
    // stoppage: tired lines change
    for (const s of [0, 1] as SideIdx[]) if (t - shiftStart[s] > 28) change(s);
    const center = (s: SideIdx) => onIce[s].filter((id) => P(id).pos === 'C').sort((a, b) => attr(P(b), 'faceoffs') - attr(P(a), 'faceoffs'))[0] ?? onIce[s].filter((id) => P(id).pos !== 'D')[0] ?? onIce[s][0];
    const c0 = center(0), c1 = center(1);
    const p0 = clamp(0.5 + (attr(P(c0), 'faceoffs') - attr(P(c1), 'faceoffs')) * 0.0065 + 0.01, 0.25, 0.75);
    const w: SideIdx = r.chance(p0) ? 0 : 1;
    const wc = w === 0 ? c0 : c1, lc = w === 0 ? c1 : c0;
    sk[wc].fow++;
    sk[lc].fol++;
    team[w].fow++;
    log({ k: 'faceoff', team: w, pid: wc, pid2: lc, txt: `${nm(wc)} wins faceoff vs ${nm(lc)}` });
    tick(r.int(1, 3));
    poss = w;
    touches = [wc];
    ctrl = false;
    rebound = false;
    if (at.kind === 'C') zone = 'N';
    else zone = at.side === w ? 'D' : 'O';
  };

  // ----- one possession step -----
  const step = () => {
    const a = poss;
    const b = other(a);
    const d = edge(a);
    const m = manDiff(a);
    maybeHit();
    if (r.chance(TUNE.penaltyPerStep * (isOT() ? 0.55 : 1) * (period === 3 && regLen - t < 300 ? 0.7 : 1))) {
      tick(r.int(2, 6));
      callPenalty();
      return;
    }
    // trailing team pulls the goalie when it has the puck late
    if (period === 3 && !isOT()) considerPull();
    if (zone === 'D') {
      tick(r.int(4, 9));
      // shorthanded teams ice it / clear freely; empty net chances for the leading team
      if (inNet[b] === null && r.chance(0.28)) {
        const shooter = pickW(onIce[a], (p) => attr(p, 'shooting'));
        sk[shooter].att++;
        team[a].att++;
        if (r.chance(0.5)) {
          sk[shooter].sog++;
          team[a].sog++;
          goalScored(a, shooter, r.range(-60, -10), r.range(-30, 30));
          return;
        }
        log({ k: 'miss', team: a, pid: shooter, txt: `${nm(shooter)} misses the empty net` });
        faceoffAt = r.chance(0.5) ? { kind: 'Z', side: a } : null;
        if (!faceoffAt) turnoverClean(b, 'D');
        return;
      }
      if (m < 0 && r.chance(TUNE.pkClear)) {
        turnoverClean(b, 'D');
        return;
      }
      if (r.chance(TUNE.dzIcing * (m < 0 ? 0 : 1))) {
        log({ k: 'icing', team: a, txt: `Icing ${sides[a].abbr}` });
        faceoffAt = { kind: 'Z', side: a };
        return;
      }
      if (r.chance(clamp(TUNE.dzTurnover - 0.04 * d - 0.04 * m))) {
        turnover(a, 'O');
        return;
      }
      const carrier = pickW(onIce[a], (p) => attr(p, 'passing') + attr(p, 'skating'));
      touches = [carrier];
      zone = 'N';
      return;
    }
    if (zone === 'N') {
      tick(r.int(3, 6));
      const carry = r.chance(clamp(TUNE.carryShare + 0.1 * d + (m > 0 ? 0.12 : 0)));
      const carrier = pickW(onIce[a], (p) => attr(p, 'skating') + attr(p, 'handling') + (p.pos === 'D' ? -40 : 0));
      if (carry) {
        if (r.chance(clamp(TUNE.carrySuccess + (rsOT() ? 0.15 : 0) + 0.1 * d + 0.07 * m))) {
          touches = [carrier, ...touches].slice(0, 4);
          zone = 'O';
          ctrl = true;
          return;
        }
        if (r.chance(TUNE.offside)) {
          log({ k: 'offside', team: a, txt: `Offside ${sides[a].abbr}` });
          faceoffAt = { kind: 'C' };
          return;
        }
        turnover(a, 'N');
        return;
      }
      // dump and chase
      tick(r.int(2, 5));
      if (r.chance(clamp(TUNE.dumpRecover + 0.08 * d + 0.1 * m))) {
        touches = [pickW(onIce[a], (p) => attr(p, 'physical') + attr(p, 'skating'))];
        zone = 'O';
        ctrl = false;
      } else turnoverClean(b, 'D');
      return;
    }
    // offensive zone
    tick(r.int(4, 8));
    if (t >= periodEnd) return;
    const wShot = (rsOT() ? 0.25 : 0) + TUNE.ozShot + 0.05 * d + 0.07 * Math.max(-1, Math.min(2, m)) + (ctrl ? 0.04 : 0);
    const wCycle = TUNE.ozCycle;
    const wTurn = Math.max(0.05, TUNE.ozTurnover - 0.03 * d - 0.035 * m);
    const wStop = TUNE.ozStoppage;
    const k = r.weighted([wShot, wCycle, wTurn, wStop]);
    if (k === 0) {
      shotAttempt(a);
      ctrl = false;
    } else if (k === 1) {
      const passer = pickW(onIce[a], (p) => attr(p, 'passing') + attr(p, 'offIQ') * 0.5);
      if (passer && passer !== touches[0]) touches = [passer, ...touches].slice(0, 4);
    } else if (k === 2) {
      turnover(a, 'D');
    } else {
      faceoffAt = { kind: 'Z', side: b };
    }
  };

  // ----- periods -----
  const playPeriod = (len: number, suddenDeath: boolean) => {
    periodEnd = t + len;
    const startScore = [score[0], score[1]];
    faceoffAt = { kind: 'C' };
    for (const s of [0, 1] as SideIdx[]) {
      if (mode[s] === 'ES') nextLine(s);
      shiftStart[s] = t;
      deploy(s);
    }
    log({ k: 'period', txt: `Start of ${periodName(period, opts.kind)}` });
    while (t < periodEnd) {
      if (faceoffAt) faceoff();
      else step();
      if (suddenDeath && score[0] !== score[1]) break;
      // poor-play goalie change at stoppages
      if (faceoffAt) {
        maybeChaseGoalie(0);
        maybeChaseGoalie(1);
      }
    }
    periodGoals.push([score[0] - startScore[0], score[1] - startScore[1]]);
    log({ k: 'period', txt: `End of ${periodName(period, opts.kind)}` });
  };

  for (const s of [0, 1] as SideIdx[]) deploy(s);
  for (period = 1; period <= 3; period++) playPeriod(1200, false);
  period = 3;
  // put any pulled goalie back
  for (const s of [0, 1] as SideIdx[]) if (inNet[s] === null) returnGoalie(s);
  let decided: Decided = 'REG';
  let so: GameResult['so'];
  if (score[0] === score[1]) {
    if (opts.kind === 'RS') {
      period = 4;
      // fresh 3v3; penalties carry over (handled by skaters())
      playPeriod(300, true);
      if (score[0] !== score[1]) decided = 'OT';
      else {
        so = shootout();
        decided = 'SO';
      }
    } else {
      while (score[0] === score[1]) {
        period++;
        playPeriod(1200, true);
      }
      decided = 'OT';
    }
  }

  function shootout() {
    const res = { home: 0, away: 0 };
    const order = (s: SideIdx) =>
      dressed[s].filter((id) => P(id).pos !== 'D').sort((a, b) => attr(P(b), 'shooting') + attr(P(b), 'handling') - attr(P(a), 'shooting') - attr(P(a), 'handling'));
    const o0 = order(0), o1 = order(1);
    const shoot = (s: SideIdx, i: number) => {
      const list = s === 0 ? o0 : o1;
      const id = list[i % list.length];
      const g = inNet[other(s)]!;
      const p = clamp(0.31 * Math.exp((attr(P(id), 'shooting') + attr(P(id), 'handling') - 150) / 40 - (gRating(other(s), g) - 74) / 30), 0.1, 0.6);
      const scored = r.chance(p);
      log({ k: 'shootout', team: s, pid: id, pid2: g, txt: `Shootout: ${nm(id)} ${scored ? 'scores' : 'is stopped by ' + nm(g)}` });
      return scored ? 1 : 0;
    };
    for (let i = 0; i < 3; i++) {
      res.home += shoot(0, i);
      if (res.home > res.away + (3 - i)) break;
      res.away += shoot(1, i);
      if (res.away > res.home + (2 - i) || res.home > res.away + (2 - i)) break;
    }
    for (let i = 3; res.home === res.away && i < 40; i++) {
      res.home += shoot(0, i);
      res.away += shoot(1, i);
    }
    if (res.home === res.away) res.home++;
    return res;
  }

  // ----- finish: goalie lines and decisions -----
  for (const s of [0, 1] as SideIdx[]) {
    const g = inNet[s];
    if (g) gToi[g] = (gToi[g] ?? 0) + (t - (goalieIn[s][g] ?? 0));
  }
  for (const id in gToi) gk[id].toi = gToi[id];
  const homeWin = so ? so.home > so.away : score[0] > score[1];
  const winner: SideIdx = homeWin ? 0 : 1;
  const loser = other(winner);
  // goalie of record for the winner: in net when the winning team scored the goal that put it ahead for good
  let gwgIdx = -1;
  if (!so) {
    const needed = score[loser] + 1;
    let c = 0;
    for (let i = 0; i < goals.length; i++)
      if (goals[i].team === winner && ++c === needed) {
        gwgIdx = i;
        break;
      }
    if (gwgIdx >= 0) sk[goals[gwgIdx].scorer].gwg++;
  }
  const decisionGoalie = (s: SideIdx) => {
    // the goalie who was in net at the deciding moment; default: the one who played most
    const played = Object.keys(goalieIn[s]).filter((id) => gToi[id] > 0);
    return played.sort((a, b) => gToi[b] - gToi[a])[0] ?? sides[s].goalie;
  };
  const wg = gwgIdx >= 0 && goalTimes[gwgIdx]?.goalie ? goalTimes[gwgIdx].goalie! : decisionGoalie(winner);
  // the losing goalie: in net when that goal went in
  const lg = decisionGoalie(loser);
  gk[wg].w = 1;
  if (decided === 'REG' || opts.kind === 'PO') gk[lg].l = 1;
  else gk[lg].otl = 1;
  for (const s of [0, 1] as SideIdx[]) {
    const played = Object.keys(goalieIn[s]).filter((id) => gToi[id] > 0);
    if (played.length === 1 && score[other(s)] === 0 && s === winner) gk[played[0]].so = 1;
    for (const id of played) gk[id].gp = 1;
  }
  // backup never entered: drop line
  for (const sd of sides) if (!gToi[sd.backup]) delete gk[sd.backup];
  // goals per period: shootout excluded; one decisive SO goal is added to the final score only
  const result: GameResult = {
    home: score[0] + (so && so.home > so.away ? 1 : 0),
    away: score[1] + (so && so.away > so.home ? 1 : 0),
    decided,
    periods: periodGoals,
    shots: [team[0].sog, team[1].sog],
    stars: [],
    so,
  };
  // three stars
  const starScore: Array<[string, number]> = [];
  for (const s of [0, 1] as SideIdx[]) {
    for (const id of dressed[s]) {
      const l = sk[id];
      starScore.push([id, l.g * 3 + l.a * 1.8 + l.sog * 0.15 + l.blk * 0.12 + l.hits * 0.05 + l.pm * 0.3 + l.gwg * 1 + (s === winner ? 0.4 : 0)]);
    }
    for (const id of Object.keys(gk)) {
      const l = gk[id];
      if (!gToi[id] || P(id).orgId !== sides[s].teamId) continue;
      const sv = l.sa - l.ga;
      starScore.push([id, sv * 0.14 - l.ga * 0.55 + (l.w ? 1.4 : 0) + (l.so ? 2.2 : 0)]);
    }
  }
  starScore.sort((a, b) => b[1] - a[1]);
  result.stars = starScore.slice(0, 3).map((x) => x[0]);

  const box: BoxScore = {
    gameId: '',
    teams: [team[0], team[1]],
    players: [0, 1].map((s) => [
      ...dressed[s].map((id) => ({ pid: id, sk: sk[id] })),
      ...Object.keys(gk).filter((id) => P(id).orgId === sides[s].teamId).map((id) => ({ pid: id, gk: gk[id] })),
    ]) as BoxScore['players'],
    goals,
    penalties,
  };
  log({ k: 'end', txt: `Final${decided !== 'REG' ? ' (' + decided + ')' : ''}: ${home.abbr} ${result.home}, ${away.abbr} ${result.away}` });
  return { result, box, pbp };
}

export function periodName(p: number, kind: GameKind): string {
  if (p <= 3) return ['1st period', '2nd period', '3rd period'][p - 1];
  if (kind === 'RS') return 'overtime';
  return p === 4 ? 'overtime' : `${p - 3}OT`;
}
