// Crowd Says — rules as a PURE reducer: (state, action) => state.
// No timers, randomness or I/O in here: the host screen passes `now` in and shuffles
// boards before the game starts. Everything the TV or a no-host controller is allowed
// to see goes through toDisplay(), which never includes unrevealed answer text.

import { closestAnswer, matchAnswer, type Answer } from './match';
import type { GameEvent } from '../../engine/types';

export type TeamId = 'A' | 'B';
export const other = (t: TeamId): TeamId => (t === 'A' ? 'B' : 'A');

export type Board = { id: string; prompt: string; answers: Answer[] };

export type Settings = {
  mode: 'hosted' | 'nohost';
  faceoff: 'tap' | 'both';
  end: { kind: 'target'; target: number } | { kind: 'rounds'; rounds: number };
  multipliers: number[];
  finale: boolean;
  finaleTarget: number;
  /** Seconds a team gets per guess in no-host mode (null = no timer). */
  guessSeconds: number | null;
  finaleSeconds: [number, number];
  /** Tone for host lines and defaults. */
  audience?: 'bar' | 'family';
};

export const DEFAULT_SETTINGS: Settings = {
  mode: 'nohost',
  faceoff: 'tap',
  end: { kind: 'target', target: 300 },
  multipliers: [1, 1, 2, 2, 3],
  finale: true,
  finaleTarget: 200,
  guessSeconds: 20,
  finaleSeconds: [20, 25],
};

export type RoundData = {
  number: number;
  board: Board;
  multiplier: number;
  revealed: boolean[];
  bank: number;
  /** Team that controls the board (after the face-off). */
  control: TeamId | null;
  disputesUsed: Record<TeamId, boolean>;
};

export type FaceoffPhase = {
  kind: 'faceoff';
  /** 'buzz' = waiting for the tap race; 'answer' = order[turn] is answering. */
  step: 'buzz' | 'answer';
  order: [TeamId, TeamId];
  turn: 0 | 1;
  results: [number | null | undefined, number | null | undefined];
  attempt: number;
};

export type FinaleAnswer = { text: string; slot: number | null; points: number };

export type FinalePhase = {
  kind: 'finale';
  team: TeamId;
  boards: Board[];
  player: 1 | 2;
  step: 'intro' | 'answering' | 'reveal' | 'done';
  q: number;
  answers: [FinaleAnswer[], FinaleAnswer[]];
  revealCount: number;
};

export type Phase =
  | { kind: 'lobby' }
  | FaceoffPhase
  | { kind: 'playOrPass'; winner: TeamId }
  | { kind: 'play'; team: TeamId; strikes: number }
  | { kind: 'steal'; team: TeamId }
  | { kind: 'roundResult'; winner: TeamId; points: number; stolen: boolean }
  | FinalePhase
  | { kind: 'gameOver'; winner: TeamId | null; finaleWon: boolean | null };

export type State = {
  settings: Settings;
  teams: Record<TeamId, string>;
  scores: Record<TeamId, number>;
  boards: Board[];
  nextBoard: number;
  round: RoundData | null;
  phase: Phase;
  /** Deadline for the current guess (epoch ms), or null. */
  endsAt: number | null;
  event: GameEvent | null;
  /** The state just before the last miss, so a dispute can undo it. Never sent to the TV. */
  lastMiss: { team: TeamId; guess: string; before: State } | null;
  /** Who started the previous face-off in 'both' mode (alternates each round). */
  starter: TeamId;
};

export type Action =
  | { type: 'start'; now: number }
  | { type: 'buzz'; team: TeamId; now: number }
  | { type: 'guess'; text: string; now: number }
  | { type: 'reveal'; slot: number; now: number } // hosted: host taps an answer
  | { type: 'miss'; now: number } // hosted: host taps ✗ (or the guess timer ran out)
  | { type: 'choose'; play: boolean; now: number }
  | { type: 'dispute'; now: number }
  | { type: 'nextRound'; now: number }
  | { type: 'finaleStart'; now: number }
  | { type: 'finaleAnswer'; text: string; now: number }
  | { type: 'finalePass'; now: number }
  | { type: 'finaleTimeUp' }
  | { type: 'finaleReveal' }
  | { type: 'finaleOverride'; player: 1 | 2; q: number; slot: number | null }
  | { type: 'finish' };

