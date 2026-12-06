# Cruise Price Tracker — separate project inside this repo

This folder is **not** a party game. The repo-root rules about host phone + TV display, audience packs, credits and the
new-game pipeline do **not** apply. Root rules that still apply: check feasibility first, and explain trade-offs in plain language.

## What it does
The owner is a travel agent. They type a cruise quote in chat; Claude stores it and, on request or on a schedule
(several days a week), re-checks the **public** price on the cruise line's website and reports drops/rises.

## Owner decisions (2026-12-06)
- **Lines:** Norwegian (ncl.com) and Royal Caribbean (royalcaribbean.com) first. Agent portals (CruisingPower,
  Norwegian Central) are out of scope for now.
- **Where checks run (changed 2026-12-06):** the **cloud browser** — Playwright Chromium in this repo's cloud session
  ("Schedule" environment). Allowed hosts added: `www.ncl.com`, `ncl.com`, `cdn.ncl.com`, `www.royalcaribbean.com`,
  `royalcaribbean.com`, `media.royalcaribbean.com`. (First plan was the owner's Chrome extension; replaced at owner's request.)
  - **NCL: works** (verified 2026-12-06, `scripts/ncl-check.cjs`).
  - **Royal Caribbean: blocked** — every page shows a static "ON VACATION" page from Akamai to the cloud browser.
    Retest on another day. If it stays blocked, fallbacks: (a) the owner's Chrome with Claude in Chrome for RC only,
    (b) a paid scraping service with residential IPs (e.g. Apify; monthly cost, needs an account),
    (c) the owner checks RC by hand from a link the tracker builds.
- **Repairs:** when a site changes and a navigator breaks, the repair skill **proposes** a fix in `proposals/`;
  the owner approves before the navigator skill is edited.
- **Quote input:** typed in chat.
- **Pace:** a few checks per quote per week, browsing at a human pace. No bulk scraping.

## Files
- `quotes.json` — every tracked quote (schema in `.claude/skills/cruise-quote-tracker/SKILL.md`).
- `history/<quote-id>.csv` — one row per check.
- `screenshots/` — proof image per check (`<quote-id>_<YYYY-MM-DD>.png`). Not committed to git (see `.gitignore`); prune ones older than 60 days.
- `proposals/` — repair drafts waiting for approval.
- `scripts/ncl-check.cjs` — the NCL check (`NODE_PATH=$(npm root -g) node cruise-tracker/scripts/ncl-check.cjs <quote-id>`).

**Comparing prices:** the tracker compares the site's **fare + taxes/fees** to the quote's `cruise_fare_to_compare`
(total paid − insurance − add-ons in the total). NCL's own "Total" also includes Free at Sea perk charges, so it's reported
separately, never compared directly.

## Skills (in `/.claude/skills/`)
| Skill | Job |
|---|---|
| `cruise-quote-tracker` | Add/list/close quotes, run checks, write history, report. Entry point. |
| `ncl-navigator` | Find one exact NCL sailing + cabin category and read its price. |
| `royal-caribbean-navigator` | Same for Royal Caribbean. |
| `ncl-skill-repair` | Diagnose a broken NCL check, draft a navigator fix, wait for approval. |
| `royal-caribbean-skill-repair` | Same for Royal Caribbean. |

## Status
- [x] Skills, data files (2026-12-06).
- [x] NCL mapped live in the cloud browser and first check run (JS · Bliss · IA: $2,718 vs $2,418 quoted → +$300).
- [ ] Royal Caribbean: blocked from the cloud — retest, then map, or pick a fallback.
- [ ] Repair-skill drill (break one step in a copy of `ncl-check.cjs`, confirm a correct proposal).
- [ ] Scheduled checks (cloud scheduled task, e.g. Mon/Wed/Fri) — only once the owner asks for the schedule.
