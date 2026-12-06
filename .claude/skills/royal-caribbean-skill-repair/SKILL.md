---
name: royal-caribbean-skill-repair
description: Diagnose and propose a fix when the Royal Caribbean price check breaks because royalcaribbean.com changed (a landmark, button, page or step in royal-caribbean-navigator no longer matches). Use automatically when royal-caribbean-navigator returns status "broken", or when the user says the Royal Caribbean check failed, the site looks different, or asks to update/repair the Royal Caribbean skill. Drafts the fix in cruise-tracker/proposals/ and waits for the user's approval before editing royal-caribbean-navigator.
---

# Royal Caribbean skill repair

The user chose **propose → approve**: never edit `.claude/skills/royal-caribbean-navigator/SKILL.md` until they say yes.
Runs in the user's Chrome via Claude in Chrome (read `anthropic-skills:chrome-browser` first).

## Input
The quote that failed and the navigator's failure report (`broken_step`, expected, seen, screenshot).

## Steps
1. **Rule out a one-off.** Reload once and retry the failed step. Also check: popup covering the page, site
   maintenance notice, wrong country/currency, logged-out prompt, slow load. If the retry works, report
   "transient — no change needed" and stop.
2. **Re-walk the flow by hand** in Chrome (screenshot each page; the page's own `/api/` data calls, readable with the JavaScript tool, are often the steadiest landmark) from step 1 of `royal-caribbean-navigator` with the failed quote, at a human pace.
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
  (captcha, "access denied", or an "ON VACATION" page), that's not a layout change: report it, and ask the user to
  solve it in their browser, then retry.
- Don't change the quote records to make a check "pass".
