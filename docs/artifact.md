# Crowd Says as a Claude artifact (two devices, no hosting needed)

**Live page:** https://claude.ai/artifact/12UF2VT8r8H2GRPoAM2v5s  (slug `0034883a-4c30-495a-8f32-815362edd416`, private to the owner)
Built with `npm run build:artifact` → `dist-artifact/`, published with `publish_files` (only `index.html`, `icon.svg`,
`manifest.webmanifest`, `assets/*.js|css|woff2`). Declared capabilities: `{db:{}, room:{}, user:{}}`.
The one-page side-by-side test build is a separate artifact: https://claude.ai/artifact/P4YkHxAciouwS3tYtV2f6b (`npm run build:demo`).

## How it runs
- **iPhone (host):** open the link, signed in to Claude. Host screens as usual.
- **TV (Fire TV Silk / laptop):** open the same link with **`#tv`** on the end, signed in to the same Claude account. It shows
  **"Join game ABCD"** for the game the phone last opened (or type the code) → "Press OK to start".
- **Sync:** the artifact's live `room` lobby, topic `sync`; each message carries its game code (`src/engine/sync/room.ts`).
  Named rooms (`room.join`) were refused in testing, so the lobby is used. Only the TV-safe projection is ever sent.
- **TV auto-join:** the host writes db doc `live/current` = `{room, at}` (`src/engine/liveRoom.ts`).
- **Saved games:** mirrored to the signed-in user's private db collection `data/users/<id>` (docs `gs:room:<CODE>`,
  `gs:lastRoom`, `gs:crowd-says:played`), without undo history; newest 12 games kept (`src/engine/storage.ts`).

## Editing questions from chat (no rebuild)
Packs live in the db collection **`packs`**; the page updates live. A doc whose id equals a built-in pack id
(`family-1`, `bar-1`) **replaces** that built-in pack; any other id is an extra pack.
```json
packs/<id> = {
  "title": "Family Night 1", "audience": "family" | "bar", "builtIn": true,
  "boards": [ { "id": "b1", "prompt": "Name something…", "answers": [ { "text": "Gift", "points": 42, "accept": ["present"] } ] } ]
}
```
- Keep `boards[].id` stable (it tracks which boards were already played). For a built-in override, start from
  `src/games/crowd-says/content/<id>.json` (`items[].id/prompt/answers`), edit, and write the whole pack.
- `builtIn: true` hides the "👀 Answers" peek button (keeps no-host fair). Packs the user pastes in "Add boards" are
  saved here with `builtIn: false` and ids `my-…`.
- Validate: ≥3 answers per board, points as numbers, top answers first is not required (the game sorts), ≤8 shown.
- Also mirror lasting edits into the repo content files so the normal build matches.

Rule/look changes: edit the code, `npm run build:artifact`, republish changed files to the same slug (remove old hashed `assets/index-*.js|css`).
