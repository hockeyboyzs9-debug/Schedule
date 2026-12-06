---
name: ncl-navigator
description: Step-by-step playbook for finding one exact Norwegian Cruise Line (ncl.com) sailing and cabin category in the user's Chrome (Claude in Chrome) and reading its current public price. Use when cruise-quote-tracker checks an NCL quote, or the user asks to look up an NCL cruise price. Returns a structured result or a "broken at step N" report for ncl-skill-repair.
---

# NCL navigator

**Last verified live:** _never — UNVERIFIED._ The landmarks below are a starting outline. On the first live session,
walk the flow with a real sailing in the user's Chrome and replace every `UNVERIFIED` line with what is actually on
the page (visible text, role, position), then set the date above. Until then, report every result as
"unverified mapping" and ask the user to confirm the price on screen.

Read `anthropic-skills:chrome-browser` before the first browser step. Work in a new tab, one quote at a time.

## Input
A quote record from `cruise-tracker/quotes.json` (`line: "ncl"`).

## Steps
Each step has a **landmark** (how you know you're in the right place) and a **fallback**. If the landmark and the
fallback both fail, stop: return `status: "broken"` with `broken_step`, what you expected, what you saw, and a screenshot.

1. **Open the site.** Go to `https://www.ncl.com/`. Dismiss cookie/consent and sign-up popups.
   - Landmark: NCL header with a cruise search (destination / dates / port). _UNVERIFIED_
   - Region: NCL picks its storefront (currency, prices) from location. Confirm prices are in the quote's currency.
     If not, look for a country/currency selector in the footer or header. _UNVERIFIED_
2. **Find the sailing.** Search by ship + month (or departure port + month), then match ship **and** exact sail date.
   - Fallback: the ship's page on ncl.com (Ships → <ship>) → sailings list. _UNVERIFIED_
   - Not listed after both routes → `status: "sailing_not_found"`.
3. **Set guests.** Set the number of guests (and ages if the site asks) to match the quote. _UNVERIFIED_
4. **Choose the cabin type** (Inside / Oceanview / Balcony / Mini-Suite / Suite / The Haven). _UNVERIFIED_
5. **Choose the exact category** (code, e.g. "BA"). If the quote has no code, take the lowest available in that type and
   record which code it was. Category shown as unavailable or waitlisted → `status: "sold_out"`. _UNVERIFIED_
6. **Read the price.** Wait until it stops loading (prices can arrive late). Record:
   - per person vs total (NCL usually leads with a **per-person** price) — compute the other one;
   - whether taxes, fees and port expenses are included or listed separately;
   - the promo shown (NCL bundles offers such as drink, dining, Wi-Fi, excursion credits — "More at Sea"-style
     packages; record the wording as shown) and whether the price changes with the package choice.
     Match the quote's package choice when the quote states one. _UNVERIFIED_
   - Do **not** log in, enter traveller details, or click past the price summary into payment.
7. **Screenshot** the price summary to `cruise-tracker/screenshots/<quote-id>_<YYYY-MM-DD>.png`.

## Output
The result object described in `cruise-quote-tracker` §2.

## Known quirks (fill in during live mapping)
- Popups: _UNVERIFIED_
- Late-loading prices: _UNVERIFIED_
- Deep-link format for a sailing (saves steps 1–2 if stable): _UNVERIFIED_
