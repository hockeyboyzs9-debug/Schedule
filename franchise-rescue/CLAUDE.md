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
