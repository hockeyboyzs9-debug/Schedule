import { describe, expect, it } from 'vitest';
import { BUILT_IN } from './packs';
import { matchAnswer } from './match';

// Content QA: every answer — and every alternate wording — must be matched to ITS OWN
// slot. Catches typos and wordings that collide with another answer on the same board.
describe('built-in packs', () => {
  for (const pack of BUILT_IN) {
    it(`${pack.title}: ${pack.boards.length} boards, every wording matches its own answer`, () => {
      expect(pack.boards.length).toBeGreaterThanOrEqual(40);
      const problems: string[] = [];
      for (const b of pack.boards) {
        b.answers.forEach((a, i) => {
          for (const w of [a.text, ...(a.accept ?? [])]) {
            const got = matchAnswer(w, b.answers);
            if (got !== i) problems.push(`"${b.prompt}": "${w}" → ${got === null ? 'no match' : `"${b.answers[got].text}"`} (expected "${a.text}")`);
          }
        });
      }
      expect(problems).toEqual([]);
    });
  }
});
