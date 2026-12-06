---
name: ncl-navigator
description: Step-by-step playbook for finding one exact Norwegian Cruise Line (ncl.com) sailing and stateroom category in the user's own Chrome via the Claude in Chrome extension, and reading its current public price. Use when cruise-quote-tracker checks an NCL quote, or the user asks to look up an NCL cruise price. Returns a structured result or a "broken at step N" report for ncl-skill-repair.
---

# NCL navigator (Claude in Chrome)

**Runs in:** the user's Chrome through the Claude in Chrome extension. Read `anthropic-skills:chrome-browser` before
the first browser step. Work in a new tab, one quote at a time, at a normal pace. If the Chrome tools aren't available
(e.g. a cloud session), say so and stop. Never guess a price.

**Last verified:** site flow, URLs and price data mapped 2026-12-06 (Norwegian Bliss, Feb 13 2027, IA) with a cloud
browser. **Not yet walked in the user's Chrome**: on the first Chrome run, confirm each landmark below, fix anything
that differs, and set "verified in Chrome: <date>" here.

## Input
A quote from `cruise-tracker/quotes.json` (`line: "ncl"`). Useful saved fields: `ship_code`, `itinerary_code`,
`package_id` (once known, step 1–2 can be skipped with the deep link in step 3).

## Steps
If a landmark and its fallback both fail: stop, screenshot, return `status: "broken"`, `broken_step`, expected vs seen.

1. **Ship's cruises.** Open `https://www.ncl.com/vacations?ships=<SHIP_CODE>` (Norwegian Bliss → `BLISS`: the ship
   name's last word in capitals). Close cookie/sign-up popups.
   - Landmark: page title "Norwegian Bliss Cruise Itineraries | NCL", a list of itinerary cards.
   - Fallback: Find a Cruise → filter Ship.
2. **Find the sailing.** Each card links to `/vacation-builder?itineraryCode=<CODE>`. Open the card matching the
   quote's length and departure port; in **Sail Dates** check the quote's date exists.
   - Faster (in-page, read-only): run in the page with the JavaScript tool
     `fetch('/api/vacation-builder/v2/itinerary/<CODE>/sailings?numberOfGuests=2').then(r=>r.json())` and find
     `results[].sailing.sailStartDate` = quote date; it also gives `packageId`. The ship's itinerary codes come from
     `/api/v2/vacations/search?ships=<SHIP_CODE>&filterConfig=search-filters-configuration&limit=12&offset=0`
     (page with offset 12, 24…).
   - Not found on any itinerary → `status: "sailing_not_found"`.
   - Save `itinerary_code` and `package_id` on the quote.
3. **Staterooms page (deep link).**
   `https://www.ncl.com/vacation-builder/planning/stateroom?itineraryCode=<CODE>&packageId=<PKG>&guests=<N>&gateway=NONE`
   - Landmarks: header shows the itinerary title and date ("Sat, Feb 13 – Feb 21, 2027"); tab **Staterooms & Offers**
     underlined; heading "Your Staterooms & Offers"; **How Many Guests?** with −/+ (check it shows N guests);
     **Stateroom Type** tiles ("Inside From $1,319", "Oceanview…", "Balcony…", "Club Balcony Suite…", "The Haven");
     **Stateroom Category** cards. Allow ~10 s: grey placeholders appear first.
4. **Pick the type and category card.** Click the type tile (Inside / Oceanview / Balcony / …). Cards show title,
   price "Per Person", "Up to N Guests", **Select**. Which card holds which code (Bliss): **Inside** = IA/IB/IF,
   **Guarantee Inside** = IX, **Family Inside** = I4, **Solo Inside** = IT. For other ships/types, "More Details" lists the codes.
   - A "Not Available"/"Sold Out" badge on the card for the quote's code → `status: "sold_out"`.
5. **Select.** Click **Select** on that card. The right-hand box then shows the stateroom, "Free at Sea™ Added",
   **View Guest Breakdown**, "Total $X Per Stateroom — Includes taxes, fees and port expenses".
   - Note: Select picks the *cheapest* code in the card (for "Inside" usually the guarantee **IF**), not necessarily
     the quote's code.
6. **Price the exact code.** Either:
   - **UI:** "Choose From Deck Plan" → pick a cabin in the quote's category, then read the box; _UI path not yet verified_; or
   - **In-page request (verified):** with the JavaScript tool, capture the page's own `POST /api/vacation-builder/price-summary`
     body (or rebuild it): `{"packageId":"<PKG>","stateroomFilters":[{"id":"0","mainCabin":true,"numberOfGuests":N,
     "stateroomTypeCode":"INSIDE","pricedCategoryCode":"<CODE>","fareCodes":[<same as the page used, e.g. "ALL4CHO">],
     "guests":[],"vouchers":[]}],"userFareCodes":[]}` and POST it from the page.
7. **Read the price** (from the box + View Guest Breakdown, or the price-summary response):
   - **Stateroom** = cruise fare after the auto promo (e.g. "50% Off All Cruises"), with a struck-through "was" fare.
   - **Free at Sea™** = *charges* for bundled perks (open bar $228/guest, specialty dining $60/guest on 7–8 nights, Wi-Fi,
     excursion credit). Included but not free: they're in the site's Total.
   - **Gov. Taxes, Fees and Port Expenses.**
   - **Total** = fare + Free at Sea charges + taxes.
   - Return `fare_plus_taxes` = fare + taxes. **That** is compared with the quote's `cruise_fare_to_compare`.
8. **Screenshot** the box (and breakdown) to `cruise-tracker/screenshots/<quote-id>_<YYYY-MM-DD>.png` if the tools allow
   saving; otherwise describe what it showed in the history notes.
   Do **not** click Continue into guest details, log in, or go near payment.

## Output
The result object in `cruise-quote-tracker` §2.

## Known quirks
- Ages aren't asked at this step; prices are for N guests. NCL charges the 2nd guest the same fare whether adult or child;
  kids get a soda package instead of open bar later in booking (perk charges differ, fare doesn't).
- No residency question for US visitors; prices are USD.
- Promos rotate with countdown banners; report a new promo even if the price didn't move.
- Reference result (2026-12-06, Bliss Feb 13 2027, IA, 2 guests): fare $2,178 (was $4,356), taxes $540,
  Free at Sea $576, Total $3,294.
- Backup only: `cruise-tracker/scripts/ncl-check.cjs` does steps 1–7 headless in a cloud session (needs the NCL hosts allowed).
