import { describe, expect, it } from 'vitest';
import { parsePack } from './parsePack';
import { buildPrompt } from './prompt';

const reply = `Sure! Here are your boards:

\`\`\`
PACK: Grandma's 80th | family
Q: Name something people bring to a birthday party
- Gift (present, presents, gifts) = 42
- Cake (birthday cake, cupcakes) = 25
- Balloons (balloon) = 12
- Card = 9

**Q: Name a reason grandma calls you**
1. To check in — 40
2. Birthday: 30 pts
3. Gossip = 20

Q: Too short
- Only one = 50
\`\`\`
Hope you enjoy!`;

describe('parsePack', () => {
  it('parses a typical Claude reply, with stray text and mixed formats', () => {
    const p = parsePack(reply);
    expect(p.title).toBe("Grandma's 80th");
    expect(p.audience).toBe('family');
    expect(p.boards).toHaveLength(2);
    expect(p.boards[0].answers[0]).toEqual({ text: 'Gift', points: 42, accept: ['present', 'presents', 'gifts'] });
    expect(p.boards[1].prompt).toBe('Name a reason grandma calls you');
    expect(p.boards[1].answers.map((a) => a.text)).toEqual(['To check in', 'Birthday', 'Gossip']);
    expect(p.problems[0]).toMatch(/Too short.*at least 3/);
  });

  it('fills missing points and scales totals over 100', () => {
    const p = parsePack('Q: Name a color\n- Red = 80\n- Blue = 80\n- Green');
    const pts = p.boards[0].answers.map((a) => a.points);
    expect(pts.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(101);
    expect(pts[0]).toBeGreaterThanOrEqual(pts[2]);
  });

  it('reads bar audience and JSON content packs', () => {
    expect(parsePack('PACK: Late night | bar\nQ: Name a drink\n- Beer = 50\n- Wine = 30\n- Water = 20').audience).toBe('bar');
    const json = JSON.stringify({
      title: 'J',
      audience: 'bar',
      items: [{ type: 'revealBoard', prompt: 'Name a pet', basis: 'writer-estimate', answers: [{ text: 'Dog', points: 50 }, { text: 'Cat', points: 30 }, { text: 'Fish', points: 20 }] }],
    });
    const p = parsePack(json);
    expect(p.boards).toHaveLength(1);
    expect(p.audience).toBe('bar');
  });

  it('explains when nothing could be read', () => {
    expect(parsePack('hello there').problems[0]).toMatch(/No questions found/);
  });

  it('the example inside the prompt itself parses', () => {
    const prompt = buildPrompt({ theme: 'Test', audience: 'family', count: 5 });
    const block = prompt.slice(prompt.indexOf('```'));
    const p = parsePack(block.replace('Q: <next question>\n- ...', ''));
    expect(p.boards).toHaveLength(1);
    expect(p.boards[0].answers).toHaveLength(6);
  });
});