export function createGame(input: { settings: Settings; teams: Record<TeamId, string>; boards: Board[] }): State {
  return {
    settings: input.settings,
    teams: input.teams,
    scores: { A: 0, B: 0 },
    boards: input.boards.map(sortBoard),
    nextBoard: 0,
    round: null,
    phase: { kind: 'lobby' },
    endsAt: null,
    event: null,
    lastMiss: null,
    starter: 'B',
  };
}

export function sortBoard(b: Board): Board {
  return { ...b, answers: [...b.answers].sort((x, y) => y.points - x.points).slice(0, 8) };
}

// ---------- helpers ----------

function ev(s: State, kind: string, extra: Partial<GameEvent> = {}): GameEvent {
  return { id: (s.event?.id ?? 0) + 1, kind, ...extra };
}

function deadline(s: State, now: number): number | null {
  return s.settings.mode === 'nohost' && s.settings.guessSeconds ? now + s.settings.guessSeconds * 1000 : null;
}

function multiplierFor(s: State, n: number): number {
  const m = s.settings.multipliers;
  return m.length ? m[Math.min(n - 1, m.length - 1)] : 1;
}

function boardsLeft(s: State): number {
  return s.boards.length - s.nextBoard;
}

function startRound(s: State, now: number): State {
  if (boardsLeft(s) < 1) return endGame(s);
  const number = (s.round?.number ?? 0) + 1;
  const board = s.boards[s.nextBoard];
  const starter = other(s.starter);
  const faceoff: FaceoffPhase = {
    kind: 'faceoff',
    step: s.settings.faceoff === 'tap' ? 'buzz' : 'answer',
    order: [starter, other(starter)],
    turn: 0,
    results: [undefined, undefined],
    attempt: 1,
  };
  return {
    ...s,
    nextBoard: s.nextBoard + 1,
    starter,
    round: {
      number,
      board,
      multiplier: multiplierFor(s, number),
      revealed: board.answers.map(() => false),
      bank: 0,
      control: null,
      disputesUsed: { A: false, B: false },
    },
    phase: faceoff,
    endsAt: faceoff.step === 'answer' ? deadline(s, now) : null,
    lastMiss: null,
    event: ev(s, 'roundStart'),
  };
}

function revealSlot(s: State, slot: number): State {
  const r = s.round!;
  const revealed = r.revealed.slice();
  revealed[slot] = true;
  return { ...s, round: { ...r, revealed, bank: r.bank + r.board.answers[slot].points * r.multiplier } };
}

function endRound(s: State, winner: TeamId, stolen: boolean): State {
  const r = s.round!;
  return {
    ...s,
    scores: { ...s.scores, [winner]: s.scores[winner] + r.bank },
    phase: { kind: 'roundResult', winner, points: r.bank, stolen },
    endsAt: null,
    event: ev(s, stolen ? 'stealWin' : 'roundWin', { team: winner }),
  };
}

function leader(s: State): TeamId | null {
  if (s.scores.A === s.scores.B) return null;
  return s.scores.A > s.scores.B ? 'A' : 'B';
}

function gameShouldEnd(s: State): boolean {
  const e = s.settings.end;
  const reached = e.kind === 'target' ? Math.max(s.scores.A, s.scores.B) >= e.target : (s.round?.number ?? 0) >= e.rounds;
  // A tie at the end means one more (tiebreaker) round, if boards remain.
  return reached && (leader(s) !== null || boardsLeft(s) < 1);
}

function endGame(s: State): State {
  const winner = leader(s);
  if (winner && s.settings.finale && boardsLeft(s) >= 5) {
    const boards = s.boards.slice(s.nextBoard, s.nextBoard + 5);
    return {
      ...s,
      nextBoard: s.nextBoard + 5,
      phase: { kind: 'finale', team: winner, boards, player: 1, step: 'intro', q: 0, answers: [[], []], revealCount: 0 },
      endsAt: null,
      event: ev(s, 'finaleIntro', { team: winner }),
    };
  }
  return { ...s, phase: { kind: 'gameOver', winner, finaleWon: null }, endsAt: null, event: ev(s, 'gameOver', { team: winner ?? undefined }) };
}

