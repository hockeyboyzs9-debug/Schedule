// The prompt the user copies into Claude to get new boards back in a pasteable format.
// Keep docs/crowd-says-prompt.md in sync with this text.

export type PromptOptions = {
  theme: string;
  audience: 'bar' | 'family';
  count: number;
  notes?: string;
};

export function buildPrompt(o: PromptOptions): string {
  const audience =
    o.audience === 'bar'
      ? 'Adults at a bar or restaurant (21+). Playful and a little cheeky is great; nothing hateful, degrading or about real private people.'
      : 'All ages, including kids. Keep it clean, warm and easy to get into.';
  return `You are writing boards for "Crowd Says", a party game where two teams guess the most popular answers to a survey-style question ("Name something…", "Tell me a…").

Theme: ${o.theme || 'General fun'}
Audience: ${audience}
How many boards: ${o.count}
${o.notes ? `Extra notes: ${o.notes}\n` : ''}
Rules for each board:
- The question is short (under 15 words), starts like "Name something…", "Name a…" or "Tell me…", and has many possible answers.
- 5 to 8 answers, ranked by how many people out of 100 would say it (your best estimate). Points add up to 100 or less.
- The #1 answer should be fairly obvious; the bottom answers should still be gettable.
- After each answer, in parentheses, list other ways people might say it (synonyms, singular/plural, slang, common misspellings). Be generous: this is what the game uses to match what players say.
- Questions must be original (do not copy TV game shows). Avoid anything time-sensitive.

Reply with ONLY one code block in exactly this format, so it can be pasted into the game:

\`\`\`
PACK: <short pack name> | ${o.audience}
Q: Name something people bring to a birthday party
- Gift (present, presents, gifts, a gift card) = 42
- Cake (birthday cake, cupcakes) = 25
- Balloons (balloon) = 12
- Card (birthday card, greeting card) = 9
- Party hats (hat, hats) = 7
- Candles (candle) = 5

Q: <next question>
- ...
\`\`\``;
}
