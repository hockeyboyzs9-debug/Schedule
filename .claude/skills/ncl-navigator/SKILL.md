---
name: ncl-navigator
description: How to find one exact Norwegian Cruise Line (ncl.com) sailing and stateroom category in the cloud browser and read its current public price. Use when cruise-quote-tracker checks an NCL quote, or the user asks to look up an NCL cruise price. Runs cruise-tracker/scripts/ncl-check.cjs; returns a structured result or a "broken at step N" report for ncl-skill-repair.
---

# NCL navigator

**Last verified live:** 2026-12-06 (cloud browser, Playwright Chromium; Norwegian Bliss, Feb 13 2027, category IA).

## How to run
```bash
NODE_PATH=$(npm root -g) node cruise-tracker/scripts/ncl-check.cjs <quote-id>
```
Prints one JSON result and saves `cruise-tracker/screenshots/<id>_<date>.png` (the stateroom page) and `…json`
(the exact price request + response, as proof). The cloud environment must allow `www.ncl.com`, `ncl.com`, `cdn.ncl.com`.

## What the script does (the site's own flow, as a visitor)
| Step | Page / data | Landmark | If it fails |
|---|---|---|---|
| 1 | `https://www.ncl.com/vacations?ships=<SHIP>` | title contains "NCL"/"Norwegian"; site sets its bot-check cookies here | broken 1 |
| 2 | Search feed `/api/v2/vacations/search?ships=<SHIP>&…&limit=12&offset=N` → itinerary codes; then `/api/vacation-builder/v2/itinerary/<code>/sailings?numberOfGuests=N` → the sailing whose `sailStartDate` = quote date | sailing found | `sailing_not_found` |
| 3 | `https://www.ncl.com/vacation-builder/planning/stateroom?itineraryCode=<code>&packageId=<pkg>&guests=N&gateway=NONE` ("Your Staterooms & Offers", tab **Staterooms & Offers**) | text "Stateroom Category"; page loads `stateroom-types-availability` | broken 3 |
| 4 | Availability data: find the room card whose `categoryIds` include the quote's code (e.g. card **"Inside"** = IA/IB/IF; "Guarantee Inside" = IX; "Family Inside" = I4) | category listed; `isAvailable` | not listed → broken 4; unavailable → `sold_out` |
| 5 | Click **Select** on that card (card text starts with the title then "$… Per Person") | site sends `price-summary` with today's default offers (fare codes) | broken 5 |
| 6 | Re-send that same `price-summary` with `pricedCategoryCode` = quote's code | price groups returned | broken 6 |

Ship code = last word of the ship name in capitals (Norwegian **Bliss** → `BLISS`). If a ship doesn't match, set
`ship_code` on the quote (codes appear in itinerary codes, e.g. `BLISS8NYC…`).

## Reading the price (important)
`price-summary` groups:
- **STATEROOM** — the cruise fare after the auto-applied promo (e.g. "50% Off All Cruises"); a struck-through "was" fare.
- **FREE-AT-SEA** — *charges* for the bundled perks (open bar $228/guest, specialty dining $60/guest for 7–8 nights,
  Wi-Fi, excursion credit). They're "included" but not free: they add to the site's total.
- **TAXES-AND-FEES** — gov. taxes, fees and port expenses.
- **TOTALS** — grand total = fare + Free at Sea charges + taxes (what the right-hand box shows as "Total … Per Stateroom").

**Compare `fare_plus_taxes` (fare + taxes) to the quote's `cruise_fare_to_compare`.** Perk charges are reported
separately because the booking's own add-ons (bar, soda, dining) were taken out of `cruise_fare_to_compare`.

## Known quirks
- Guest **ages are not used** at this step (the API ignores them). Prices are for N guests in the category; NCL charges
  the 2nd guest the same fare whether adult or child. Kids get a soda package instead of the open bar later in booking,
  so perk charges for a child differ — the fare doesn't.
- No state/residency question for US visitors; the storefront is USD/US from the site's default.
- Clicking **Select** on a card chooses the cheapest code in it (for "Inside" the site often picks the guarantee, IF/GTY)
  — that's why step 6 re-prices the exact code.
- The page needs ~10 s to fill in (grey placeholders first). Tracking/fraud scripts (Adobe, mPulse, Forter) are blocked
  by the sandbox; the site works without them.
- Promos rotate (countdown banners). Report a new promo even if the price didn't move.
- Don't continue past the price summary, log in, or enter guest details.
