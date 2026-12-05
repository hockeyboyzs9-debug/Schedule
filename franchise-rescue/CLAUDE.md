# Franchise Rescue (hockey GM sim) — separate project inside this repo

This folder is **not** a party game. The repo-root rules about phone host + TV display, audience packs and the
new-game pipeline do **not** apply here. The root "Standing rules" that still apply: feasibility check first,
original work (no copied assets/code from other games), ask before spending credits, show screenshots for visual work
(iPhone 390×844 is the main size here).

- **Spec:** `docs/HANDOFF_V1.1.md` (design handoff from another agent; not code).
- **Owner decisions (override the spec):** `docs/DECISIONS.md` — read first. Key points: personal use only; real
  player names built in, fictional staff; runs as a Claude artifact; starts preseason 2026-27; great NHL engine,
  AHL simulated lightly; rules flag-don't-block; stats kept forever but not old box scores/play-by-play;
  trade difficulty picked at career setup (and each preseason), Forgiving pre-selected; dark broadcast look; build order season → contracts/trades → draft/dev → staff/owner/media → business.
- **Research so far:** `docs/RESEARCH.md`.
- Paperwork is lean: DECISIONS, RULES_REGISTER, KNOWN_ISSUES, CHANGELOG. Never mark something tested without running it.

## Current build
- **Live artifact:** https://claude.ai/artifact/N5QdU4qqC8zR1Vz59xQGHU (slug `aaad72db-bc97-4d43-84af-e900e36fe15f`, private to the owner),
  capabilities `{db:{}, user:{}}`. Republish: `npm run build:artifact`, then `publish_files` with every file in `dist-artifact/`
  to the same slug (mode `replace` so old hashed assets go).
- Saves: device IndexedDB key `career` + cloud docs `data/users/<id>/fr-meta` and `fr-<saveId>-<n>` (`src/store/save.ts`).
- Tests: `npm test` (domain + calibration). Walkthrough: `npm run build && npx vite preview --port 4317` then
  `NODE_PATH=$(npm root -g) node tests/playtest.mjs` (screens in `playtest-output/`).
- Engine tuning lives in `TUNE` (`src/domain/sim/engine.ts`); re-run `npm run calibrate` after any change.
