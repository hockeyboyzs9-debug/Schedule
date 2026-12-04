// Standalone scoreboard: run the TV scoreboard for ANY game (even ones not in the app).
import type { GameEvent } from '../../engine/types';

export type SbTeam = { id: string; name: string; score: number };
export type SbState = { title: string; teams: SbTeam[]; nextId: number; event: GameEvent | null };

export type SbAction =
  | { type: 'add'; id: string; delta: number }
  | { type: 'rename'; id: string; name: string }
  | { type: 'addTeam'; name: string }
  | { type: 'removeTeam'; id: string }
  | { type: 'title'; title: string }
  | { type: 'reset' };

export const MAX_TEAMS = 8;

export function createScoreboard(names: string[] = ['Team 1', 'Team 2']): SbState {
  return { title: 'Scoreboard', teams: names.map((name, i) => ({ id: `t${i + 1}`, name, score: 0 })), nextId: names.length + 1, event: null };
}

const ev = (s: SbState, kind: string, team?: string): GameEvent => ({ id: (s.event?.id ?? 0) + 1, kind, team });

export function reduceScoreboard(s: SbState, a: SbAction): SbState {
  switch (a.type) {
    case 'add':
      if (!s.teams.some((t) => t.id === a.id) || a.delta === 0) return s;
      return { ...s, teams: s.teams.map((t) => (t.id === a.id ? { ...t, score: t.score + a.delta } : t)), event: ev(s, a.delta > 0 ? 'up' : 'down', a.id) };
    case 'rename': {
      const name = a.name.trim().slice(0, 24);
      if (!name) return s;
      return { ...s, teams: s.teams.map((t) => (t.id === a.id ? { ...t, name } : t)) };
    }
    case 'addTeam':
      if (s.teams.length >= MAX_TEAMS) return s;
      return { ...s, teams: [...s.teams, { id: `t${s.nextId}`, name: a.name.trim() || `Team ${s.nextId}`, score: 0 }], nextId: s.nextId + 1 };
    case 'removeTeam':
      if (s.teams.length <= 1) return s;
      return { ...s, teams: s.teams.filter((t) => t.id !== a.id) };
    case 'title':
      return { ...s, title: a.title.trim().slice(0, 40) || 'Scoreboard' };
    case 'reset':
      return { ...s, teams: s.teams.map((t) => ({ ...t, score: 0 })), event: ev(s, 'reset') };
  }
}

/** Nothing secret on a scoreboard: the TV sees everything. */
export const scoreboardToDisplay = (s: SbState) => s;
