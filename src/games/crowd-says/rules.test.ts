import { describe, expect, it } from 'vitest';
import { createGame, DEFAULT_SETTINGS, reduce, toDisplay, type Action, type Board, type Settings, type State } from './rules';

const mk = (id: string, prompt: string, answers: Array<[string, number]>): Board => ({
  id,
  prompt,
  answers: answers.map(([text, points]) => ({ text, points })),
});

const boards: Board[] = [
  mk('b1', 'Name a pet', [['Dog', 40], ['Cat', 30], ['Fish', 15], ['Bird', 10], ['Hamster', 5]]),
  mk('b2', 'Name a fruit', [['Apple', 35], ['Banana', 30], ['Orange', 20], ['Grape', 15]]),
  mk('b3', 'Name a color', [['Red', 40], ['Blue', 35], ['Green', 25]]),
  mk('b4', 'Name a sport', [['Football', 50], ['Basketball', 30], ['Baseball', 20]]),
  mk('b5', 'Name a drink', [['Water', 50], ['Coffee', 30], ['Tea', 20]]),
  mk('b6', 'Name a vegetable', [['Carrot', 50], ['Broccoli', 30], ['Corn', 20]]),
  mk('b7', 'Name a dessert', [['Cake', 50], ['Ice cream', 30], ['Pie', 20]]),
  mk('b8', 'Name a vehicle', [['Car', 50], ['Bus', 30], ['Bike', 20]]),
  mk('b9', 'Name a shape', [['Circle', 50], ['Square', 30], ['Triangle', 20]]),
  mk('b10', 'Name a season', [['Summer', 50], ['Winter', 30], ['Spring', 20]]),
];

function game(settings: Partial<Settings> = {}, bs = boards): State {
  return createGame({ settings: { ...DEFAULT_SETTINGS, ...settings }, teams: { A: 'Aces', B: 'Bees' }, boards: bs });
}
function run(s: State, ...actions: Action[]): State {
  return actions.reduce(reduce, s);
}
const g = (text: string): Action => ({ type: 'guess', text, now: 0 });

describe('face-off', () => {
  it('tap race: #1 answer wins control immediately', () => {
    const s = run(game(), { type: 'start', now: 0 }, { type: 'buzz', team: 'B', now: 0 }, g('dog'));
    expect(s.phase).toEqual({ kind: 'playOrPass', winner: 'B' });
    expect(s.round!.bank).toBe(40);
  });

  it('tap race: higher-ranked answer of the two wins', () => {
    const s = run(game(), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('fish'), g('cat'));
    expect(s.phase).toEqual({ kind: 'playOrPass', winner: 'B' });
    expect(s.round!.bank).toBe(45);
  });

  it('both-answer mode: no buzz, teams alternate who goes first each round', () => {
    let s = run(game({ faceoff: 'both' }), { type: 'start', now: 0 });
    expect(s.phase).toMatchObject({ kind: 'faceoff', step: 'answer', order: ['A', 'B'] });
    s = run(s, g('bird'), g('hamster'));
    expect(s.phase).toEqual({ kind: 'playOrPass', winner: 'A' });
  });

  it('if neither team hits the board, the next pair tries', () => {
    const s = run(game(), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('zebra'), g('lion'));
    expect(s.phase).toMatchObject({ kind: 'faceoff', step: 'buzz', attempt: 2 });
  });

  it('repeating the answer the other team already got counts as a miss', () => {
    const s = run(game(), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('cat'), g('cat'));
    expect(s.phase).toEqual({ kind: 'playOrPass', winner: 'A' });
  });
});

