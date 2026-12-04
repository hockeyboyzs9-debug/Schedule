import { describe, expect, it } from 'vitest';
import { createScoreboard, reduceScoreboard, MAX_TEAMS } from './rules';

describe('scoreboard', () => {
  it('adds, subtracts, renames and resets', () => {
    let s = createScoreboard();
    s = reduceScoreboard(s, { type: 'add', id: 't1', delta: 5 });
    s = reduceScoreboard(s, { type: 'add', id: 't2', delta: -1 });
    s = reduceScoreboard(s, { type: 'rename', id: 't1', name: '  Quizzly Bears  ' });
    expect(s.teams).toEqual([{ id: 't1', name: 'Quizzly Bears', score: 5 }, { id: 't2', name: 'Team 2', score: -1 }]);
    expect(reduceScoreboard(s, { type: 'reset' }).teams.every((t) => t.score === 0)).toBe(true);
  });
  it('caps teams and keeps at least one', () => {
    let s = createScoreboard(['Only']);
    expect(reduceScoreboard(s, { type: 'removeTeam', id: 't1' })).toBe(s);
    for (let i = 0; i < 20; i++) s = reduceScoreboard(s, { type: 'addTeam', name: '' });
    expect(s.teams).toHaveLength(MAX_TEAMS);
  });
});
