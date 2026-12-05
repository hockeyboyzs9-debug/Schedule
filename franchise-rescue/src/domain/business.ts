// Step 5: business — fan interest, ticket prices and attendance, revenue and costs, sponsors, facilities.
// All money is integer dollars. Market sizes and arena capacities are rough game values, not real figures (R-BIZ-1).
import { capSheet } from './contracts';
import { note } from './notes';
import { rngFor } from './rng';
import { computeStandings, leagueTable } from './standings';
import { TEAM_BY_ID, TEAMS } from './teams';
import type { Biz, Career, Game, Ledger, Sponsor } from './types';

const BIG = ['NYR', 'NYI', 'NJD', 'TOR', 'MTL', 'LAK', 'ANA', 'CHI', 'PHI', 'DAL', 'BOS', 'WSH'];
const SMALL = ['WPG', 'CBJ', 'BUF', 'NSH', 'CAR', 'OTT', 'CGY', 'EDM', 'SJS', 'UTA', 'SEA'];
export const marketOf = (abbr: string) => (BIG.includes(abbr) ? 3 : SMALL.includes(abbr) ? 1 : 2);
export const MARKET_LABEL = ['', 'Small market', 'Mid-size market', 'Big market'];

export const FAC = {
  training: { label: 'Training center', effect: 'Young players develop faster (+4% a level above 3).' },
  medical: { label: 'Medical & recovery', effect: 'Injured players come back sooner (levels 4-5).' },
  arena: { label: 'Arena experience', effect: 'More spending per fan and higher demand (+3% a level).' },
} as const;
export type FacKey = keyof typeof FAC;
export const upgradeCost = (level: number) => (level + 1) * 7_000_000;
const MEDIA_SHARE = 56_000_000; // league-wide TV/digital share per team per season (game value)
const OPS = 58_000_000; // arena ops, travel, scouting, admin per season (game value)

const emptyLedger = (): Ledger => ({ gate: 0, concessions: 0, merch: 0, media: 0, sponsors: 0, playoffs: 0, payroll: 0, staff: 0, ops: 0, facilities: 0 });
export const revenue = (l: Ledger) => l.gate + l.concessions + l.merch + l.media + l.sponsors + l.playoffs;
export const expenses = (l: Ledger) => l.payroll + l.staff + l.ops + l.facilities;

export function initBusiness(c: Career) {
  if (c.biz && Object.keys(c.biz).length) return;
  c.biz = {};
  const rows = TEAMS.map((t) => t.id);
  for (const id of rows) {
    const r = rngFor(c.seed, 'biz', id);
    const m = marketOf(TEAM_BY_ID[id].abbr);
    c.biz[id] = {
      market: m,
      capacity: Math.round((16_800 + r.int(0, 2_600)) / 100) * 100,
      price: 70 + m * 18 + r.int(-8, 8),
      hype: Math.round(45 + m * 5 + r.normal(0, 8)),
      cash: 15_000_000 + m * 10_000_000,
      fac: { training: 3, medical: 3, arena: 3 },
      sponsors: [],
      offers: [],
      ledger: emptyLedger(),
      games: 0,
      fans: 0,
      history: [],
    };
  }
  for (const id of rows) sponsorOffers(c, id, true);
}

const BRANDS_A = ['Northstar', 'Bluewater', 'Summit', 'Ironwood', 'Lakeshore', 'Redline', 'Prairie', 'Harbor', 'Glacier', 'Maple Ridge', 'Silverline', 'Timber'];
const BRANDS_B = ['Bank', 'Motors', 'Brewing Co.', 'Telecom', 'Energy', 'Insurance', 'Grocers', 'Airlines', 'Credit Union', 'Hardware'];

/** Three sponsorship offers, better when the team is popular. AI teams sign the best one automatically. */
export function sponsorOffers(c: Career, teamId: string, autoSign = false) {
  const b = c.biz![teamId];
  const r = rngFor(c.seed, 'sponsor', c.season, teamId);
  b.offers = [0, 1, 2].map((i) => {
    const years = r.int(1, 4);
    const base = (2_000_000 + b.market * 1_500_000) * (0.6 + b.hype / 100) * r.range(0.8, 1.2);
    const perYear = Math.round((base * (1 - (years - 1) * 0.06)) / 50_000) * 50_000;
    return { id: `sp${c.season}-${teamId}-${i}`, name: `${r.pick(BRANDS_A)} ${r.pick(BRANDS_B)}`, perYear, years, end: c.season + years - 1, bonus: r.chance(0.5) ? Math.round(perYear * 0.25 / 50_000) * 50_000 : 0 };
  });
  if (autoSign || teamId !== c.userTeamId) {
    while (b.sponsors.length < 2 && b.offers.length) {
      const best = b.offers.sort((x, y) => y.perYear - x.perYear)[0];
      b.sponsors.push(best);
      b.offers = b.offers.filter((o) => o !== best);
    }
  }
}

export function signSponsor(c: Career, id: string): string | null {
  const b = c.biz![c.userTeamId];
  const o = b.offers.find((x) => x.id === id);
  if (!o) return 'That offer is gone.';
  if (b.sponsors.length >= 3) return 'You can carry 3 main sponsors at a time.';
  b.sponsors.push(o);
  b.offers = b.offers.filter((x) => x !== o);
  note(c, 'info', `Sponsor signed: ${o.name}`, `$${(o.perYear / 1e6).toFixed(2)}M a season for ${o.years} season${o.years > 1 ? 's' : ''}${o.bonus ? `, plus $${(o.bonus / 1e6).toFixed(2)}M if you make the playoffs` : ''}.`);
  c.revision++;
  return null;
}

