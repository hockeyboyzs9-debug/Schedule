// Lines, pairs, goalies and special-teams units; auto-builder and validation.
import { attr, defOf, goalieOf, offOf, ovr } from './ratings';
import type { Career, Lineup, Player } from './types';

export const NHL_ROSTER_MAX = 23; // active roster limit (unverified, RULES_REGISTER R-ROSTER-1)

export function orgPlayers(c: Career, teamId: string, level?: 'NHL' | 'AHL'): Player[] {
  return Object.values(c.players).filter((p) => p.orgId === teamId && (!level || p.level === level));
}

const healthy = (p: Player) => !p.injury;

/** Build the best lines from a pool (prefers natural positions, fills from any forward). */
export function autoLineup(pool: Player[], prev?: Lineup): Lineup {
  const avail = pool.filter(healthy);
  const fwds = avail.filter((p) => p.pos === 'C' || p.pos === 'LW' || p.pos === 'RW').sort((a, b) => ovr(b) - ovr(a));
  const ds = avail.filter((p) => p.pos === 'D').sort((a, b) => ovr(b) - ovr(a));
  const gs = avail.filter((p) => p.pos === 'G').sort((a, b) => goalieOf(b) - goalieOf(a));
  const used = new Set<string>();
  const take = (want: string, list: Player[]) => {
    const exact = list.find((p) => !used.has(p.id) && p.pos === want);
    const any = exact ?? list.find((p) => !used.has(p.id));
    if (any) used.add(any.id);
    return any?.id ?? '';
  };
  // Pick the 12 best forwards first, then place them by position line by line.
  const top12 = fwds.slice(0, 12);
  const fwd: string[][] = [];
  for (let l = 0; l < 4; l++) {
    const c = take('C', top12);
    const lw = take('LW', top12);
    const rw = take('RW', top12);
    fwd.push([lw, c, rw]);
  }
  // Backfill if fewer than 12 healthy among the best (use anyone left).
  for (const line of fwd) for (let i = 0; i < 3; i++) if (!line[i]) line[i] = take(['LW', 'C', 'RW'][i], fwds);
  const def: string[][] = [];
  const dl = ds.filter((p) => p.shoots === 'L');
  const dr = ds.filter((p) => p.shoots === 'R');
  for (let pr = 0; pr < 3; pr++) {
    const top = ds.find((p) => !used.has(p.id));
    let l = '', r = '';
    if (top) {
      used.add(top.id);
      if (top.shoots === 'L') { l = top.id; r = dr.find((p) => !used.has(p.id))?.id ?? ds.find((p) => !used.has(p.id))?.id ?? ''; }
      else { r = top.id; l = dl.find((p) => !used.has(p.id))?.id ?? ds.find((p) => !used.has(p.id))?.id ?? ''; }
      if (l) used.add(l);
      if (r) used.add(r);
    }
    def.push([l, r]);
  }
  const goalies = [gs[0]?.id ?? '', gs[1]?.id ?? ''];
  const byId = new Map(avail.map((p) => [p.id, p]));
  const dressedF = fwd.flat().filter(Boolean).map((id) => byId.get(id)!);
  const dressedD = def.flat().filter(Boolean).map((id) => byId.get(id)!);
  const ppF = [...dressedF].sort((a, b) => offOf(b) - offOf(a));
  const ppD = [...dressedD].sort((a, b) => offOf(b) + attr(b, 'passing') * 0.3 - offOf(a) - attr(a, 'passing') * 0.3);
  const pp = [
    [...ppF.slice(0, 4), ppD[0]].map((p) => p?.id ?? ''),
    [...ppF.slice(4, 7), ppD[1], ppD[2]].map((p) => p?.id ?? ''),
  ];
  const pkF = [...dressedF].sort((a, b) => defOf(b) - defOf(a));
  const pkD = [...dressedD].sort((a, b) => defOf(b) - defOf(a));
  const pk = [
    [pkF[0], pkF[1], pkD[0], pkD[1]].map((p) => p?.id ?? ''),
    [pkF[2], pkF[3], pkD[2], pkD[3]].map((p) => p?.id ?? ''),
  ];
  return { fwd, def, goalies, pp, pk, restStarterB2B: prev?.restStarterB2B ?? true };
}

export type LineupIssue = { level: 'error' | 'warn'; text: string };

export function dressedIds(l: Lineup): string[] {
  return [...l.fwd.flat(), ...l.def.flat(), ...l.goalies].filter(Boolean);
}

export function validateLineup(c: Career, teamId: string, l: Lineup): LineupIssue[] {
  const issues: LineupIssue[] = [];
  const ids = dressedIds(l);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) issues.push({ level: 'error', text: `${name(c, id)} is in the lineup twice.` });
    seen.add(id);
    const p = c.players[id];
    if (!p || p.orgId !== teamId || p.level !== 'NHL') issues.push({ level: 'error', text: `${p ? name(c, id) : 'A player'} is not on the NHL roster.` });
    else if (p.injury) issues.push({ level: 'error', text: `${name(c, id)} is injured (${p.injury.desc}).` });
  }
  const f = l.fwd.flat().filter(Boolean).length, d = l.def.flat().filter(Boolean).length, g = l.goalies.filter(Boolean).length;
  if (f < 12) issues.push({ level: 'error', text: `Only ${f} of 12 forward spots filled.` });
  if (d < 6) issues.push({ level: 'error', text: `Only ${d} of 6 defence spots filled.` });
  if (g < 2) issues.push({ level: 'error', text: `Need a starting goalie and a backup.` });
  for (const id of l.goalies) if (id && c.players[id]?.pos !== 'G') issues.push({ level: 'error', text: `${name(c, id)} is not a goalie.` });
  for (const id of [...l.fwd.flat(), ...l.def.flat()]) if (id && c.players[id]?.pos === 'G') issues.push({ level: 'error', text: `${name(c, id)} is a goalie in a skater spot.` });
  const dressed = new Set(ids);
  for (const unit of [...l.pp, ...l.pk]) for (const id of unit) if (id && !dressed.has(id)) issues.push({ level: 'warn', text: `${name(c, id)} is on a special-teams unit but not dressed.` });
  const nhl = orgPlayers(c, teamId, 'NHL').length;
  if (nhl > NHL_ROSTER_MAX) issues.push({ level: 'error', text: `NHL roster has ${nhl} players (limit ${NHL_ROSTER_MAX}). Send someone down.` });
  return issues;
}

export const name = (c: Career, id: string) => {
  const p = c.players[id];
  return p ? `${p.first[0]}. ${p.last}` : '—';
};
export const fullName = (p: Player) => `${p.first} ${p.last}`;

/** Lines usable by the engine: fills holes from healthy dressed/available players so a game can always be played. */
export function playableLineup(c: Career, teamId: string): Lineup {
  const l = c.lineups[teamId];
  const pool = orgPlayers(c, teamId, 'NHL');
  if (!l || validateLineup(c, teamId, l).some((i) => i.level === 'error')) return autoLineup(pool, l);
  // Clean special-team units of undressed players
  const dressed = new Set(dressedIds(l));
  const fix = (units: string[][], size: number) => {
    const auto = autoLineup(pool, l);
    const src = size === 5 ? auto.pp : auto.pk;
    return units.map((u, i) => (u.length === size && u.every((id) => dressed.has(id)) ? u : src[i]));
  };
  return { ...l, pp: fix(l.pp, 5), pk: fix(l.pk, 4) };
}
