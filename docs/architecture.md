# Architecture: one engine, many games

Status: **engine + Crowd Says + Scoreboard built** (Dec 2026). Sync is the same-browser `BroadcastChannel` transport for now; **Supabase** (cross-device) is the next step (see `src/engine/sync/supabase.ts`).

Deviations from the original plan: the theme lives as CSS variables in `src/styles.css`; there's no service worker yet (the home-screen install uses `manifest.webmanifest` + Apple meta tags); sounds are synthesized in `src/engine/sound.ts` (no audio files).

## Stack
- **Vite + React + TypeScript**, shipped as a PWA (can be installed to the iPhone home screen).
- **Supabase Realtime** (free tier) for host ↔ display sync (and players, later). Swappable behind `src/engine/sync/`.
- A free static host (Vercel or Netlify).
- **Vitest** for rules/unit tests, and **Playwright** for two-screen playtests and screenshots.

## Routes
| Route | Device | Purpose |
|---|---|---|
| `/` | iPhone | Home: Crowd Says, Scoreboard only, Add boards, resume last game |
| `/crowd-says/new` | iPhone | Crowd Says setup |
| `/boards` | iPhone | Add boards (copy prompt → paste Claude's reply) |
| `/host/:room` | iPhone | Private host controls, answers and scoring |
| `/display` → `/display/:room` | Fire TV (Silk) / laptop | Type the room code → "Press OK" (unlocks sound) → full-screen audience view |
| `/play/:room` | Player phones (**later**) | Join a team, buzz, answer, vote |

## Layout
```
src/
  engine/
    room.ts          create/join rooms, short room codes
    sync/            transport (Supabase channel) + reconnect + snapshot
    state.ts         GameState envelope: { gameId, phase, teams, scores, round, payload, version }
    scoring.ts       add/undo, ties, wagers, catch-up helpers
    timer.ts         host-authoritative timers (display shows server-synced countdown)
    sound.ts         sound bus (cue names → files), volume, mute
    theme.ts         theme tokens applied to both screens
  ui/                shared design system: Scoreboard, Leaderboard, Timer, RevealCard,
                     QRJoin, TeamChip, BigButton, Toasts
  games/
    <game-id>/
      manifest.ts    id, name, blurb, audience, players, minutes, settings schema
      rules.ts       PURE reducer: (state, action) → state. No React, no I/O.
      Host.tsx       phone controls for each phase
      Display.tsx    TV view for each phase
      content/       *.json packs validated by the game's schema
      rules.test.ts
  themes/            neon-bar, bright-family, … (token files)
```

## Core ideas
- **The host is authoritative.** The host applies actions through `rules.ts` and broadcasts the full state snapshot (small JSON) with an incrementing `version`. The display only renders the latest snapshot. When it reconnects, it asks for the current snapshot, so nothing is lost if the TV drops.
- **Hidden info stays on the host.** The snapshot sent to the display includes only what the audience may see (`toDisplay(state)`), so answers never reach the TV early.
- **Pure rules.** Each game's logic is a reducer that can be tested without a browser. That makes ties, undo and edge cases cheap to cover.
- **Adding a game** is adding a folder under `src/games/`. The engine provides rooms, sync, scoreboard, timers, themes and sound. See the `game-engine` skill.
- **Player phones later:** `/play` sends *intents* (`buzz`, `answer`, `vote`) to the host, and the host validates them through `rules.ts`. Nothing in the host/display design needs to change.

## Starter game set (build order)
1. ✅ **Crowd Says**: survey-style reveal board, hosted or no-host (`docs/crowd-says.md`)
2. ✅ **Scoreboard only**: TV scoreboard for any game
3. **Trivia Night**: Q&A, multiple choice, picture rounds, wager finale
4. **Challenge Wheel**: spin for a category or challenge, with timers
5. **Act / Draw / Describe**: teams perform prompts and the host scores
6. Next ideas from `docs/ideas/`
