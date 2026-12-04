---
name: game-content-writer
description: Write engaging, audience-tailored content for live party/bar games and save it as schema-valid JSON content packs — trivia questions (Q&A, multiple choice, picture rounds, wager finales), survey/reveal-board answers, act/draw/describe prompts, challenge cards, categories and word lists. Use this whenever the user asks for questions, a round, a quiz, a theme night, prompts, challenges, a content pack, harder/easier/funnier questions, questions about a specific topic, venue or local area, or to check/fix existing questions — even if they just say "give me 10 movie questions".
---

# Game content writer

Content is what the room actually experiences. A great question makes a whole table argue, then groan or cheer at the reveal. A bad one (ambiguous, out-of-date, too obscure) makes the host look bad.

## Before writing, pin down
- **Game + item types** (see the schema): which game this pack is for.
- **Audience:** `bar` (adults; pop culture, nightlife, mild innuendo OK only if the user wants it, flagged `"spicy": true`) or `family` (all ages, clean, kid-gettable easy items).
- **Theme / tailoring:** venue, town, sports teams, decade, the crowd's age range, holiday. If the user named a venue or town, ask 1–2 questions about it (local landmarks, team, signature drink) for a "local legends" item or two. These land best.
- **Count and difficulty mix.** Default round: 10 items. Curve: 3 easy → 4 medium → 2 hard → 1 fun/"gettable" closer.

## Writing rules (why they matter)
1. **One defensible answer.** If a smart table could argue for a second answer, rewrite it or list it in `accept`. Arguments over marking kill the mood.
2. **Put the hook first.** "This 1990s cartoon dog…" lets people start thinking while the host is still reading.
3. **Short.** TV-readable in about 5 seconds: ≤ 20 words for the prompt, ≤ 4 words per multiple-choice option.
4. **Avoid facts that go stale** ("current", "latest", "most recent") unless dated: "As of 2026, …".
5. **Gettable or guessable.** Even hard questions should be reasonable to guess (numbers, "which of these"), not pure obscurity.
6. **Fun reveal.** Add a `funFact` the host can read after the answer. It's the cheapest delight in the whole game.
7. **Multiple choice:** plausible wrong options of the same type and length; vary the correct letter's position.
8. **Picture rounds:** write an `imageBrief` (what the image must show, with nothing that gives away the answer) and an `imageSource` plan: `generate` (AI; ask the user before spending credits) or `commons` (Wikimedia Commons URL + license + attribution). Never use random web images.
9. **Reveal boards:** 5–8 ranked answers with points. Since we have no real survey data, say so (`"basis": "writer-estimate"`) or base the list on a cited ranking (`basis: "source"`).
10. **Originality:** don't copy questions from published quiz books, sites or shows. Facts are fine; someone else's wording isn't.

## Fact-checking (required for anything factual)
- Verify each answer with WebSearch or Wikipedia (`en.wikipedia.org` is reachable from the shell) and put the URL in `source`.
- Can't verify it? Drop the item, or mark it `"verified": false` and tell the user.
- Double-check numbers, dates, "first/largest/only" claims, and anything about living people.

## Output
1. Save to `src/games/<game-id>/content/<pack-id>.json` (before the app exists: `content/<pack-id>.json` at the repo root).
2. Validate ("strict mode" warnings are harmless; look for `valid`):
   `npx -y -p ajv-cli@5 -p ajv-formats ajv validate --spec=draft2020 -c ajv-formats -s .claude/skills/game-content-writer/references/content-pack.schema.json -d <file>`
3. In chat, show a compact table (prompt → answer → difficulty) so the user can skim and veto items, and say which items weren't verified.

See `references/examples.md` for good/bad examples and bar vs family tone, and `references/sample-pack.json` for a full valid pack.
