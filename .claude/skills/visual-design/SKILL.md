---
name: visual-design
description: Make the game studio's screens look polished and readable — the full-screen TV display (scoreboards, questions, reveals, leaderboards, timers, lobby/QR) and the one-handed iPhone host remote. Use this whenever building or restyling any screen, creating a theme (e.g. neon bar, bright family, holiday, sports night), choosing colors/fonts/layout, making something "look better/more fun/more professional", designing logos or round art, or when the user sends a reference image of a look they like.
---

# Visual design

Two screens, two very different jobs:
- **TV display:** read from across a loud, dim room by people who are half-paying attention. Big, high-contrast, one idea at a time, lively.
- **Host phone:** used one-handed, quickly, in the dark, while talking. Big buttons, obvious next action, no mistakes.

Both share a theme (tokens), so a game feels like one product.

## Before designing
- If the user wants a specific look and hasn't shown one, ask for 1–3 reference screenshots, **or** make 2–3 quick theme variants and show screenshots. Guessing at taste is the #1 way to disappoint here (see `feasibility-check`).
- Check `src/themes/` and `src/ui/` (once they exist) and reuse them before inventing new pieces.

## TV rules (details in `references/tv-display-rules.md`)
- Design at **1920×1080**. Keep content inside a **5% safe margin** (TVs overscan).
- Text sizes at 1080p: question **≥ 64px**, options/body **≥ 48px**, labels **≥ 32px**. Nothing smaller than 28px.
- **Contrast ≥ 7:1** for text (bars are dim, TVs are washed out). Never rely on color alone: use shapes, letters or icons too.
- **One focal point per phase:** the question *or* the board *or* the leaderboard. Persistent chrome is limited to a thin top bar (game name, round, room code) and team scores when relevant.
- Max ~4 lines of question text. If it's longer, the content is too long, so send it back to the writer.
- Show the **timer huge** when it matters (≥ 160px numerals or a full-width bar).
- Idle/lobby screen: game logo, how to join or the room code, an attract animation.

## Phone rules
- Thumb zone: primary actions at the **bottom**, ≥ **56px** tall, full width.
- One primary action per phase ("Reveal answer", "Next question"). Destructive actions (end game, reset scores) need a confirm or long-press.
- Show **"what the TV is showing now"** as a small preview chip, so the host is never confused.
- Answers and host notes look visually distinct (e.g. a dashed outline + 🔒) so the host never confuses private with public.
- Dark UI by default (saves battery, doesn't blind the host in a dark bar). Respect the iPhone's safe areas (`env(safe-area-inset-*)`).

## Themes
Implement as CSS custom properties (tokens) in `src/themes/<name>.ts`: `--bg`, `--surface`, `--text`, `--accent-1..4` (team colors), `--correct`, `--wrong`, `--font-display`, `--font-body`, radius and shadow scale. Presets to start with are in `references/themes.md`. Use self-hosted or Google fonts with a robust fallback stack, and keep display fonts chunky and legible.

## Art & images
- Logos, round title cards and backgrounds can be generated with the connected image tools (Higgsfield / ElevenLabs). **Ask the user first** (it spends credits), generate one sample, then the batch.
- Keep generated art free of text (models garble it); put text on top in HTML.
- Save assets in `public/assets/<game-id>/` and record the prompt in a sibling `.md` so they can be regenerated.

## Done means
Playwright screenshots at TV 1920×1080 and iPhone 390×844 for every phase changed (see `playtest-qa`), sent to the user for review.