/** Which slot a guess hits: guesses go through the matcher. */
function slotForGuess(s: State, text: string): number | null {
  return matchAnswer(text, s.round!.board.answers);
}

// ---------- face-off ----------

function faceoffResult(s: State, slot: number | null, now: number): State {
  const p = s.phase as FaceoffPhase;
  const answering = p.order[p.turn];
  let next: State = s;
  // An answer that's already up (the other team said it) counts as a miss.
  const hit = slot !== null && !s.round!.revealed[slot];
  if (hit) next = revealSlot(s, slot!);
  const results: FaceoffPhase['results'] = [...p.results] as FaceoffPhase['results'];
  results[p.turn] = hit ? slot : null;

  // #1 answer on the first try wins outright.
  if (p.turn === 0 && hit && slot === 0) return winFaceoff(next, answering, slot);

  if (p.turn === 0) {
    return {
      ...next,
      phase: { ...p, step: 'answer', turn: 1, results },
      endsAt: deadline(s, now),
      event: ev(s, hit ? 'reveal' : 'strike', { team: answering, slot: hit ? slot! : undefined }),
    };
  }

  const [a, b] = results;
  if (a == null && b == null) {
    // Nobody hit the board: next pair of players tries.
    return {
      ...next,
      phase: { ...p, step: s.settings.faceoff === 'tap' ? 'buzz' : 'answer', turn: 0, results: [undefined, undefined], attempt: p.attempt + 1 },
      endsAt: s.settings.faceoff === 'tap' ? null : deadline(s, now),
      event: ev(s, 'faceoffAgain'),
    };
  }
  const winnerIdx = b == null || (a != null && a < b) ? 0 : 1;
  return winFaceoff(next, p.order[winnerIdx], hit ? slot! : undefined);
}

function winFaceoff(s: State, winner: TeamId, slot?: number): State {
  return {
    ...s,
    phase: { kind: 'playOrPass', winner },
    endsAt: null,
    event: ev(s, 'faceoffWin', { team: winner, slot }),
  };
}

// ---------- main play ----------

function playResult(s: State, slot: number | null, guess: string, now: number): State {
  const p = s.phase as { kind: 'play'; team: TeamId; strikes: number };
  if (slot !== null && !s.round!.revealed[slot]) {
    const next = revealSlot(s, slot);
    if (next.round!.revealed.every(Boolean)) return endRound({ ...next, event: ev(s, 'reveal', { slot }) }, p.team, false);
    return { ...next, endsAt: deadline(s, now), lastMiss: null, event: ev(s, 'reveal', { team: p.team, slot }) };
  }
  const strikes = p.strikes + 1;
  // Timeouts / host ✗ have no wording to dispute.
  const missed = guess ? { team: p.team, guess, before: { ...s, lastMiss: null } } : null;
  if (strikes >= 3) {
    return {
      ...s,
      phase: { kind: 'steal', team: other(p.team) },
      endsAt: deadline(s, now),
      lastMiss: missed,
      event: ev(s, 'strike', { team: p.team, text: String(strikes) }),
    };
  }
  return { ...s, phase: { ...p, strikes }, endsAt: deadline(s, now), lastMiss: missed, event: ev(s, 'strike', { team: p.team, text: String(strikes) }) };
}

function stealResult(s: State, slot: number | null, guess: string): State {
  const p = s.phase as { kind: 'steal'; team: TeamId };
  if (slot !== null && !s.round!.revealed[slot]) {
    return { ...endRound(revealSlot(s, slot), p.team, true), lastMiss: null };
  }
  const ended = endRound(s, other(p.team), false);
  const missed = guess ? { team: p.team, guess, before: { ...s, lastMiss: null } } : null;
  return { ...ended, lastMiss: missed, event: ev(s, 'stealFail', { team: p.team }) };
}

// ---------- reducer ----------

