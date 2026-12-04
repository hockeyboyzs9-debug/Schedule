# Crowd Says

An original survey-board party game for two teams: guess the most popular answers to "Name something…" questions. Inspired by the classic TV format, but with its own name, look, rules and host lines.

## Starting a game
1. Phone: open the app → **Crowd Says** → pick the settings → **Create game**. The phone shows a 4-letter **TV code**.
2. TV (Fire TV Silk / laptop): open the app → **This is the TV** → type the code → **Press OK to start** (this turns on sound).
3. Phone: **Start game**.

## Two ways to run it
| | 🎤 Hosted | 📱 No host |
|---|---|---|
| Who holds the phone | The host | Gets passed around the teams |
| Sees the answers? | Yes, privately (🔒) | **Never.** It shows only what the TV shows |
| Judging a guess | Host taps the answer (or ✗), or types it | Type or 🎤 dictate the guess; the game matches it |
| Arguments | Host decides (Undo fixes mistakes) | **Dispute**: if *both* teams tap Agree, the game accepts the closest answer only if it's actually similar. One dispute per team per round |
| Guess timer | Off | Optional (15/20/30s); running out counts as ✗ |

## Rules
- **Face-off** (setting):
  - *Tap race*: one player per team at the phone, and the first tap answers first. A #1 answer wins outright; otherwise the other team tries to beat it.
  - *Both answer*: each team gives one answer (teams take turns going first), and the higher answer wins.
  - If neither answer is on the board, the next pair tries.
- The winner chooses **Play or Pass**.
- The playing team keeps guessing until they clear the board or get **3 ✗**. Then the other team gets **one steal guess**, which takes the whole bank if it's right.
- Points rise each round: ×1, ×1, ×2, ×2, ×3. The game ends at a target score (200/300/500) or after a set number of rounds. A tie plays another round.
- **Lightning finale** (optional): the winning team's two players each answer the same 5 questions (20s and 25s). Player 2 can't repeat player 1's answers, and player 1's answers stay hidden on the TV until player 2's reveal. Reach 200 together → **Crowd Champions!**

## Questions
- Built in: **Family Favorites** (40 boards) and **Last Call Classics** (40 boards, bar). Answers and points are Claude's estimates, not real survey data.
- **Add boards** (in the app): describe a theme → **Copy prompt** → paste it into Claude → paste Claude's reply back → **Check boards** → **Save pack**. Packs are saved on that phone (use **Save file** to back one up).
- The same prompt is in `docs/crowd-says-prompt.md`, if you'd rather ask Claude here in a session.
- The phone deals boards you haven't played yet first.

## For developers
- Rules: `src/games/crowd-says/rules.ts` (pure reducer + `toDisplay`, the TV/no-host-safe view)
- Matching: `match.ts`. Paste parser: `parsePack.ts`. Prompt: `prompt.ts`
- Built-in content source: `content-src/*.txt` → `python3 scripts/build-packs.py` → `src/games/crowd-says/content/*.json`
- Tests: `npm test` (rules, matcher, parser, and a check that every built-in wording matches its own answer). `npm run validate-packs`. Two-screen playtest: `npm run dev`, then `node tests/playtest/crowd-says.mjs`
