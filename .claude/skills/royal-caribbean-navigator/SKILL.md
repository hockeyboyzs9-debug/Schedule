---
name: royal-caribbean-navigator
description: Step-by-step playbook for finding one exact Royal Caribbean (royalcaribbean.com) sailing and stateroom category in the cloud browser and reading its current public price. Use when cruise-quote-tracker checks a Royal Caribbean quote, or the user asks to look up a Royal Caribbean cruise price. Returns a structured result or a "broken at step N" report for royal-caribbean-skill-repair.
---

# Royal Caribbean navigator

**Status 2026-12-06: BLOCKED from the cloud browser.** Every royalcaribbean.com page (home, /cruises, ship pages)
returns HTTP 200 with a static "OOPS... LOOKS LIKE ROYALCARIBBEAN.COM IS ON VACATION" page served by Akamai
(`server: AkamaiNetStorage`). Most likely the site refuses cloud/datacenter visitors (it could also be real
maintenance). Retest before mapping; if it stays blocked, see the fallback options in `cruise-tracker/CLAUDE.md`.

**Last verified live:** _never — UNVERIFIED._ Once the site loads, map it the way `ncl-navigator` was mapped (throwaway
Playwright scripts, screenshot each page, log the site's own data calls), write
`cruise-tracker/scripts/royal-caribbean-check.cjs` returning the same result shape as `ncl-check.cjs`, and replace the
`UNVERIFIED` outline below.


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
