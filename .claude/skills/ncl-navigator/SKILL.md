---
name: ncl-navigator
description: Step-by-step playbook for finding one exact Norwegian Cruise Line (ncl.com) sailing and stateroom category in the user's own Chrome via the Claude in Chrome extension, and reading its current public price. Use when cruise-quote-tracker checks an NCL quote, or the user asks to look up an NCL cruise price. Returns a structured result or a "broken at step N" report for ncl-skill-repair.
---

# NCL navigator (Claude in Chrome)

**Runs in:** the user's Chrome through the Claude in Chrome extension. Read `anthropic-skills:chrome-browser` before
the first browser step. Work in a new tab, one quote at a time, at a normal pace. If the Chrome tools aren't available
(e.g. a cloud session), say so and stop. Never guess a price.

**Last verified:** site flow, URLs and price data mapped 2026-12-06 (Norwegian Bliss, Feb 13 2027, IA) with a cloud
browser; Balcony path verified 2026-12-06 (Norwegian Aura, Jul 29 2028, BF, cloud backup script).
**Verified in Chrome: 2026-12-06** (Bliss IA and Aura BF, both matching the cloud prices to the dollar). Landmarks below
held; Chrome-specific differences are marked "Chrome:".

## Input
A quote from `cruise-tracker/quotes.json` (`line: "ncl"`). Useful saved fields: `ship_code`, `itinerary_code`,
`package_id` (once known, step 1–2 can be skipped with the deep link in step 3).

## Steps
If a landmark and its fallback both fail: stop, screenshot, return `status: "broken"`, `broken_step`, expected vs seen.

