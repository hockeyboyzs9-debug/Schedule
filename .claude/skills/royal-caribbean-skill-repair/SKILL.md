---
name: royal-caribbean-skill-repair
description: Diagnose and propose a fix when the Royal Caribbean price check breaks because royalcaribbean.com changed (a landmark, button, page or step in royal-caribbean-navigator no longer matches). Use automatically when royal-caribbean-navigator returns status "broken", or when the user says the Royal Caribbean check failed, the site looks different, or asks to update/repair the Royal Caribbean skill. Drafts the fix in cruise-tracker/proposals/ and waits for the user's approval before editing royal-caribbean-navigator.
---

# Royal Caribbean skill repair

The user chose **propose → approve**: never edit `.claude/skills/royal-caribbean-navigator/SKILL.md` until they say yes.
Runs in the **cloud browser** (Playwright Chromium, preinstalled; `NODE_PATH=$(npm root -g)`). The check itself is `cruise-tracker/scripts/royal-caribbean-check.cjs (once it exists)`; a fix usually means editing that script **and** the navigator skill together. Put exploration scripts in the session scratchpad, not the repo.

## Input
The quote that failed and the navigator's failure report (`broken_step`, expected, seen, screenshot).

## Steps
1. **Rule out a one-off.** Reload once and retry the failed step. Also check: popup covering the page, site
   maintenance notice, wrong country/currency, logged-out prompt, slow load. If the retry works, report
   "transient — no change needed" and stop.
2. **Re-walk the flow step by step** with throwaway Playwright scripts (screenshot each page; log the site's `/api/` data calls — that's how the NCL flow was mapped) from step 1 of `royal-caribbean-navigator` with the failed quote, at a human pace.
   At every step, screenshot to `cruise-tracker/proposals/<date>-royal-caribbean-stepN.png` and note the visible text and
   position of what you used. Find exactly what moved, was renamed, was added (new step/popup) or removed.
3. **Draft the fix** in `cruise-tracker/proposals/royal-caribbean-<YYYY-MM-DD>.md`:
   - *What changed* — 2–4 plain-language lines for the user.
   - *Exact edits* — old text → new text for each affected step of `royal-caribbean-navigator` (landmarks, fallbacks, quirks).
   - *Test result* — the price found for the failed quote with the drafted steps, and its screenshot.
     If you couldn't reach a price, say so; don't propose an untested fix as "ready".
   - *Risk* — anything that may affect other quotes (e.g. a cabin type renamed).
4. **Ask for approval** in one short message: summary + link to the proposal file.
5. **On approval:** apply the edits to `royal-caribbean-navigator`, update its "Last verified live" date, add a line to its
   "Known quirks" if relevant, then re-run the checks that failed (via `cruise-quote-tracker`). Keep the proposal
   file as a record (rename to `…-applied.md`).
   **On rejection or "not now":** leave the navigator unchanged; that line's checks keep reporting "couldn't check".

## Don'ts
- No logging in, no entering guest/payment details, no bypassing captchas or bot checks. If a block page appears
  (e.g. royalcaribbean.com's "ON VACATION" page, or HTTP 403), that's not a layout change: report it, and suggest a
  retest later or the fallback options in `cruise-tracker/CLAUDE.md`.
- A request refused by the sandbox proxy (`ERR_TUNNEL_CONNECTION_FAILED` on a host the page needs) means a host must be
  added to the cloud environment's allowed hosts — propose it with the environment tools; don't work around it.
- Don't change the quote records to make a check "pass".
