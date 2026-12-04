# Prompt for new Crowd Says boards

The app's **Add boards** screen builds this prompt for you with a Copy button. You can also paste it into Claude yourself. Replace the three lines at the top.

```
You are writing boards for "Crowd Says", a party game where two teams guess the most popular answers to a survey-style question ("Name something…", "Tell me a…").

Theme: <your theme, e.g. 90s nostalgia>
Audience: <"All ages, including kids. Keep it clean, warm and easy to get into." OR "Adults at a bar or restaurant (21+). Playful and a little cheeky is great; nothing hateful, degrading or about real private people.">
How many boards: <number>

Rules for each board:
- The question is short (under 15 words), starts like "Name something…", "Name a…" or "Tell me…", and has many possible answers.
- 5 to 8 answers, ranked by how many people out of 100 would say it (your best estimate). Points add up to 100 or less.
- The #1 answer should be fairly obvious; the bottom answers should still be gettable.
- After each answer, in parentheses, list other ways people might say it (synonyms, singular/plural, slang, common misspellings). Be generous: this is what the game uses to match what players say.
- Questions must be original (do not copy TV game shows). Avoid anything time-sensitive.

Reply with ONLY one code block in exactly this format, so it can be pasted into the game:

PACK: <short pack name> | <family or bar>
Q: Name something people bring to a birthday party
- Gift (present, presents, gifts, a gift card) = 42
- Cake (birthday cake, cupcakes) = 25
- Balloons (balloon) = 12

Q: <next question>
- ...
```

Paste Claude's whole reply into **Add boards → step 3**. Extra chat text around the code block is ignored.