1. **Ship's cruises.** Open `https://www.ncl.com/vacations?ships=<SHIP_CODE>` (Norwegian Bliss → `BLISS`: the ship
   name's last word in capitals). Close cookie/sign-up popups. Chrome: a OneTrust cookie bar at the bottom ("Accept" /
   "More Options" / ×) — close it with **×**, don't accept.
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
4. **Pick the type and category card.** Click the type tile (Inside / Oceanview / Balcony / …).
   - The page **always opens on the Inside tile**. Only the selected tile's cards are in the page, so for any non-Inside
     quote you must click the tile first or there is no "Select" for the right card (broke the Aura BF check once).
   - Tile labels (2026-12-06): **Studio, Inside, Oceanview, Balcony, Club Balcony Suite, Suite, The Haven**; API type codes
     STUDIO, INSIDE, OCEANVIEW, BALCONY, MINISUITE, SUITE, HAVEN. Each tile shows the label and "From $X" on two lines.
   - Tiles are `nds-chip` divs inside a swiper carousel, not buttons: a normal locator click hangs ("waiting for element to
     be stable") and a JavaScript `.click()` does nothing. A **real mouse click** on the label's centre works. In Chrome,
     clicking the tile by its screen position works the same way. The row scrolls sideways (‹ › arrows) on narrow windows. Cards show title,
   price "Per Person", "Up to N Guests", **Select**. Which card holds which code (Bliss): **Inside** = IA/IB/IF,
   **Guarantee Inside** = IX, **Family Inside** = I4, **Solo Inside** = IT. Aura Balcony tile: **Aft-Facing Balcony** = B1,
   **Balcony** = BF/BB/BA, **Guarantee Balcony** = BX, **Solo Balcony** = BT, **Family Balcony** = B4. Pattern: the plain card
   (named like the tile) holds the ordinary codes; "Guarantee …" = X code; "Solo …" = T; "Family …" = 4. For other ships/types,
   "More Details" lists the codes, and the stateroom page's own `stateroom-types-availability` response maps every card
   title → `categoryIds` (the steadiest way to find the card).
   - Card titles can start with the same word ("Aft-Facing Balcony" vs "Balcony"): match the **whole** title.
   - A "Not Available"/"Sold Out" badge on the card for the quote's code → `status: "sold_out"`.
5. **Select.** Click **Select** on that card. The right-hand box then shows the stateroom, "Free at Sea™ Added",
   **View Guest Breakdown**, "Total $X Per Stateroom — Includes taxes, fees and port expenses".
   - Note: Select picks the *cheapest* code in the card (for "Inside" usually the guarantee **IF**), not necessarily
     the quote's code. Chrome (2026-12-06): Select on **Inside** gave "Inside Guarantee" (IF, no cabin number, Total
     $3,214); Select on **Balcony** gave "Balcony #9882 — Our choice, Middle, Deck 9" and priced **BF**. It also assigns an "Our choice" cabin number (e.g. Balcony #9878, Deck 9, Middle); that number
     won't match the client's cabin and doesn't change the category price.
6. **Price the exact code.** Either:
   - **UI (verified in Chrome 2026-12-06):** "Choose From Deck Plan" opens "Choose your stateroom": **1. Location**
     (Aft / Mid-Ship / Forward radios, each "+ $X Per Stateroom" over the guarantee), **2. Deck** dropdown, **3. Stateroom**
     list ("Inside, Stateroom #14401, + $80") beside a deck map, footer "Total $X" + **Select Stateroom**. The location
     *is* the category: Bliss Inside **Mid-Ship = IA** (+$80 = IA−IF), **Forward = IB** (+$20). Pick the location whose
     surcharge equals (code fare − guarantee fare), click a cabin, read the footer Total (Bliss IA, cabin 14401 = $3,294;
     the page's price-summary request showed `pricedCategoryCode: "IA"`). Close with × — don't Select Stateroom/Continue; or
   - **In-page request (verified):** with the JavaScript tool, capture the page's own `POST /api/vacation-builder/price-summary`
     body (or rebuild it): `{"packageId":"<PKG>","stateroomFilters":[{"id":"0","mainCabin":true,"numberOfGuests":N,
     "stateroomTypeCode":"INSIDE","pricedCategoryCode":"<CODE>","fareCodes":[<same as the page used, e.g. "ALL4CHO">],
     "guests":[],"vouchers":[]}],"userFareCodes":[]}` and POST it from the page.
     Chrome: install a small fetch/XHR listener (JavaScript tool) *before* clicking Select to capture the page's own body,
     then re-POST it with the original fetch and only `pricedCategoryCode` changed. Pricing several codes in one go
     (IA/IB/IF) is a cheap way to see the whole card. `guests` can't hold ages: any entry needs guest details
     (`reservationOwner` …) → HTTP 400 INVALID_PAYLOAD. Leave it `[]`.
     The response's `TOTALS` group `price` is a meaningless sum; read its "Total" item.
7. **Read the price** (from the box + View Guest Breakdown, or the price-summary response):
   - **Stateroom** = cruise fare after the auto promo (e.g. "50% Off All Cruises"), with a struck-through "was" fare.
   - **Free at Sea™** = *charges* for bundled perks (open bar $228/guest, specialty dining $60/guest on 7–8 nights, Wi-Fi,
     excursion credit). Included but not free: they're in the site's Total.
   - **Gov. Taxes, Fees and Port Expenses.**
   - **Total** = fare + Free at Sea charges + taxes.
   - Return `fare_plus_taxes` = fare + taxes.
   - Build `compare_price` the same way the quote's comparable total was built (`compare_basis` on the quote):
     `fare_plus_taxes` (default), or `fare_plus_taxes_plus_perk_charges` = fare + taxes + the Free at Sea charges listed in
     `perk_charges_in_compare` (e.g. `["beverage","dining"]` → "Unlimited Open Bar" + "Specialty Dining"). Compare
     `compare_price` with `cruise_fare_to_compare`.
   - **View Guest Breakdown** (link above the Total) shows per guest: Stateroom (with was-price and promo), Free at Sea
     lines labelled "Package Gratuities", More Offers (e.g. "2-For-1 Deposits", "$100USD Onboard Credit" = Included),
     Subtotal, taxes per guest, Total. Good for the screenshot.
8. **Screenshot** the box (and breakdown) to `cruise-tracker/screenshots/<quote-id>_<YYYY-MM-DD>.png` if the tools allow
   saving; otherwise describe what it showed in the history notes.
   Do **not** click Continue into guest details, log in, or go near payment.

## Output
The result object in `cruise-quote-tracker` §2.

## Known quirks
- Ages aren't asked at this step; prices are for N guests. NCL charges the 2nd guest the same fare whether adult or child;
  kids get a soda package instead of open bar later in booking (perk charges differ, fare doesn't).
- Free at Sea charges (from the Inside card's More Details, 2026-12-06): open bar gratuity $32/guest/day (2–5 nights),
  $28.50/guest/day (6+ nights); guests 1–2 **under 21** get juice + soda at **$12.50/day** instead; guests 3+ under 21 get
  no drink package. Specialty dining is per guest on the reservation (under-13s eat free from the kids' menu). So a
  family quote's perk charges differ from the site's adult-only number (Bliss: adult open bar $228 + child soda $100).
  Free at Sea has a **Remove Offer** link: perks are optional and change the Total.
- A **survey popup** ("Welcome! … complete a short survey", Yes/No, emplifi) can appear after a few clicks and swallow
  the next click: click **NO**, then redo the click.
- The JavaScript tool sometimes fails on the stateroom page after Select (seen on the Haven), and a page-loaded fetch
  hook may miss the request. Then POST price-summary yourself with the body pattern in step 6 (`stateroomTypeCode`:
  INSIDE/OCEANVIEW/BALCONY/MINISUITE/SUITE/HAVEN) — it doesn't need the page's own body.
- Haven (Bliss Feb 19 2028, 4 guests): card "The Haven 2-Bedroom Family Villa with Large Balcony" = **H5**, "… Villa with
  Balcony" = **H6**. Select auto-picked villa #17104; deck plan showed one location (Forward, Deck 17), 8 villas, all +$0.
  The client's own cabin shows greyed (taken by them).
- The 3rd/4th guest fare is a small "guest 3/4" price (Bliss Haven: $229 each vs $6,199 for guests 1–2).
- Finding a sailing for any date: list the ship's itineraries with `/api/v2/vacations/search?ships=<SHIP>&…` (response
  key `itineraries[].code`, `total`), then query each itinerary's `/sailings?numberOfGuests=N` for the date. One JS call.
- Cards can carry **"Not Available"** or **"Sold Out"** badges (seen on Aura Solo/Family Inside): both mean `sold_out`.
- Chrome: tiles respond to a normal click (the cloud browser needed a mouse-position click).
- No residency question for US visitors; prices are USD.
- Promos rotate with countdown banners; report a new promo even if the price didn't move.
- Reference results (2026-12-06, 2 guests):
  - Bliss Feb 13 2027, IA: fare $2,178 (was $4,356), taxes $540, Free at Sea $576, Total $3,294.
  - Aura Jul 29 2028, BF (7-night Miami round trip, itinerary `AURA7MIAPOPSTTTOVNPIMIA`, package `26861893`): fare $2,958
    (was $5,916), taxes $500, open bar $399 ($199.50/guest), specialty dining $120, Wi-Fi and excursion credit $0, Total $3,977.
- Open-bar charge differs by ship/length (Bliss 8-night $228/guest, Aura 7-night $199.50/guest): never reuse a number
  from another sailing.
- Ship codes: the ship name's last word in capitals worked for BLISS and AURA. New ships may not be in search until
  they open for sale.

## Troubleshooting (try these before calling `ncl-skill-repair`)
| What you see | Likely cause | Do this |
|---|---|---|
| No "Select" on the card you want | Wrong Stateroom Type tile is selected (page starts on Inside) | Click the quote's type tile (real mouse click), wait ~3 s, look again |
| Click on a tile hangs / does nothing | Carousel chip, not a button | Mouse click at the label's centre; scroll the tile row with › if it's off-screen |
| Grey boxes, no prices | Still loading | Wait 10 s; reload once |
| `stateroom-types-availability` never arrives | Page opened without the site's cookies | Open `/vacations?ships=<CODE>` first, then the deep link |
| Card shows "Not Available" / "Sold Out" | Category closed for this sailing | Report `sold_out`, not broken |
| price-summary HTTP 4xx | Hand-built request body | Reuse the body the page itself sent after "Select", change only `pricedCategoryCode` / `stateroomTypeCode` |
| Sailing date missing | New ship or itinerary not on sale yet, or wrong ship code | Page through all itineraries (offset 12, 24…); then report `sailing_not_found` |
Only when none of these explains it is it a site change → `ncl-skill-repair`.

## Backup
- `cruise-tracker/scripts/ncl-check.cjs` does steps 1–7 headless in a cloud session (needs the NCL hosts allowed).
