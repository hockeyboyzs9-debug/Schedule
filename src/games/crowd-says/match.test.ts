import { describe, expect, it } from 'vitest';
import { closestAnswer, matchAnswer, normalize, type Answer } from './match';

const party: Answer[] = [
  { text: 'Gift', points: 42, accept: ['present', 'presents', 'gifts'] },
  { text: 'Cake', points: 25, accept: ['birthday cake', 'cupcakes'] },
  { text: 'Balloons', points: 12 },
  { text: 'Ice cream', points: 8 },
  { text: 'Hot dogs', points: 5 },
  { text: 'Party hats', points: 4 },
];

describe('normalize', () => {
  it('drops articles, punctuation and plurals', () => {
    expect(normalize('The Balloons!')).toEqual(['balloon']);
    expect(normalize("Mom's car keys")).toEqual(['mom', 'car', 'key']);
  });
});

describe('matchAnswer', () => {
  const cases: Array<[string, number | null]> = [
    ['gift', 0],
    ['a present', 0],
    ['GIFTS', 0],
    ['cake', 1],
    ['cupcake', 1],
    ['balloon', 2],
    ['baloons', 2], // typo
    ['icecream', 3],
    ['ice-cream cone', 3],
    ['hot dog', 4],
    ['party hat', 5],
    ['hats', 5],
    ['pizza', null],
    ['', null],
    ['car', null],
  ];
  it.each(cases)('%s → %s', (guess, slot) => {
    expect(matchAnswer(guess, party)).toBe(slot);
  });

  it('does not match a short word that is only a small part of an answer', () => {
    expect(matchAnswer('car', [{ text: 'Car keys and wallet', points: 10 }])).toBeNull();
  });
});

describe('closestAnswer (disputes)', () => {
  it('finds a reasonably similar unrevealed answer', () => {
    expect(closestAnswer('birthday hat', party, () => true)).toBe(5);
  });
  it('refuses when nothing is close', () => {
    expect(closestAnswer('spaceship', party, () => true)).toBeNull();
  });
  it('skips slots that are not allowed', () => {
    expect(closestAnswer('cake', party, (i) => i !== 1)).not.toBe(1);
  });
});
