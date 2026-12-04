// Decides whether a spoken/typed guess matches a board answer.
// Goal: forgiving enough that real people's wording counts, strict enough that
// it's fair. Used by no-host mode (and by the host when they type a guess).

export type Answer = { text: string; points: number; accept?: string[] };

const STOPWORDS = new Set(['a', 'an', 'the', 'my', 'your', 'his', 'her', 'their', 'some', 'of', 'to', 'for', 'and', 'or', 'with', 'at', 'in', 'on', 'it', 'its']);

function stem(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(ches|shes|sses|xes|zes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
  return w;
}

export function normalize(s: string): string[] {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .map(stem);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

function ratio(a: string, b: string): number {
  if (!a.length && !b.length) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

/** 0..1 similarity between a guess and one acceptable wording. */
export function similarity(guess: string, candidate: string): number {
  const g = normalize(guess);
  const c = normalize(candidate);
  if (!g.length || !c.length) return 0;
  const gj = g.join('');
  const cj = c.join('');
  if (gj === cj) return 1; // also covers "ice cream" vs "icecream"
  // In English the last word is usually the key noun ("party HATS", "car KEYS").
  const headMatch = ratio(g[g.length - 1], c[c.length - 1]) >= 0.8;
  let best = ratio(gj, cj);
  // Different key nouns ("birthday hat" vs "birthday cake") shouldn't look alike just by spelling.
  if (!headMatch && (g.length > 1 || c.length > 1)) best = Math.min(best, 0.7);
  // Guess contains the whole answer ("a big fluffy dog" → "dog").
  if (c.every((w) => g.includes(w))) best = Math.max(best, 0.9);
  // Guess is part of a longer answer ("dogs" → "hot dogs", "hats" → "party hats"):
  // only if it includes the key noun or covers most of the answer.
  if (g.every((w) => c.includes(w)) && (g.includes(c[c.length - 1]) || gj.length / cj.length >= 0.6)) {
    best = Math.max(best, 0.85);
  }
  // Same key noun but different describing words: close, but not an automatic match
  // (only used to settle disputes).
  if (headMatch) best = Math.max(best, 0.78);
  // Word-level typo tolerance: every answer word has a close word in the guess.
  const wordsClose = c.every((cw) => g.some((gw) => cw.length >= 4 && ratio(gw, cw) >= 0.8));
  if (wordsClose) best = Math.max(best, 0.82);
  return best;
}

export function answerScore(guess: string, answer: Answer): number {
  return Math.max(...[answer.text, ...(answer.accept ?? [])].map((c) => similarity(guess, c)));
}

export const MATCH_THRESHOLD = 0.8;
export const DISPUTE_THRESHOLD = 0.5;

/** Best matching slot index, or null. Ties go to the higher-ranked (lower index) answer. */
export function matchAnswer(guess: string, answers: Answer[], threshold = MATCH_THRESHOLD): number | null {
  let best = -1;
  let bestScore = threshold - 1e-9;
  answers.forEach((a, i) => {
    const s = answerScore(guess, a);
    if (s > bestScore) {
      best = i;
      bestScore = s;
    }
  });
  return best >= 0 ? best : null;
}

/** Closest answer among `allowed` slots for a dispute, if it's at least somewhat similar. */
export function closestAnswer(guess: string, answers: Answer[], allowed: (i: number) => boolean): number | null {
  let best: number | null = null;
  let bestScore = DISPUTE_THRESHOLD - 1e-9;
  answers.forEach((a, i) => {
    if (!allowed(i)) return;
    const s = answerScore(guess, a);
    if (s > bestScore) {
      best = i;
      bestScore = s;
    }
  });
  return best;
}