export function reduce(s: State, a: Action): State {
  const p = s.phase;
  const hosted = s.settings.mode === 'hosted';

  switch (a.type) {
    case 'start':
      return p.kind === 'lobby' ? startRound(s, a.now) : s;

    case 'buzz':
      if (p.kind !== 'faceoff' || p.step !== 'buzz') return s;
      return {
        ...s,
        phase: { ...p, step: 'answer', order: [a.team, other(a.team)], turn: 0 },
        endsAt: deadline(s, a.now),
        event: ev(s, 'buzz', { team: a.team }),
      };

    case 'guess': {
      const text = a.text.trim();
      if (!text || !s.round) return s;
      if (p.kind === 'faceoff' && p.step === 'answer') return { ...faceoffResult(s, slotForGuess(s, text), a.now), lastMiss: null };
      if (p.kind === 'play') return playResult(s, slotForGuess(s, text), text, a.now);
      if (p.kind === 'steal') return stealResult(s, slotForGuess(s, text), text);
      return s;
    }

    case 'reveal': {
      if (!s.round || a.slot < 0 || a.slot >= s.round.board.answers.length) return s;
      if (p.kind === 'faceoff' && p.step === 'answer') return faceoffResult(s, a.slot, a.now);
      if (p.kind === 'play') return playResult(s, a.slot, '', a.now);
      if (p.kind === 'steal') return stealResult(s, a.slot, '');
      // After the round, the host can flip the leftover answers for the room (no points).
      if (p.kind === 'roundResult' && !s.round.revealed[a.slot]) {
        const revealed = s.round.revealed.slice();
        revealed[a.slot] = true;
        return { ...s, round: { ...s.round, revealed }, event: ev(s, 'flip', { slot: a.slot }) };
      }
      return s;
    }

    case 'miss':
      if (p.kind === 'faceoff' && p.step === 'answer') return { ...faceoffResult(s, null, a.now), lastMiss: null };
      if (p.kind === 'play') return playResult(s, null, '', a.now);
      if (p.kind === 'steal') return stealResult(s, null, '');
      return s;

    case 'choose': {
      if (p.kind !== 'playOrPass' || !s.round) return s;
      const team = a.play ? p.winner : other(p.winner);
      if (s.round.revealed.every(Boolean)) return endRound({ ...s, round: { ...s.round, control: team } }, team, false);
      return {
        ...s,
        round: { ...s.round, control: team },
        phase: { kind: 'play', team, strikes: 0 },
        endsAt: deadline(s, a.now),
        event: ev(s, a.play ? 'play' : 'pass', { team: p.winner }),
      };
    }

    case 'dispute': {
      // No-host only: both teams agreed the last missed guess should count.
      const m = s.lastMiss;
      if (hosted || !m || !s.round || s.round.disputesUsed[m.team]) return s;
      const before = m.before;
      const r = before.round!;
      const slot = closestAnswer(m.guess, r.board.answers, (i) => !r.revealed[i]);
      const used = { ...s.round.disputesUsed, [m.team]: true };
      if (slot === null) {
        return { ...s, round: { ...s.round, disputesUsed: used }, lastMiss: null, event: ev(s, 'disputeFail', { team: m.team }) };
      }
      const replay = before.phase.kind === 'steal' ? stealResult : null;
      const base: State = { ...before, round: { ...r, disputesUsed: used }, event: s.event };
      const after = replay ? replay(base, slot, m.guess) : playResult(base, slot, m.guess, a.now);
      return { ...after, lastMiss: null, event: ev(s, 'disputeOk', { team: m.team, slot }) };
    }

    case 'nextRound':
      if (p.kind !== 'roundResult') return s;
      return gameShouldEnd(s) ? endGame(s) : startRound(s, a.now);

    // ---------- finale ----------
    case 'finaleStart':
      if (p.kind !== 'finale' || p.step !== 'intro') return s;
      return {
        ...s,
        phase: { ...p, step: 'answering', q: 0 },
        endsAt: a.now + s.settings.finaleSeconds[p.player - 1] * 1000,
        event: ev(s, 'finaleClock'),
      };

    case 'finaleAnswer':
    case 'finalePass': {
      if (p.kind !== 'finale' || p.step !== 'answering') return s;
      const board = p.boards[p.q];
      const text = a.type === 'finaleAnswer' ? a.text.trim() : '';
      if (a.type === 'finaleAnswer' && !text) return s;
      const slot = text ? matchAnswer(text, board.answers) : null;
      // Player 2 can't repeat player 1's answer.
      if (p.player === 2 && text) {
        const p1 = p.answers[0][p.q];
        if (p1 && ((slot !== null && p1.slot === slot) || p1.text.toLowerCase() === text.toLowerCase())) {
          return { ...s, event: ev(s, 'duplicate') };
        }
      }
      const entry: FinaleAnswer = { text: text || '(pass)', slot, points: slot === null ? 0 : board.answers[slot].points };
      const answers = p.answers.map((list, i) => (i === p.player - 1 ? [...list, entry] : list)) as FinalePhase['answers'];
      const q = p.q + 1;
      if (q >= p.boards.length) return { ...s, phase: { ...p, answers, q, step: 'reveal', revealCount: 0 }, endsAt: null, event: ev(s, 'finaleTimeUp') };
      return { ...s, phase: { ...p, answers, q }, event: ev(s, 'finaleNext') };
    }

    case 'finaleTimeUp': {
      if (p.kind !== 'finale' || p.step !== 'answering') return s;
      const mine = p.answers[p.player - 1].slice();
      while (mine.length < p.boards.length) mine.push({ text: '(no answer)', slot: null, points: 0 });
      const answers = (p.player === 1 ? [mine, p.answers[1]] : [p.answers[0], mine]) as FinalePhase['answers'];
      return { ...s, phase: { ...p, answers, step: 'reveal', revealCount: 0 }, endsAt: null, event: ev(s, 'finaleTimeUp') };
    }

    case 'finaleReveal': {
      if (p.kind !== 'finale' || p.step !== 'reveal') return s;
      const list = p.answers[p.player - 1];
      if (p.revealCount < list.length) {
        const item = list[p.revealCount];
        return { ...s, phase: { ...p, revealCount: p.revealCount + 1 }, event: ev(s, item.slot === null ? 'finaleZero' : 'finalePoints', { slot: item.slot ?? undefined }) };
      }
      const total = finaleTotal(p);
      if (total >= s.settings.finaleTarget) {
        return { ...s, phase: { ...p, step: 'done' }, event: ev(s, 'champion', { team: p.team }) };
      }
      if (p.player === 1) {
        return { ...s, phase: { ...p, player: 2, step: 'intro', q: 0, revealCount: 0 }, event: ev(s, 'finaleIntro', { team: p.team }) };
      }
      return { ...s, phase: { ...p, step: 'done' }, event: ev(s, 'finaleFail', { team: p.team }) };
    }

    case 'finaleOverride': {
      // Hosted only: the host corrects a match during the reveal.
      if (!hosted || p.kind !== 'finale') return s;
      const list = p.answers[a.player - 1];
      if (!list[a.q]) return s;
      const board = p.boards[a.q];
      const fixed = { ...list[a.q], slot: a.slot, points: a.slot === null ? 0 : board.answers[a.slot]?.points ?? 0 };
      const answers = p.answers.map((l, i) => (i === a.player - 1 ? l.map((x, j) => (j === a.q ? fixed : x)) : l)) as FinalePhase['answers'];
      return { ...s, phase: { ...p, answers }, event: ev(s, 'finaleFix') };
    }

    case 'finish':
      if (p.kind === 'finale') {
        const won = finaleTotal(p) >= s.settings.finaleTarget;
        return { ...s, phase: { kind: 'gameOver', winner: p.team, finaleWon: won }, endsAt: null, event: ev(s, 'gameOver', { team: p.team }) };
      }
      if (p.kind === 'gameOver') return s;
      return endGameNow(s);
  }
}

