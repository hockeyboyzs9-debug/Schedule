# Cruise Price Tracker — separate project inside this repo

This folder is **not** a party game. The repo-root rules about host phone + TV display, audience packs, credits and the
new-game pipeline do **not** apply. Root rules that still apply: check feasibility first, and explain trade-offs in plain language.

## What it does
The owner is a travel agent. They type a cruise quote in chat; Claude stores it and, on request or on a schedule
(several days a week), re-checks the **public** price on the cruise line's website and reports drops/rises.

## Owner decisions (2026-12-06)
- **Lines:** Norwegian (ncl.com) and Royal Caribbean (royalcaribbean.com) first. Agent portals (CruisingPower,
  Norwegian Central) are out of scope for now.
- **Where checks run:** the owner's own Chrome via the **Claude in Chrome** extension. Not the cloud: the cloud
  sandbox can't reach these sites (proxy 403), and cruise sites tend to block cloud servers as bots.
- **Repairs:** when a site changes and a navigator breaks, the repair skill **proposes** a fix in `proposals/`;
  the owner approves before the navigator skill is edited.
- **Quote input:** typed in chat.
- **Pace:** a few checks per quote per week, browsing at a human pace. No bulk scraping.

## Files
- `quotes.json` — every tracked quote (schema in `.claude/skills/cruise-quote-tracker/SKILL.md`).
- `history/<quote-id>.csv` — one row per check.
- `screenshots/` — proof image per check (`<quote-id>_<YYYY-MM-DD>.png`). Not committed to git (see `.gitignore`); prune ones older than 60 days.
- `proposals/` — repair drafts waiting for approval.

## Skills (in `/.claude/skills/`)
| Skill | Job |
|---|---|
| `cruise-quote-tracker` | Add/list/close quotes, run checks, write history, report. Entry point. |
| `ncl-navigator` | Find one exact NCL sailing + cabin category and read its price. |
| `royal-caribbean-navigator` | Same for Royal Caribbean. |
| `ncl-skill-repair` | Diagnose a broken NCL check, draft a navigator fix, wait for approval. |
| `royal-caribbean-skill-repair` | Same for Royal Caribbean. |

## Status
- [x] Skills scaffolded and data files created (cloud session, 2026-12-06).
- [ ] **Live site mapping** — navigators' step-by-step landmarks are marked `UNVERIFIED` until walked through in
      the owner's Chrome with a real sailing. Do this before trusting any price.
- [ ] First real check per line, matched against what the owner sees.
- [ ] Repair-skill drill (corrupt one landmark in a copy, confirm a correct proposal).
- [ ] Scheduled task (e.g. Mon/Wed/Fri morning) in the Claude desktop app on the owner's computer.

## Setup on the owner's computer (one time, ~5 min)
1. Install Google Chrome and the **Claude in Chrome** extension; sign in with the same Claude account.
2. Open this repo in Claude on the computer (Claude desktop app → Code, or Claude Code), on this branch.
3. In Chrome, visit ncl.com and royalcaribbean.com once and accept cookie banners; set location to your country/state if asked.
4. Say: "map the NCL site with this sample quote: …" — then the same for Royal Caribbean.
