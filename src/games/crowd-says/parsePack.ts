// Turns whatever the user pastes back from Claude into boards. Forgiving on purpose:
// people copy from a phone, so stray text, bullets, emoji, missing points and
// JSON packs are all handled. Problems are reported per board, never as a crash.

import type { Board } from './rules';

export type ParsedPack = {
  title: string;
  audience: 'bar' | 'family';
  boards: Board[];
  problems: string[];
};

const MAX_ANSWERS = 8;

export function parsePack(input: string, fallbackTitle = 'My boards'): ParsedPack {
  const text = input.replace(/\r/g, '').trim();
  const json = tryJson(text);
  if (json) return json;

  let title = fallbackTitle;
  let audience: 'bar' | 'family' = 'family';
  const problems: string[] = [];
  const raw: Array<{ prompt: string; lines: string[] }> = [];

  for (const line0 of text.split('\n')) {
    const line = line0.replace(/^[\s>*`]+/, '').replace(/\*\*/g, '').trim();
    if (!line || line.startsWith('```')) continue;
    const pack = line.match(/^pack\s*[:\-]\s*(.+)$/i);
    if (pack) {
      const [t, a] = pack[1].split('|').map((x) => x.trim());
      if (t) title = t;
      if (a && /bar|adult/i.test(a)) audience = 'bar';
      continue;
    }
    const q = line.match(/^(?:q(?:uestion)?\s*\d*\s*[:.)\-]|\d+\s*[.)]\s*q\s*[:.)\-])\s*(.+)$/i);
    if (q) {
      raw.push({ prompt: q[1].trim(), lines: [] });
      continue;
    }
    if (raw.length && /^([-–•·+]|\d+[.)])\s*/.test(line)) {
      raw[raw.length - 1].lines.push(line.replace(/^([-–•·+]|\d+[.)])\s*/, ''));
    }
  }

  const boards: Board[] = [];
  raw.forEach((r, i) => {
    const answers = r.lines.map(parseAnswerLine).filter((a): a is NonNullable<typeof a> => !!a);
    const label = `Board ${i + 1} ("${r.prompt.slice(0, 40)}")`;
    if (answers.length < 3) {
      problems.push(`${label}: needs at least 3 answers, found ${answers.length}. Skipped.`);
      return;
    }
    if (answers.length > MAX_ANSWERS) problems.push(`${label}: only the top ${MAX_ANSWERS} answers are used.`);
    boards.push(finishBoard(`u${i + 1}`, r.prompt, answers));
  });

  if (!raw.length) problems.push('No questions found. Each board should start with a line like "Q: Name something…".');
  return { title, audience, boards, problems };
}

function parseAnswerLine(line: string): { text: string; points: number | null; accept: string[] } | null {
  // "Gift (present, presents) = 42"  |  "Gift — 42"  |  "Gift: 42 pts"  |  "Gift"
  const m = line.match(/^(.*?)(?:\s*[=:–—-]\s*|\s+)(\d{1,3})\s*(?:pts?|points?)?\s*$/i);
  let body = (m ? m[1] : line).trim();
  const points = m ? Number(m[2]) : null;
  let accept: string[] = [];
  const paren = body.match(/^(.*?)\s*[([]([^)\]]*)[)\]]\s*$/);
  if (paren) {
    body = paren[1].trim();
    accept = paren[2].split(/[,/;]|\bor\b/).map((x) => x.trim()).filter(Boolean);
  }
  body = body.replace(/[=:–—-]+$/, '').trim();
  return body ? { text: body, points, accept } : null;
}

function finishBoard(id: string, prompt: string, answers: Array<{ text: string; points: number | null; accept: string[] }>): Board {
  // Missing points get a descending default; totals over 100 are scaled down.
  const filled = answers.map((a, i) => ({ ...a, points: a.points && a.points > 0 ? a.points : Math.max(2, 40 - i * 7) }));
  const sum = filled.reduce((t, a) => t + a.points, 0);
  const scale = sum > 100 ? 100 / sum : 1;
  const sorted = filled
    .map((a) => ({ text: a.text, points: Math.max(1, Math.round(a.points * scale)), ...(a.accept.length ? { accept: a.accept } : {}) }))
    .sort((x, y) => y.points - x.points)
    .slice(0, MAX_ANSWERS);
  return { id, prompt: prompt.replace(/\s+/g, ' '), answers: sorted };
}

function tryJson(text: string): ParsedPack | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1)) as {
      title?: string;
      audience?: string;
      items?: Array<{ type?: string; prompt?: string; answers?: Array<{ text: string; points?: number; accept?: string[] }> }>;
    };
    if (!Array.isArray(data.items)) return null;
    const problems: string[] = [];
    const boards: Board[] = [];
    data.items.forEach((it, i) => {
      if (it.type && it.type !== 'revealBoard') return;
      const answers = (it.answers ?? []).filter((a) => a && a.text);
      if (!it.prompt || answers.length < 3) {
        problems.push(`Board ${i + 1}: needs a prompt and at least 3 answers. Skipped.`);
        return;
      }
      boards.push(finishBoard(`u${i + 1}`, it.prompt, answers.map((a) => ({ text: a.text, points: a.points ?? null, accept: a.accept ?? [] }))));
    });
    return { title: data.title ?? 'My boards', audience: data.audience === 'bar' ? 'bar' : 'family', boards, problems };
  } catch {
    return null;
  }
}