function endGameNow(s: State): State {
  const winner = leader(s);
  return { ...s, phase: { kind: 'gameOver', winner, finaleWon: null }, endsAt: null, event: ev(s, 'gameOver', { team: winner ?? undefined }) };
}

export function finaleTotal(p: FinalePhase): number {
  return [...p.answers[0], ...p.answers[1]].reduce((t, x) => t + x.points, 0);
}

// ---------- what the TV (and a no-host controller) may see ----------

export type SlotView = { rank: number; revealed: boolean; text?: string; points?: number; missed?: boolean };

export type DisplayView = {
  teams: Record<TeamId, string>;
  scores: Record<TeamId, number>;
  settings: Pick<Settings, 'mode' | 'faceoff' | 'finaleTarget' | 'end' | 'guessSeconds' | 'finaleSeconds'>;
  phase: Exclude<Phase, FinalePhase> | DisplayFinale;
  round: null | {
    number: number;
    multiplier: number;
    prompt: string;
    bank: number;
    control: TeamId | null;
    slots: SlotView[];
    disputesUsed: Record<TeamId, boolean>;
  };
  endsAt: number | null;
  event: GameEvent | null;
  /** In no-host mode a dispute is possible right now (only says WHO missed, never answers). */
  canDispute: TeamId | null;
  boardsLeft: number;
};

