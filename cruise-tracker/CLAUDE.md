# Cruise Price Tracker — separate project inside this repo

This folder is **not** a party game. The repo-root rules about host phone + TV display, audience packs, credits and the
new-game pipeline do **not** apply. Root rules that still apply: check feasibility first, and explain trade-offs in plain language.

## What it does
The owner is a travel agent. They type a cruise quote in chat; Claude stores it and, on request or on a schedule
(several days a week), re-checks the **public** price on the cruise line's website and reports drops/rises.

## Owner decisions (2026-12-06)
- **Lines:** Norwegian (ncl.com) and Royal Caribbean (royalcaribbean.com) first. Agent portals (CruisingPower,
  Norwegian Central) are out of scope for now.
- **Where checks run:** the owner's own **Chrome via the Claude in Chrome extension**, from a Claude session on their
  computer. (Briefly switched to a cloud browser on 2026-12-06: NCL worked there, Royal Caribbean blocked it with an
  "ON VACATION" page. Owner chose to go back to Chrome the same day.) The cloud script `scripts/ncl-check.cjs` is kept
  as a backup only; the "Schedule" cloud environment still allows the NCL/RC hosts.
- **Repairs:** when a site changes and a navigator breaks, the repair skill **proposes** a fix in `proposals/`;
  the owner approves before the navigator skill is edited.
- **Quote input:** typed in chat, or rows from the owner's tracker sheet (CSV) via `scripts/import-csv.cjs`.
- **Skill learning (2026-12-06):** while checking, Claude adds what it learns about each site (quirks, fixes, troubleshooting)
  straight into the navigator skills. Repairs after a *site change* still go through propose → approve.
- **Residency (2026-12-06):** always Massachusetts (MA) unless the owner states otherwise for a quote.
- **Pace:** a few checks per quote per week, browsing at a human pace. No bulk scraping.

## Files
- `quotes.json` — every tracked quote (schema in `.claude/skills/cruise-quote-tracker/SKILL.md`).
- `history/<quote-id>.csv` — one row per check.
- `screenshots/` — proof image per check (`<quote-id>_<YYYY-MM-DD>.png`). Not committed to git (see `.gitignore`); prune ones older than 60 days.
- `proposals/` — repair drafts waiting for approval.
- `handoff/AGENT.md` — brief for setting this up on another computer (Luke's MacBook): plan mode first, interview, then setup.
  `bash cruise-tracker/scripts/make-kit.sh cruise-tracker/handoff/cruise-tracker-kit.zip` builds the zip to send (rebuild after any skill change).
- `claude-project/` — the claude.ai **Project** edition (AGENT.md for Projects, instructions, SETUP.md, LESSONS.md).
  `bash cruise-tracker/scripts/make-project-pack.sh` builds `claude-project/cruise-tracker-claude-project.zip` (5 skill zips +
  Project files incl. a combined history.csv). Rebuild after any skill or data change.
- `scripts/import-csv.cjs` — import rows from the owner's sheet (`--rows 0,1`, `--dry-run`).
- `scripts/ncl-check.cjs` — backup NCL check for a cloud session (`NODE_PATH=$(npm root -g) node cruise-tracker/scripts/ncl-check.cjs <quote-id>`).

**Comparing prices:** the tracker compares the site's **fare + taxes/fees** to the quote's `cruise_fare_to_compare`
(total paid − insurance − add-ons in the total). When a quote's comparable total keeps NCL beverage/dining packages
(`compare_basis: "fare_plus_taxes_plus_perk_charges"`), those Free at Sea charges are added to the site price first. NCL's own "Total" also includes Free at Sea perk charges, so it's reported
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
- [x] NCL flow, URLs and price data mapped (cloud browser); first price for JS · Bliss · IA: $2,718 vs $2,418 quoted (+$300).
- [x] Sheet import (2026-12-06): KN · Utopia 4D and JO · Aura BF added. Aura BF checked: $3,977 vs $4,532.10 (−$555.10).
      KN not checkable from the cloud (RC block page).
- [x] First run in the owner's Chrome (2026-12-06, from the Claude in Chrome side panel): Bliss IA $2,718 (+$300),
      Aura BF $3,977 (−$555.10), both unchanged; `ncl-navigator` verified, deck-plan route mapped.
- [x] Royal Caribbean mapped in Chrome (2026-12-06): Chrome is not blocked. KN · Utopia 4D cabin 6708 = $2,620.96, no change.
      Checked with residency blank; re-check with Massachusetts (the default since the owner's rule).
- [x] Full sheet imported (21 quotes, 2026-12-06). Checked in Chrome: KS, KN, JN, LS, BP, DL, CD, CK, MA, RC, ST, VH
      (+ JS, JO earlier); DT, LD, LP, JH, WF, WS, RM the same evening. **All 21 checked 2026-12-06.**
- [ ] Repair-skill drill (corrupt one landmark in a copy of a navigator, confirm a correct proposal).
- [ ] Scheduled checks (e.g. Mon/Wed/Fri) as a scheduled task in the Claude desktop app on the owner's computer
      (computer on, Chrome open).

## Where checks can run
- **Claude in Chrome side panel** (works, 2026-12-06): the panel's `mcp__claude-device__chrome_*` tools drive the owner's
  Chrome even from a cloud session; the repo is cloned into the session. The owner approves each new site once.
- Or a Claude desktop Code session with the Chrome connection (below).

## Setup on the owner's computer (one time, ~5 min)
1. Chrome with the **Claude in Chrome** extension, signed in to the same Claude account.
2. Claude desktop app → **Code** → open the `Schedule` repo, branch `claude/affectionate-lovelace-kk8cb5`; make sure the
   Chrome connection is on for that session. (A cloud session can't drive the owner's Chrome.)
3. Say: "check my cruise quotes" or "map the Royal Caribbean site with this quote: …".
