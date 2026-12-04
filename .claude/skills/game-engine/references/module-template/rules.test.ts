import { describe, expect, it } from 'vitest';
import { reduce, toDisplay, type State } from './rules';

const base: State = {
  phase: { kind: 'lobby' },
  teams: [{ id: 'a', name: 'Team A' }, { id: 'b', name: 'Team B' }],
  scores: {},
  items: [
    { id: 'q1', type: 'qa', prompt: 'Q1?', answer: 'A1', source: 'https://example.org' },
    { id: 'q2', type: 'qa', prompt: 'Q2?', answer: 'A2', source: 'https://example.org' },
  ],
  settings: { timerSeconds: 30, pointsPerItem: 1 },
};

describe('template rules', () => {
  it('plays a full game', () => {
    let s = reduce(base, { type: 'start', now: 0 });
    expect(s.phase).toEqual({ kind: 'item', index: 0, endsAt: 30_000 });
    s = reduce(s, { type: 'reveal' });
    s = reduce(s, { type: 'award', teamId: 'a', delta: 1 });
    s = reduce(s, { type: 'next', now: 1 });
    s = reduce(s, { type: 'reveal' });
    s = reduce(s, { type: 'next', now: 2 });
    expect(s.phase.kind).toBe('finished');
    expect(s.scores).toEqual({ a: 1 });
  });

  it('never sends the answer to the TV before the reveal', () => {
    const s = reduce(base, { type: 'start', now: 0 });
    expect(JSON.stringify(toDisplay(s))).not.toContain('A1');
    expect(JSON.stringify(toDisplay(reduce(s, { type: 'reveal' })))).toContain('A1');
  });

  it('ignores actions that make no sense in the current phase', () => {
    expect(reduce(base, { type: 'reveal' })).toBe(base);
  });
});