export type DisplayFinale = {
  kind: 'finale';
  team: TeamId;
  player: 1 | 2;
  step: FinalePhase['step'];
  q: number;
  prompts: string[] | null;
  /** Revealed rows only. Player 1's answers are hidden while player 2 plays. */
  rows: [Array<{ text: string; points: number } | null>, Array<{ text: string; points: number } | null>];
  total: number;
  target: number;
};

export function toDisplay(s: State): DisplayView {
  const r = s.round;
  const over = s.phase.kind === 'roundResult';
  let phase: DisplayView['phase'];
  if (s.phase.kind === 'finale') {
    const p = s.phase;
    const shown = (player: 1 | 2, i: number): boolean => {
      if (!p.answers[player - 1][i]) return false;
      if (player === p.player) return p.step === 'done' || (p.step === 'reveal' && i < p.revealCount);
      // Player 1's answers while player 2 is up: hidden until player 2's reveal.
      return player === 1 && (p.step === 'reveal' || p.step === 'done');
    };
    const rows = ([1, 2] as const).map((pl) =>
      p.boards.map((_, i) => (shown(pl, i) ? { text: p.answers[pl - 1][i].text, points: p.answers[pl - 1][i].points } : null)),
    ) as DisplayFinale['rows'];
    // The running total includes player 1's points even while their answers are hidden.
    const p1Total = p.player === 2 ? p.answers[0].reduce((t, x) => t + x.points, 0) : rows[0].reduce((t, x) => t + (x?.points ?? 0), 0);
    const total = p1Total + (p.player === 2 ? rows[1].reduce((t, x) => t + (x?.points ?? 0), 0) : 0);
    phase = {
      kind: 'finale',
      team: p.team,
      player: p.player,
      step: p.step,
      q: p.q,
      // Prompts are safe to show: they're the questions, not the answers.
      prompts: p.boards.map((b) => b.prompt),
      rows,
      total,
      target: s.settings.finaleTarget,
    };
  } else {
    phase = s.phase;
  }
  return {
    teams: s.teams,
    scores: s.scores,
    settings: { mode: s.settings.mode, faceoff: s.settings.faceoff, finaleTarget: s.settings.finaleTarget, end: s.settings.end, guessSeconds: s.settings.guessSeconds, finaleSeconds: s.settings.finaleSeconds },
    phase,
    round: r && {
      number: r.number,
      multiplier: r.multiplier,
      prompt: r.board.prompt,
      bank: r.bank,
      control: r.control,
      disputesUsed: r.disputesUsed,
      slots: r.board.answers.map((ans, i) =>
        r.revealed[i] || over
          ? { rank: i + 1, revealed: r.revealed[i], text: ans.text, points: ans.points, missed: !r.revealed[i] }
          : { rank: i + 1, revealed: false },
      ),
    },
    endsAt: s.endsAt,
    event: s.event,
    canDispute: s.settings.mode === 'nohost' && s.lastMiss && r && !r.disputesUsed[s.lastMiss.team] ? s.lastMiss.team : null,
    boardsLeft: boardsLeft(s),
  };
}
