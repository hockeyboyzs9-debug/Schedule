// Turns the raw NHL download (fetch-league.mjs) into src/data/league-2026.json: real players with ratings
// computed from recent stats. Formula documented in docs/RATINGS.md. Usage:
//   node scripts/build-league.mjs <rawDir>
import fs from 'node:fs';
import path from 'node:path';

const RAW = process.argv[2] ?? 'raw';
const OUT = new URL('../src/data/league-2026.json', import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
const TEAMS = ['ANA','BOS','BUF','CGY','CAR','CHI','COL','CBJ','DAL','DET','EDM','FLA','LAK','MIN','MTL','NSH','NJD','NYI','NYR','OTT','PHI','PIT','SJS','SEA','STL','TBL','TOR','UTA','VAN','VGK','WSH','WPG'];
// season weights: most recent full season counts most; the current partial season by games played
const SEASONS = [['20232024', 0.35], ['20242025', 0.65], ['20252026', 1.0], ['20262027', 1.0]];
const REF = '2026-10-01';

// ---- aggregate stats per player ----
const agg = new Map(); // id -> weighted sums
const add = (id, k, v, w) => {
  const a = agg.get(id) ?? {};
  a[k] = (a[k] ?? 0) + v * w;
  agg.set(id, a);
};
for (const [s, w] of SEASONS) {
  for (const r of read(`skater-summary-${s}.json`)) {
    const id = r.playerId;
    add(id, 'gp', r.gamesPlayed, w); add(id, 'g', r.goals, w); add(id, 'a', r.assists, w); add(id, 'sog', r.shots, w);
    add(id, 'ppp', r.ppPoints, w); add(id, 'pim', r.penaltyMinutes, w); add(id, 'pm', r.plusMinus, w);
    if (r.faceoffWinPct != null) { const fo = Math.max(0, r.gamesPlayed); add(id, 'fo', r.faceoffWinPct * fo, w); add(id, 'foN', fo, w); }
    add(id, 'rawGp', r.gamesPlayed, 1);
  }
  for (const r of read(`skater-realtime-${s}.json`)) {
    add(r.playerId, 'hits', r.hits, w); add(r.playerId, 'blk', r.blockedShots, w); add(r.playerId, 'tk', r.takeaways, w); add(r.playerId, 'gv', r.giveaways, w);
  }
  for (const r of read(`skater-timeonice-${s}.json`)) {
    add(r.playerId, 'toi', r.timeOnIce, w); add(r.playerId, 'pp', r.ppTimeOnIce, w); add(r.playerId, 'sh', r.shTimeOnIce, w);
  }
  for (const r of read(`goalie-summary-${s}.json`)) {
    const id = r.playerId;
    add(id, 'ggp', r.gamesPlayed, w); add(id, 'gs', r.gamesStarted ?? r.gamesPlayed, w); add(id, 'sa', r.shotsAgainst, w); add(id, 'ga', r.goalsAgainst, w);
    add(id, 'gtoi', r.timeOnIce, w); add(id, 'gw', r.wins, w); add(id, 'rawGp', r.gamesPlayed, 1);
  }
}

// ---- players ----
const POS = { C: 'C', L: 'LW', R: 'RW', D: 'D', G: 'G' };
const players = [];
const seen = new Set();
const person = (x, team, source) => ({
  nhlId: x.id,
  first: x.firstName.default,
  last: x.lastName.default,
  pos: POS[x.positionCode] ?? 'C',
  birth: x.birthDate,
  nat: x.birthCountry ?? 'CAN',
  shoots: x.shootsCatches === 'R' ? 'R' : 'L',
  number: x.sweaterNumber ?? 0,
  h: x.heightInInches ?? 72,
  w: x.weightInPounds ?? 195,
  team,
  source,
});
for (const t of TEAMS) {
  const r = read(`roster-${t}.json`);
  for (const k of ['forwards', 'defensemen', 'goalies']) for (const x of r[k]) if (!seen.has(x.id)) { seen.add(x.id); players.push(person(x, t, 'roster')); }
  const p = read(`prospects-${t}.json`);
  for (const k of ['forwards', 'defensemen', 'goalies']) for (const x of p[k] ?? []) if (!seen.has(x.id)) { seen.add(x.id); players.push(person(x, t, 'prospect')); }
}
const age = (b) => {
  const [y, m, d] = b.split('-').map(Number);
  const [ry, rm, rd] = REF.split('-').map(Number);
  return ry - y - (rm < m || (rm === m && rd < d) ? 1 : 0);
};

// ---- rate features (regressed toward replacement with a prior of 25 games / 1500 shots) ----
const feats = new Map();
for (const p of players) {
  const a = agg.get(p.nhlId) ?? {};
  if (p.pos === 'G') {
    const sa = a.sa ?? 0, ga = a.ga ?? 0;
    const prior = 1500, priorSv = 0.893; // replacement-ish
    const sv = (sa - ga + prior * priorSv) / (sa + prior);
    const gs = a.gs ?? 0;
    feats.set(p.nhlId, { sv, starts: gs / Math.max(1, (a.ggp ?? 0) + 15), volume: Math.log1p(a.ggp ?? 0), gp: a.rawGp ?? 0 });
    continue;
  }
  const gp = a.gp ?? 0;
  const prior = 40; // games of replacement-level play mixed in
  const toiPer = ((a.toi ?? 0) + prior * (p.pos === 'D' ? 15 * 60 : 11 * 60)) / (gp + prior); // seconds per game
  const per60 = (k, rep) => (((a[k] ?? 0) + prior * rep) / ((a.toi ?? 0) / 3600 + (prior * toiPer) / 3600));
  feats.set(p.nhlId, {
    toi: toiPer / 60,
    pp: ((a.pp ?? 0) / Math.max(1, gp + prior)) / 60,
    sh: ((a.sh ?? 0) / Math.max(1, gp + prior)) / 60,
    g60: per60('g', p.pos === 'D' ? 0.15 : 0.55),
    a60: per60('a', p.pos === 'D' ? 0.55 : 0.75),
    s60: per60('sog', p.pos === 'D' ? 3.5 : 5.5),
    hits60: per60('hits', 6),
    blk60: per60('blk', p.pos === 'D' ? 4.5 : 1.5),
    tk60: per60('tk', 1.2),
    gv60: per60('gv', 1.6),
    pim60: per60('pim', 1.5),
    ppg: ((a.ppp ?? 0) / Math.max(1, gp + prior)),
    fo: a.foN ? (a.fo + 0.45 * 30) / (a.foN + 30) : 0.42,
    pm: (a.pm ?? 0) / Math.max(1, gp + prior),
    gpShare: Math.min(1, (a.rawGp ?? 0) / 160),
    gp: a.rawGp ?? 0,
  });
}

// ---- z-scores within position groups (players with NHL games only) ----
const group = (p) => (p.pos === 'G' ? 'G' : p.pos === 'D' ? 'D' : 'F');
const zs = {};
for (const g of ['F', 'D', 'G']) {
  const rows = players.filter((p) => group(p) === g && feats.get(p.nhlId).gp >= 10).map((p) => feats.get(p.nhlId));
  zs[g] = {};
  for (const k of Object.keys(rows[0] ?? {})) {
    const vs = rows.map((r) => r[k]);
    const m = vs.reduce((s, v) => s + v, 0) / vs.length;
    const sd = Math.sqrt(vs.reduce((s, v) => s + (v - m) ** 2, 0) / vs.length) || 1;
    zs[g][k] = [m, sd];
  }
}
const z = (p, k) => {
  const [m, sd] = zs[group(p)][k];
  return Math.max(-3, Math.min(3, (feats.get(p.nhlId)[k] - m) / sd));
};
const clamp = (x) => Math.max(25, Math.min(99, x));
const A = (v) => clamp(70 + 8.5 * v);

function attrsFor(p) {
  const f = feats.get(p.nhlId);
  const ag = age(p.birth);
  const youth = Math.max(-1.5, Math.min(1.5, (27 - ag) / 4));
  if (p.pos === 'G') {
    const q = z(p, 'sv') * 0.75 + z(p, 'starts') * 0.25;
    return { reflexes: A(q + 0.15), positioning: A(q * 0.9 + z(p, 'volume') * 0.1), rebound: A(q * 0.8), puckPlay: A(0), consistency: A(q * 0.5 + z(p, 'volume') * 0.5), endurance: A(z(p, 'starts')), durability: A(z(p, 'volume') * 0.5) };
  }
  const isD = p.pos === 'D';
  const sz = (p.w - 200) / 15;
  return {
    skating: A(z(p, 'toi') * 0.35 + z(p, 'a60') * 0.2 + z(p, 'g60') * 0.15 + youth * 0.3),
    shooting: A(z(p, 'g60') * 0.6 + z(p, 's60') * 0.4),
    passing: A(z(p, 'a60') * 0.7 + z(p, 'ppg') * 0.3),
    handling: A(z(p, 'a60') * 0.35 + z(p, 'g60') * 0.25 + z(p, 'toi') * 0.2 - z(p, 'gv60') * 0.05 + z(p, 'tk60') * 0.15),
    offIQ: A(z(p, 'a60') * 0.35 + z(p, 'g60') * 0.3 + z(p, 'pp') * 0.35),
    defIQ: A(z(p, 'sh') * 0.35 + z(p, 'toi') * 0.35 + z(p, 'tk60') * 0.15 + z(p, 'pm') * 0.15),
    physical: A(z(p, 'hits60') * 0.75 + sz * 0.25),
    blocking: A(z(p, 'blk60') + (isD ? 0.4 : -0.6)),
    faceoffs: p.pos === 'C' ? clamp(50 + (f.fo - 0.45) * 260 + 12) : clamp(45 + (f.fo - 0.42) * 120),
    discipline: A(-z(p, 'pim60') * 0.9),
    endurance: A(z(p, 'toi') * 0.8),
    durability: A(z(p, 'gpShare') * 0.8),
  };
}

// overall (same weights as the game, src/domain/ratings.ts)
const F_W = { skating: 15, shooting: 16, passing: 14, handling: 13, offIQ: 15, defIQ: 9, physical: 6, blocking: 2, discipline: 3, endurance: 4, faceoffs: 3 };
const C_W = { ...F_W, faceoffs: 9, defIQ: 11 };
const D_W = { skating: 14, shooting: 6, passing: 12, handling: 7, offIQ: 9, defIQ: 20, physical: 11, blocking: 12, discipline: 4, endurance: 5 };
const G_W = { reflexes: 34, positioning: 30, rebound: 14, puckPlay: 4, consistency: 12, endurance: 6 };
const ovr = (pos, a) => {
  const w = pos === 'G' ? G_W : pos === 'D' ? D_W : pos === 'C' ? C_W : F_W;
  let s = 0, t = 0;
  for (const k in w) { s += (a[k] ?? 50) * w[k]; t += w[k]; }
  return s / t;
};

// Players without NHL games: estimate from age and pedigree (on an NHL roster vs prospect). Marked est.
function estimateAttrs(p) {
  const ag = age(p.birth);
  const base = p.source === 'roster' ? 68 : ag >= 22 ? 61 : 58;
  const keys = p.pos === 'G' ? Object.keys(G_W).concat('durability') : Object.keys(D_W).concat('faceoffs', 'durability', 'shooting', 'passing', 'handling', 'offIQ', 'skating');
  const a = {};
  let seed = p.nhlId;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const k of new Set(keys)) a[k] = clamp(base + (rnd() - 0.5) * 10);
  if (p.pos !== 'C' && p.pos !== 'G') a.faceoffs = clamp(base - 18);
  return a;
}

