---
name: game-design
description: Design original, fun games for live audiences in bars, restaurants and parties, played with a host phone and a TV display — any genre, not just trivia (board-reveal finales, challenge wheels, act/draw/describe, bingo-style, voting/brackets, hidden-role, word games, minute challenges, team relays). Use this whenever the user wants a new game, game ideas, a twist on an existing game, a round format, scoring rules, a finale, a theme night, to make a game "more fun/engaging/fair", to tune for bar vs family crowds, or a host script. Produces a short pitch for approval before any content or code is written.
---

# Game design

Goal: games that work in a **real, noisy room**, are run by **one host with a phone**, and are watched on **one TV**. Fun beats complexity every time.

## Room realities to design for
- **Attention is split.** People are eating, drinking and chatting. Every phase must be understandable from the TV in ~3 seconds: big prompt, big timer, obvious state.
- **Host bandwidth is low.** Under 3 taps per phase on the phone. Never make the host do maths. The engine scores.
- **Teams, not individuals,** for bars (4–6 per team is typical). Families can go individual or mixed teams.
- **Dead time kills energy.** Target a beat every 20–40 seconds: question, reveal, score change, joke, leaderboard.
- **Comebacks keep tables engaged.** Losing teams that check out leave the venue. Build in catch-up (wagers, double rounds, steals, jokers).
- **Version 1 is host-only.** Answers come from paper, shouting, raised hands or the host's judgment. Note how the game *would* use player phones later, but don't depend on it.

## Process
1. **Clarify** (only what you can't infer): audience (bar/family), group size, length, theme, venue quirks. Defaults: bar, 6–12 teams, 90 minutes.
2. **Research when useful:** use `game-research` for fresh formats or trends, and check `docs/ideas/` first.
3. **Pick mechanics** from `references/mechanics-library.md`. Combine 1 core loop + 1 tension device + 1 catch-up device.
4. **Originality check:** if it resembles a known game or TV show, change the name and look and at least one core mechanic. Never use their branding or catchphrases.
5. **Run feasibility-check** on anything needing hardware, player phones, audio or images.
6. **Write the pitch** (template below) and get the user's OK before content or code.
7. After approval, hand off: `game-content-writer` → `game-engine` → `visual-design` / `motion-and-sound` → `playtest-qa`.

## Pitch template
```
## <Game name> — <one-line hook>
Audience: bar | family | both   Players: …   Length: … min   Genre: …
The loop: <3–5 bullets: what happens each turn/round>
On the TV: <what the audience sees in each phase>
On the host phone: <the 2–3 buttons the host presses>
Scoring: <points, bonuses, catch-up device>
The big moment: <the reveal/finale that gets the room loud>
Content needed: <question packs, prompts, images… and how many>
Later with player phones: <what improves>
Risks: <anything from feasibility-check>
```

## Pacing defaults
- Bar trivia night: 5–6 rounds × 8–10 items, ~90 min including breaks; a leaderboard after every round; a wager finale.
- Party game: 20–40 min sessions, replayable, rules explained in 30 seconds on the TV.
- One item (question/prompt/challenge) ≈ 60–150 seconds including the reveal.
- Difficulty: start easy (everyone scores early), peak about two-thirds of the way through, end on something winnable.

## Host script
Each game gets short host lines per phase (intro, rules, between rounds, finale, outro), shown on the phone only. For bars, cheeky is fine. For families, keep it warm and inclusive. See `references/host-script-tips.md`.
