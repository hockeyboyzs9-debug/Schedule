---
name: royal-caribbean-navigator
description: Step-by-step playbook for finding one exact Royal Caribbean (royalcaribbean.com) sailing and stateroom category in the user's own Chrome via the Claude in Chrome extension, and reading its current public price. Use when cruise-quote-tracker checks a Royal Caribbean quote, or the user asks to look up a Royal Caribbean cruise price. Returns a structured result or a "broken at step N" report for royal-caribbean-skill-repair.
---

# Royal Caribbean navigator

**Last verified:** _never — UNVERIFIED._ Walk the flow with a real sailing in the user's Chrome and replace every
`UNVERIFIED` line with what is actually on the page (visible text, role, position), then set the date here.
Read `anthropic-skills:chrome-browser` before the first browser step. Work in a new tab, one quote at a time.
Tip from mapping NCL: the page's own data requests (readable with the JavaScript tool) give exact category prices and
are steadier than visual layout.

Note (2026-12-06, seen twice that day): a cloud browser gets only a static "OOPS... LOOKS LIKE ROYALCARIBBEAN.COM IS ON
VACATION" page (HTTP 200, title "Royal Caribbean Cruises") — cloud visitors are blocked. Don't retry it from the cloud and
don't try to get around it: record `status: "blocked"` in history (not `broken`, no repair) and run the check in the owner's
Chrome. If Chrome sees that page too, it's real maintenance — retry later.

## What the owner's own checks show (from their tracker sheet, 2026-12-05 — not yet walked by Claude)
These come from the owner's sheet notes. Use them as hints and confirm each on the first Chrome run:
- Path: the **US booking flow** → **Room Selection** (stateroom type/category) → **Room Location** (pick a cabin
  number, e.g. 6708) → **Add-ons**. The price for an exact category is read at Room Location.
- Royal Caribbean prices guests **aged 13+ as adults** in the public quote; enter children's real ages.
- The exact category may **not be offered for the booked number of guests** — the public flow can show only a guarantee
  for that type (e.g. "Ocean View Balcony guarantee" instead of 5D). Report that as `sold_out` with a note
  "exact code not offered for N guests", not as a price.
- Promos show in the pricing summary: "60% Off Second Guest", "3rd & 4th Guests Sail Free", named sales ("Last Chance
  Cyber Sale"); onboard credit offers ("$50 OBC") appear separately — record them in `promo_text`.
- Guarantee categories have X/Y/Q-style codes (e.g. XQ = Ocean View Balcony Quad Guarantee).

## Input
A quote record from `cruise-tracker/quotes.json` (`line: "royal-caribbean"`).

## Steps
Each step has a **landmark** and a **fallback**. If both fail, stop: return `status: "broken"` with `broken_step`,
what you expected, what you saw, and a screenshot.

1. **Open the site.** Go to `https://www.royalcaribbean.com/`. Dismiss cookie/consent and sign-up popups.
   - Landmark: "Find a cruise"-style search (destination / departure port / dates / ship). _UNVERIFIED_
   - Confirm the country/currency matches the quote (country selector usually in the header/footer). _UNVERIFIED_
2. **Find the sailing.** Use the cruise search filtered by ship (and departure port / month), then match ship **and**
   exact sail date in the itinerary's list of dates.
   - Fallback: the ship's page → itineraries → dates. _UNVERIFIED_
   - Not listed after both routes → `status: "sailing_not_found"`.
3. **Set guests and residency.** Royal Caribbean asks for the number of guests (and sometimes ages) and may ask for
   state/country of residency or discount eligibility (senior, military, first responders, loyalty).
   Match the quote; leave discounts off unless the quote used them. _UNVERIFIED_
4. **Choose the stateroom type** (Interior / Ocean View / Balcony / Suite). _UNVERIFIED_
5. **Choose the exact category** (code, e.g. "4D") — this may need a "choose your stateroom" step listing
   sub-categories with their own prices. If the quote has no code, take the lowest in that type and record the code.
   Unavailable → `status: "sold_out"`. _UNVERIFIED_
6. **Read the price.** Wait until it stops loading. Record:
   - per person vs total (Royal Caribbean often shows an average per-person price; the summary shows the total) —
     compute the other one;
   - taxes, fees and port expenses: included or separate;
   - sale wording (e.g. "% off", "kids sail free", instant savings) and any struck-through "was" price. _UNVERIFIED_
   - Do **not** sign in, enter guest details, or continue into payment.
7. **Screenshot** the price summary to `cruise-tracker/screenshots/<quote-id>_<YYYY-MM-DD>.png`.

## Output
The result object described in `cruise-quote-tracker` §2.

## Known quirks (fill in during live mapping)
- Popups: _UNVERIFIED_
- Late-loading prices: _UNVERIFIED_
- Deep-link format for a sailing/booking step (saves steps 1–2 if stable): _UNVERIFIED_
