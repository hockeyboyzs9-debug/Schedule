---
name: playtest-qa
description: Playtest and quality-check games in the studio before the user runs them live — simulate a full game across the iPhone host and TV display with Playwright, capture screenshots at phone (390×844) and TV (1920×1080) sizes, check pacing against the target length, and test edge cases (ties, undo, reconnects, long team names, short packs). Use this whenever a game, screen or theme is "done", before saying something works, when the user asks to see it, test it, or check it, or after fixing a bug they reported from a real game night.
---

# Playtest & QA

The user can't afford surprises in front of a full bar. "It compiles" isn't done. Done is: **a full simulated game ran on both screens, the screenshots look right, and the edge cases hold.**

## 1. Automated checks
- `npm test` (rules unit tests) and `npm run build` must pass.
- Validate every content pack against the schema (see `game-content-writer`).

## 2. Two-screen simulation
Use `scripts/playtest.mjs` as the starting point (copy it to `tests/playtest/<game>.mjs` and adapt the selectors and steps):
- Starts the dev server (or uses `BASE_URL`), opens the host as an **iPhone** (WebKit, `devices['iPhone 13']`) and the display at **1920×1080** (Chromium), in the same room.
- Steps through the whole game via host taps and screenshots **both screens at every phase** into `playtest-output/<game>/<NN>-<phase>-{host,tv}.png`.
- Asserts the TV never shows the answer before the reveal (searches the display's text for the answer).
- Times each phase with the game's default timer set to 3 seconds, so a whole game runs in about a minute.

## 3. Edge cases (each one is a quick scripted scenario)
- **Reconnect:** reload the display mid-question → it shows the same question and the correct remaining time.
- **Undo:** award the wrong team → Undo → scores are correct on both screens.
- **Ties** on the leaderboard and at the end of the game (tiebreaker flow).
- **Long team names** (30 characters, emoji) and **12 teams**: nothing overflows on the TV.
- **Short/empty content pack:** a friendly message, not a crash.
- **Slow device:** the display runs with a 4× CPU throttle; animations still look smooth.
- **Reduced motion:** the reveal still works.

## 4. Pacing check
Estimate real-world length: items × (read 15s + timer + reveal 20s + scoring 10s) + leaderboard/breaks. Compare with `manifest.minutes`. If it's off by more than 20%, tell the user and suggest trimming items or timers.

## 5. Report to the user
- Send the key screenshots (TV views especially) with `SendUserFile`: lobby, an item, a reveal, the leaderboard, the winner, plus the phone host for the same moments.
- A short pass/fail list for the edge cases, honest about anything flaky or untested.
- A **5-minute on-device checklist** for the user (it can't be automated from here): open the display link on the Fire TV in Silk, join, test the sound, test from the back of the room, lock/unlock the phone mid-game.

Use deviceScaleFactor 1 for screenshots only you look at and 2 for ones you send the user. When emulating the iPhone by device name, don't override the scale factor.
