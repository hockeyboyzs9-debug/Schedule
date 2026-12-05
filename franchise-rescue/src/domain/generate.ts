// Generates a fictional league (placeholder until real roster data is built; DECISIONS D07).
import { NATIONS } from './names';
import { rngFor, type Rng } from './rng';
import { TEAMS } from './teams';
import { GOALIE_ATTRS, SKATER_ATTRS, type Attrs, type Player, type Pos, type Level } from './types';

type Archetype = { name: string; bias: Partial<Record<string, number>> };
const F_ARCH: Archetype[] = [
  { name: 'Sniper', bias: { shooting: 6, offIQ: 3, defIQ: -5, physical: -3, passing: -2 } },
  { name: 'Playmaker', bias: { passing: 7, offIQ: 4, handling: 3, shooting: -4, physical: -4 } },
  { name: 'Two-way', bias: { defIQ: 6, skating: 1, shooting: -2, offIQ: -1 } },
  { name: 'Power', bias: { physical: 8, shooting: 3, skating: -3, handling: -3, discipline: -4 } },
  { name: 'Speed', bias: { skating: 8, handling: 3, physical: -5, defIQ: -2 } },
  { name: 'Grinder', bias: { physical: 7, defIQ: 4, blocking: 4, shooting: -6, handling: -5, offIQ: -4 } },
];
const D_ARCH: Archetype[] = [
  { name: 'Offensive', bias: { offIQ: 7, passing: 6, shooting: 3, defIQ: -5, physical: -4, blocking: -4 } },
  { name: 'Defensive', bias: { defIQ: 5, blocking: 7, physical: 5, offIQ: -6, shooting: -4, handling: -4 } },
  { name: 'Two-way', bias: { skating: 2, defIQ: 2, passing: 2 } },
  { name: 'Physical', bias: { physical: 9, blocking: 3, skating: -4, handling: -4, discipline: -3 } },
];

function clamp(x: number) {
  return Math.max(20, Math.min(96, x));
}

export function makeAttrs(r: Rng, pos: Pos, target: number): Attrs {
  const a: Attrs = {};
  if (pos === 'G') {
    for (const k of GOALIE_ATTRS) a[k] = clamp(target + r.normal(0, 3));
    a.durability = clamp(r.normal(75, 10));
    return a;
  }
  const arch = r.pick(pos === 'D' ? D_ARCH : F_ARCH);
  for (const k of SKATER_ATTRS) a[k] = clamp(target + (arch.bias[k] ?? 0) + r.normal(0, 4.5));
  a.faceoffs = clamp(pos === 'C' ? target + r.normal(0, 6) : target - 18 + r.normal(0, 8));
  if (pos === 'D') a.blocking = clamp((a.blocking ?? target) + 6);
  else a.blocking = clamp((a.blocking ?? target) - 8);
  a.discipline = clamp(r.normal(68, 11) + (arch.bias.discipline ?? 0));
  a.endurance = clamp(r.normal(target - 4, 7));
  a.durability = clamp(r.normal(74, 11));
  return a;
}

export function round1(a: Attrs): Attrs {
  const o: Attrs = {};
  for (const k in a) o[k as keyof Attrs] = Math.round((a[k as keyof Attrs] as number) * 10) / 10;
  return o;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Org depth chart slots with target overall before team strength. */
const SLOTS: Array<{ pos: Pos; level: Level; target: number; age: [number, number] }> = [
  // NHL forwards: 4 lines + extra
  ...(['C', 'LW', 'RW'] as Pos[]).flatMap((pos) => [
    { pos, level: 'NHL' as Level, target: 84, age: [22, 31] as [number, number] },
    { pos, level: 'NHL' as Level, target: 78, age: [21, 32] as [number, number] },
    { pos, level: 'NHL' as Level, target: 73, age: [20, 33] as [number, number] },
    { pos, level: 'NHL' as Level, target: 68, age: [22, 35] as [number, number] },
  ]),
  { pos: 'C', level: 'NHL', target: 65, age: [22, 34] },
  { pos: 'RW', level: 'NHL', target: 64, age: [21, 34] },
  // NHL defence
  { pos: 'D', level: 'NHL', target: 83, age: [23, 32] },
  { pos: 'D', level: 'NHL', target: 79, age: [22, 33] },
  { pos: 'D', level: 'NHL', target: 75, age: [21, 33] },
  { pos: 'D', level: 'NHL', target: 72, age: [21, 34] },
  { pos: 'D', level: 'NHL', target: 69, age: [21, 35] },
  { pos: 'D', level: 'NHL', target: 67, age: [21, 35] },
  { pos: 'D', level: 'NHL', target: 64, age: [21, 34] },
  // NHL goalies
  { pos: 'G', level: 'NHL', target: 79, age: [24, 34] },
  { pos: 'G', level: 'NHL', target: 71, age: [22, 36] },
  // AHL reserves (enough for a full lineup)
  ...(['C', 'C', 'C', 'C', 'LW', 'LW', 'LW', 'LW', 'RW', 'RW', 'RW', 'RW', 'D', 'D', 'D', 'D', 'D', 'D'] as Pos[]).map((pos, i) => ({
    pos,
    level: 'AHL' as Level,
    target: 64 - (i % 4) * 2,
    age: [19, 28] as [number, number],
  })),
  { pos: 'G', level: 'AHL', target: 67, age: [20, 28] },
  { pos: 'G', level: 'AHL', target: 61, age: [19, 27] },
];

export function generatePlayers(seed: string, season: number): Record<string, Player> {
  const r = rngFor(seed, 'generate', season);
  const players: Record<string, Player> = {};
  const used = new Set<string>();
  let serial = 1;
  for (const team of TEAMS) {
    const strength = Math.max(-3, Math.min(3, r.normal(0, 1.4)));
    const numbers = new Set<number>();
    const lastNames = new Set<string>();
    for (const slot of SLOTS) {
      const nat = NATIONS[r.weighted(NATIONS.map((n) => n.weight))];
      let first = r.pick(nat.first), last = r.pick(nat.last);
      for (let tries = 0; (used.has(first + ' ' + last) || lastNames.has(last)) && tries < 40; tries++) {
        const n2 = NATIONS[r.weighted(NATIONS.map((n) => n.weight))];
        first = r.pick(n2.first);
        last = r.pick(n2.last);
      }
      used.add(first + ' ' + last);
      lastNames.add(last);
      const age = r.int(slot.age[0], slot.age[1]);
      const birth = `${season - age}-${pad(r.int(1, 12))}-${pad(r.int(1, 28))}`;
      let number = slot.pos === 'G' ? r.pick([1, 29, 30, 31, 33, 35, 37, 39, 40, 41, 50, 70, 72, 80]) : r.int(2, 98);
      while (numbers.has(number)) number = r.int(2, 98);
      numbers.add(number);
      // Younger players a bit lower, prime-age a bit higher.
      const ageAdj = age < 22 ? -2 : age > 33 ? -1.5 : 0;
      const target = slot.target + strength + ageAdj + r.normal(0, 2.2);
      const id = `p${String(serial++).padStart(5, '0')}`;
      players[id] = {
        id,
        first,
        last,
        pos: slot.pos,
        birth,
        nat: nat.code,
        shoots: r.chance(slot.pos === 'D' ? 0.62 : 0.6) ? 'L' : 'R',
        number,
        orgId: team.id,
        level: slot.level,
        attrs: round1(makeAttrs(r, slot.pos, target)),
        injury: null,
        contract: null,
      };
    }
  }
  return players;
}
