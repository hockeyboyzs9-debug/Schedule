// Template: a PURE reducer. No I/O, no Date.now(), no Math.random() in here:
// pass `now` and pre-shuffled content in through actions/initial state.
import type { ContentItem, Team } from '../../engine/types';

export type Phase =
  | { kind: 'lobby' }
  | { kind: 'item'; index: number; endsAt: number | null }
  | { kind: 'reveal'; index: number }
  | { kind: 'leaderboard' }
  | { kind: 'finished' };

export type State = {
  phase: Phase;
  teams: Team[];
  scores: Record<string, number>;
  items: ContentItem[];
  settings: { timerSeconds: number; pointsPerItem: number };
};

export type Action =
  | { type: 'start'; now: number }
  | { type: 'reveal' }
  | { type: 'award'; teamId: string; delta: number }
  | { type: 'next'; now: number }
  | { type: 'showLeaderboard' }
  | { type: 'end' };

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'start':
      return s.phase.kind === 'lobby' && s.items.length
        ? { ...s, phase: { kind: 'item', index: 0, endsAt: a.now + s.settings.timerSeconds * 1000 } }
        : s;
    case 'reveal':
      return s.phase.kind === 'item' ? { ...s, phase: { kind: 'reveal', index: s.phase.index } } : s;
    case 'award':
      return { ...s, scores: { ...s.scores, [a.teamId]: (s.scores[a.teamId] ?? 0) + a.delta } };
    case 'next': {
      if (s.phase.kind !== 'reveal' && s.phase.kind !== 'leaderboard') return s;
      const idx = s.phase.kind === 'reveal' ? s.phase.index + 1 : 0;
      return idx < s.items.length
        ? { ...s, phase: { kind: 'item', index: idx, endsAt: a.now + s.settings.timerSeconds * 1000 } }
        : { ...s, phase: { kind: 'finished' } };
    }
    case 'showLeaderboard':
      return { ...s, phase: { kind: 'leaderboard' } };
    case 'end':
      return { ...s, phase: { kind: 'finished' } };
  }
}

/** What the TV may see. Strip answers until the reveal phase. */
export function toDisplay(s: State) {
  const p = s.phase;
  const item = 'index' in p ? s.items[p.index] : undefined;
  return {
    phase: p,
    teams: s.teams,
    scores: s.scores,
    item: item && (p.kind === 'reveal' ? item : withoutAnswer(item)),
    total: s.items.length,
  };
}

function withoutAnswer(item: ContentItem) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { answer, accept, correct, funFact, hostNote, source, ...rest } = item as Record<string, unknown>;
  return rest;
}