export function setPrice(c: Career, price: number) {
  c.biz![c.userTeamId].price = Math.max(35, Math.min(300, Math.round(price)));
  c.revision++;
}

export function upgradeFacility(c: Career, k: FacKey): string | null {
  const b = c.biz![c.userTeamId];
  const lvl = b.fac[k];
  if (lvl >= 5) return 'Already top of the line.';
  const cost = upgradeCost(lvl);
  if (b.cash < cost) return `Not enough cash (needs $${(cost / 1e6).toFixed(0)}M).`;
  b.cash -= cost;
  b.fac[k] = lvl + 1;
  b.ledger.facilities += cost;
  note(c, 'action', `${FAC[k].label} upgraded`, `Now level ${lvl + 1}. ${FAC[k].effect}`);
  c.revision++;
  return null;
}

let rowCache: { key: string; rows: ReturnType<typeof computeStandings> } | null = null;

/** Fans who show up at this price (before capacity), for the price preview too. */
export function demand(c: Career, teamId: string, price = c.biz![teamId].price, playoff = false) {
  const b = c.biz![teamId];
  const key = `${c.season}-${c.day}-${c.phase}`;
  if (!rowCache || rowCache.key !== key) rowCache = { key, rows: computeStandings(c.games) };
  const row = rowCache.rows.get(teamId);
  const winPct = row && row.gp ? (row.w + row.otl * 0.5) / row.gp : 0.5;
  const fair = 60 + b.market * 22 + (b.hype - 50) * 1.2;
  const priceK = Math.pow(fair / price, 1.15);
  const base = b.capacity * (0.55 + b.hype / 160 + (winPct - 0.5) * 0.5) * (1 + (b.fac.arena - 3) * 0.03);
  return Math.round(base * priceK * (playoff ? 1.35 : 1));
}

/** Gate, spending and costs for one game (called after each NHL game). */
export function bookGame(c: Career, g: Game) {
  if (!c.biz) return;
  const playoff = g.kind === 'PO';
  for (const side of [g.home, g.away]) {
    const b = c.biz[side];
    const home = side === g.home;
    const l = b.ledger;
    const share = 1 / 84;
    if (!playoff) {
      l.media += Math.round(MEDIA_SHARE * share);
      l.sponsors += Math.round(b.sponsors.reduce((s, x) => s + x.perYear, 0) * share);
      l.payroll += Math.round(capSheet(c, side).payroll * share);
      l.staff += Math.round(Object.values(c.staff ?? {}).filter((s) => s.teamId === side).reduce((s, x) => s + x.salary, 0) * share);
      l.ops += Math.round((OPS + (b.fac.training + b.fac.medical + b.fac.arena) * 1_000_000) * share);
    }
    if (home) {
      const fans = Math.min(b.capacity, demand(c, side, b.price, playoff));
      const price = playoff ? Math.round(b.price * 1.6) : b.price;
      const gate = fans * price;
      const spend = fans * (28 + b.fac.arena * 4);
      const merch = Math.round(fans * (6 + b.hype * 0.12));
      if (playoff) l.playoffs += gate + spend + merch;
      else { l.gate += gate; l.concessions += spend; l.merch += merch; b.games++; b.fans += fans; }
      b.cash += gate + spend + merch;
    }
    // fan interest follows results
    const r = g.result!;
    const won = (home ? r.home > r.away : r.away > r.home);
    b.hype = Math.max(5, Math.min(100, b.hype + (won ? (playoff ? 1.2 : 0.45) : r.decided !== 'REG' ? -0.05 : -0.35) + (50 - b.hype) * 0.004 - Math.max(0, b.price - (60 + b.market * 22)) * 0.0015));
  }
}

/** Cash moves each day the books are settled (end of season) — simple: costs leave cash at season end. */
export function closeBooks(c: Career) {
  if (!c.biz) return;
  const table = leagueTable(computeStandings(c.games), c.games);
  for (const t of TEAMS) {
    const b = c.biz[t.id];
    const l = b.ledger;
    // playoff sponsor bonuses
    const made = c.series.some((s) => s.high === t.id || s.low === t.id);
    if (made) for (const s of b.sponsors) l.sponsors += s.bonus;
    if (t.id === c.userTeamId && c.staffOwed) { l.staff += c.staffOwed; c.staffOwed = 0; }
    b.cash += l.media + l.sponsors - l.payroll - l.staff - l.ops;
    const profit = revenue(l) - expenses(l);
    b.history.push({ season: c.season, revenue: revenue(l), expenses: expenses(l), profit, attendance: b.games ? Math.round(b.fans / b.games) : 0, hype: Math.round(b.hype), rank: table.findIndex((x) => x.teamId === t.id) + 1 });
    if (t.id === c.userTeamId) note(c, 'info', `${c.season}-${String(c.season + 1).slice(2)} business results`, `Revenue $${(revenue(l) / 1e6).toFixed(1)}M, costs $${(expenses(l) / 1e6).toFixed(1)}M: ${profit >= 0 ? 'profit' : 'loss'} of $${(Math.abs(profit) / 1e6).toFixed(1)}M. Average attendance ${b.games ? Math.round(b.fans / b.games).toLocaleString() : 0}.`);
  }
}

/** New season: fresh books, expired sponsors drop, new offers. */
export function newBusinessYear(c: Career) {
  if (!c.biz) return;
  for (const t of TEAMS) {
    const b = c.biz[t.id];
    b.ledger = emptyLedger();
    b.games = 0;
    b.fans = 0;
    b.sponsors = b.sponsors.filter((s) => s.end >= c.season);
    sponsorOffers(c, t.id);
  }
}

export const lastProfit = (b: Biz) => revenue(b.ledger) - expenses(b.ledger);
export type { Sponsor };