describe('main round', () => {
  const toPlay = (settings: Partial<Settings> = {}) =>
    run(game(settings), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('dog'), { type: 'choose', play: true, now: 0 });

  it('clearing the board wins the bank', () => {
    const s = run(toPlay(), g('cat'), g('fish'), g('bird'), g('hamster'));
    expect(s.phase).toMatchObject({ kind: 'roundResult', winner: 'A', points: 100, stolen: false });
    expect(s.scores).toEqual({ A: 100, B: 0 });
  });

  it('three strikes → steal; a correct steal takes the whole bank', () => {
    let s = run(toPlay(), g('cat'), g('x1'), g('x2'), g('x3'));
    expect(s.phase).toEqual({ kind: 'steal', team: 'B' });
    s = run(s, g('fish'));
    expect(s.phase).toMatchObject({ kind: 'roundResult', winner: 'B', stolen: true, points: 85 });
    expect(s.scores).toEqual({ A: 0, B: 85 });
  });

  it('a failed steal gives the bank to the controlling team', () => {
    const s = run(toPlay(), g('x1'), g('x2'), g('x3'), g('lizard'));
    expect(s.phase).toMatchObject({ kind: 'roundResult', winner: 'A', points: 40 });
  });

  it('pass gives control to the other team', () => {
    const s = run(game(), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('dog'), { type: 'choose', play: false, now: 0 });
    expect(s.phase).toEqual({ kind: 'play', team: 'B', strikes: 0 });
  });

  it('round multipliers apply (x1, x1, x2 …)', () => {
    let s = game({ multipliers: [1, 2] });
    s = run(s, { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('dog'), { type: 'choose', play: true, now: 0 }, g('x'), g('x'), g('x'), g('x'), { type: 'nextRound', now: 0 });
    expect(s.round!.multiplier).toBe(2);
    s = run(s, { type: 'buzz', team: 'A', now: 0 }, g('apple'));
    expect(s.round!.bank).toBe(70);
  });
});

describe('disputes (no-host)', () => {
  const custom = [mk('p', 'Name something at a party', [['Party hats', 40], ['Cake', 30], ['Balloons', 30]]), ...boards];
  const start = () =>
    run(game({}, custom), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('cake'), g('zzz'), { type: 'choose', play: true, now: 0 });

  it('both teams agreeing turns a close miss into a hit', () => {
    let s = run(start(), g('birthday hat'));
    expect(s.phase).toMatchObject({ kind: 'play', strikes: 1 });
    expect(toDisplay(s).canDispute).toBe('A');
    s = reduce(s, { type: 'dispute', now: 0 });
    expect(s.phase).toMatchObject({ kind: 'play', strikes: 0 });
    expect(s.round!.revealed[0]).toBe(true);
    expect(s.event!.kind).toBe('disputeOk');
  });

  it('a dispute with nothing close fails and the strike stands', () => {
    let s = run(start(), g('spaceship'));
    s = reduce(s, { type: 'dispute', now: 0 });
    expect(s.phase).toMatchObject({ kind: 'play', strikes: 1 });
    expect(s.event!.kind).toBe('disputeFail');
  });

  it('only one dispute per team per round', () => {
    let s = run(start(), g('spaceship'), { type: 'dispute', now: 0 }, g('birthday hat'));
    expect(toDisplay(s).canDispute).toBeNull();
    expect(reduce(s, { type: 'dispute', now: 0 })).toBe(s);
  });

  it('a dispute can undo a 3rd strike (back to play, not steal)', () => {
    let s = run(start(), g('x1'), g('x2'), g('birthday hat'));
    expect(s.phase.kind).toBe('steal');
    s = reduce(s, { type: 'dispute', now: 0 });
    expect(s.phase).toMatchObject({ kind: 'play', strikes: 2 });
  });

  it('timeouts cannot be disputed', () => {
    const s = run(start(), { type: 'miss', now: 0 });
    expect(toDisplay(s).canDispute).toBeNull();
  });

  it('hosted mode has no disputes', () => {
    const s = run(game({ mode: 'hosted' }, custom), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('cake'), { type: 'choose', play: true, now: 0 }, g('birthday hat'));
    expect(reduce(s, { type: 'dispute', now: 0 })).toBe(s);
  });
});

describe('fairness: the TV/controller never sees unrevealed answers', () => {
  it('no answer text leaks before it is revealed', () => {
    let s = run(game(), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 });
    const view = JSON.stringify(toDisplay(s));
    for (const a of boards[0].answers) expect(view).not.toContain(a.text);
    s = reduce(s, g('cat'));
    const v2 = JSON.stringify(toDisplay(s));
    expect(v2).toContain('Cat');
    expect(v2).not.toContain('Dog');
    expect(v2).not.toContain('"before"');
  });

  it('everything is shown once the round is over', () => {
    const s = run(game(), { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('dog'), { type: 'choose', play: true, now: 0 }, g('x'), g('x'), g('x'), g('x'));
    const slots = toDisplay(s).round!.slots;
    expect(slots.every((x) => x.text)).toBe(true);
    expect(slots.filter((x) => x.missed).map((x) => x.text)).toEqual(['Cat', 'Fish', 'Bird', 'Hamster']);
  });
});

describe('ending the game', () => {
  it('rounds mode ends after N rounds and goes to the finale for the leader', () => {
    let s = game({ end: { kind: 'rounds', rounds: 1 } });
    s = run(s, { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('dog'), { type: 'choose', play: true, now: 0 }, g('x'), g('x'), g('x'), g('x'), { type: 'nextRound', now: 0 });
    expect(s.phase).toMatchObject({ kind: 'finale', team: 'A', player: 1, step: 'intro' });
  });

  it('a tie at the end plays another round', () => {
    let s = game({ end: { kind: 'rounds', rounds: 1 } });
    s = run(s, { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('zebra'), g('lion'));
    s = { ...s, phase: { kind: 'roundResult', winner: 'A', points: 0, stolen: false } };
    s = reduce(s, { type: 'nextRound', now: 0 });
    expect(s.phase.kind).toBe('faceoff');
    expect(s.round!.number).toBe(2);
  });

  it('without the finale, the game ends with a winner', () => {
    let s = game({ end: { kind: 'target', target: 50 }, finale: false });
    s = run(s, { type: 'start', now: 0 }, { type: 'buzz', team: 'B', now: 0 }, g('dog'), { type: 'choose', play: true, now: 0 }, g('cat'), { type: 'miss', now: 0 }, { type: 'miss', now: 0 }, { type: 'miss', now: 0 }, { type: 'miss', now: 0 }, { type: 'nextRound', now: 0 });
    expect(s.phase).toEqual({ kind: 'gameOver', winner: 'B', finaleWon: null });
  });
});

describe('lightning finale', () => {
  const toFinale = () => {
    let s = game({ end: { kind: 'rounds', rounds: 1 }, finaleTarget: 150 });
    s = run(s, { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('dog'), { type: 'choose', play: true, now: 0 }, g('x'), g('x'), g('x'), g('x'), { type: 'nextRound', now: 0 });
    return s;
  };

  it('player 2 cannot repeat player 1, and player 1 answers stay hidden on the TV', () => {
    let s = run(toFinale(), { type: 'finaleStart', now: 0 });
    // finale boards are b2..b6: fruit, color, sport, drink, vegetable
    s = run(s, ...['apple', 'red', 'football', 'water', 'carrot'].map((t) => ({ type: 'finaleAnswer', text: t, now: 0 }) as Action));
    expect(s.phase).toMatchObject({ step: 'reveal', revealCount: 0 });
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'finaleReveal' });
    const shown = toDisplay(s);
    expect(shown.phase.kind === 'finale' && shown.phase.total).toBe(225);
    // 225 ≥ 150 → champion right after player 1
    s = reduce(s, { type: 'finaleReveal' });
    expect(s.event!.kind).toBe('champion');
  });

  it('duplicates are rejected and P1 answers are hidden during P2', () => {
    let s = game({ end: { kind: 'rounds', rounds: 1 }, finaleTarget: 1000 });
    s = run(s, { type: 'start', now: 0 }, { type: 'buzz', team: 'A', now: 0 }, g('dog'), { type: 'choose', play: true, now: 0 }, g('x'), g('x'), g('x'), g('x'), { type: 'nextRound', now: 0 });
    s = run(s, { type: 'finaleStart', now: 0 }, { type: 'finaleAnswer', text: 'banana', now: 0 }, { type: 'finaleTimeUp' });
    for (let i = 0; i < 6; i++) s = reduce(s, { type: 'finaleReveal' });
    expect(s.phase).toMatchObject({ player: 2, step: 'intro' });
    s = run(s, { type: 'finaleStart', now: 0 });
    const tv = JSON.stringify(toDisplay(s));
    expect(tv).not.toContain('banana');
    const total = toDisplay(s).phase;
    expect(total.kind === 'finale' && total.total).toBe(30);
    s = reduce(s, { type: 'finaleAnswer', text: 'bananas', now: 0 });
    expect(s.event!.kind).toBe('duplicate');
    expect(s.phase).toMatchObject({ q: 0 });
    s = reduce(s, { type: 'finaleAnswer', text: 'apple', now: 0 });
    expect(s.phase).toMatchObject({ q: 1 });
  });
});
