---
name: game-engine
description: Build and extend the shared game engine and add new game modules to the studio web app (Vite + React + TypeScript PWA, iPhone host at /host/:room, TV display at /display/:room, Supabase Realtime sync, later player phones at /play/:room). Use this whenever writing app code — creating the engine, adding a new game under src/games/<id>/, game state/rules/scoring/timers, host↔display sync, reconnect handling, room codes/QR, settings, content loading, tests for rules, PWA setup, or deploying.
---

# Game engine

Read `docs/architecture.md` first. It holds the decided layout and principles. This skill is the how-to.

## Principles (why they matter)
- **Host is authoritative.** The host phone runs the reducer and broadcasts snapshots. The display renders the latest snapshot and nothing else, so a TV that drops off Wi-Fi recovers by asking for the current snapshot.
- **Hidden info never leaves the host.** Broadcast `toDisplay(state)`, a projection without answers or host notes. Don't rely on CSS to hide answers.
- **Rules are pure.** `rules.ts` is `(state, action) => state` with no I/O, timers or randomness inside. Pass a seed or pre-shuffled content in. This makes every game unit-testable and replayable.
- **Undo is cheap.** Keep the last ~20 states on the host. A mis-tap mid-game must be fixable in one tap.
- **Timers are timestamps.** Store `endsAt` (epoch ms) in state. The display computes the remaining time locally, so there's no per-second broadcasting.
- **Player phones later:** `/play` sends intents to the host, and the host validates them with `rules.ts`. Don't put game logic in the display or player views.

## Adding a game (checklist)
1. You need an approved pitch (`game-design`) and a content pack (`game-content-writer`).
2. Copy `references/module-template/` to `src/games/<id>/`.
3. Fill in `manifest.ts`: id, name, blurb, audience, players, minutes, settings, content types used.
4. Write `rules.ts`: phases as a discriminated union; actions the host can take; `toDisplay()`.
5. Write `rules.test.ts` covering a full game, ties, undo, skipping an item, and an empty/short pack.
6. Build `Host.tsx` (one primary action per phase, plus Undo) and `Display.tsx` (one view per phase), using `src/ui/` components and theme tokens (`visual-design`) and cues (`motion-and-sound`).
7. Register it in `src/games/index.ts`.
8. Run `npm test`, `npm run build`, then `playtest-qa`.

## Sync contract (`src/engine/sync/`)
```ts
type Snapshot = { room: string; version: number; gameId: string; display: unknown; sentAt: number };
// host → channel `room:<code>`: event "snapshot" (on every change, plus every 5s as a heartbeat)
// display → host: event "hello" (on join/reconnect); host replies with the latest snapshot
// ignore snapshots with version <= the last one rendered
```
Transport: Supabase Realtime broadcast channels (no database needed for v1). Keep it behind an interface (`connect(room) → { send, onSnapshot, status }`) so it can be swapped or mocked in tests (there's an in-memory transport for tests and offline dev, using `BroadcastChannel` across tabs).

## Room codes
4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ` (no I/O). The display join screen accepts a code typed with the remote, or `?room=` from a QR code or bookmark.

## Setup tasks the first time (feasibility-check applies)
- `npm create vite@latest` (react-ts) → add `vite-plugin-pwa`, `@supabase/supabase-js`, `vitest`, `@playwright/test`.
- **Supabase:** the user creates a free project and gives the project URL + anon key (the anon key is public by design; put it in `.env.local` / host env vars, not committed). The project's exact `<ref>.supabase.co` host must be added to the cloud environment's allowed hosts. Until then, develop with the in-memory transport.
- Deploy: Vercel or Netlify (needs the user to connect an account), or GitHub Pages via Actions.

## Quality bar
- `npm test` green, `npm run build` clean, no TypeScript `any` in rules.
- The host must never be able to crash the game: wrap actions so invalid ones are no-ops with a toast.
