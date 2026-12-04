// Original host lines (no catchphrases from TV shows). Shown on the host phone only.
const LINES = {
  intro: {
    family: ['Welcome to Crowd Says! We asked the crowd, and now it’s your turn to think like everybody else.', 'Two teams, one goal: guess what most people said!'],
    bar: ['Welcome to Crowd Says — where being basic finally pays off!', 'We asked the crowd. Tonight we find out who here thinks like everyone else.'],
  },
  roundEnd: {
    family: ['Great round! Let’s see what else the crowd said…', 'Give it up for both teams!'],
    bar: ['That round was brought to you by group chat energy.', 'Drink if you would’ve said the last answer. Responsibly!'],
  },
} as const;

export function hostLine(kind: keyof typeof LINES, family: boolean): string {
  const list = LINES[kind][family ? 'family' : 'bar'];
  return list[Math.floor(Math.random() * list.length)];
}