for (const p of players) {
  const f = feats.get(p.nhlId);
  p.est = !(f.gp >= 10);
  p.attrs = p.est ? estimateAttrs(p) : attrsFor(p);
}

// Quantile-map overall ratings so the league's distribution matches what the engine was calibrated on:
// within each group, the player at rank r of n gets a target overall from TARGET curves; attributes shift together.
const TARGET = {
  F: (q) => 95 - 33 * q ** 0.7, // best forward ~95, 416th (13 per team) ~62
  D: (q) => 92 - 30 * q ** 0.7,
  G: (q) => 91 - 25 * q ** 0.8,
};
// Value score for ranking: production rate, coach trust (ice time, PP/PK use) and goalie save %,
// shrunk toward average by sample size so a hot 15-game stretch doesn't outrank a proven star.
function value(p) {
  const f = feats.get(p.nhlId);
  const trust = f.gp / (f.gp + 60);
  let v;
  if (p.pos === 'G') v = z(p, 'sv') * 0.7 + z(p, 'starts') * 0.3;
  else if (p.pos === 'D') v = z(p, 'toi') * 0.4 + (z(p, 'a60') + z(p, 'g60')) * 0.15 + z(p, 'pp') * 0.15 + z(p, 'sh') * 0.15;
  else v = (z(p, 'g60') + z(p, 'a60')) * 0.22 + z(p, 'toi') * 0.3 + z(p, 'pp') * 0.18 + z(p, 'sh') * 0.08;
  return v * trust - (1 - trust) * 0.9;
}
for (const g of ['F', 'D', 'G']) {
  const rated = players.filter((p) => group(p) === g && !p.est).sort((a, b) => value(b) - value(a));
  // spread the curve over the top 13/7/2 per team (the number of NHL regulars) and keep going below
  const regulars = g === 'F' ? 32 * 13 : g === 'D' ? 32 * 7 : 32 * 2;
  rated.forEach((p, i) => {
    const q = Math.min(1.4, i / regulars);
    const target = TARGET[g](Math.min(1, q)) - Math.max(0, q - 1) * 12;
    const shift = target - ovr(p.pos, p.attrs);
    for (const k in p.attrs) if (k !== 'durability') p.attrs[k] = clamp(p.attrs[k] + shift);
  });
}
for (const p of players) for (const k in p.attrs) p.attrs[k] = Math.round(p.attrs[k] * 10) / 10;

const out = players.map((p) => ({ ...p, ovr: Math.round(ovr(p.pos, p.attrs)), age: age(p.birth) }));
fs.writeFileSync(OUT, JSON.stringify({ built: new Date().toISOString().slice(0, 10), source: 'NHL public stats (api-web.nhle.com, api.nhle.com); ratings formula docs/RATINGS.md', players: out }));
const top = out.filter((p) => p.pos !== 'G').sort((a, b) => b.ovr - a.ovr).slice(0, 25).map((p) => `${p.first} ${p.last} ${p.team} ${p.ovr}`);
const gs = out.filter((p) => p.pos === 'G').sort((a, b) => b.ovr - a.ovr).slice(0, 10).map((p) => `${p.first} ${p.last} ${p.team} ${p.ovr}`);
console.log(out.length, 'players;', out.filter((p) => p.est).length, 'estimated');
console.log(top.join('\n'));
console.log('--- goalies'); console.log(gs.join('\n'));
