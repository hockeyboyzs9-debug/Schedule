---
name: royal-caribbean-navigator
description: Step-by-step playbook for finding one exact Royal Caribbean (royalcaribbean.com) sailing and stateroom category in the user's own Chrome via the Claude in Chrome extension, and reading its current public price. Use when cruise-quote-tracker checks a Royal Caribbean quote, or the user asks to look up a Royal Caribbean cruise price. Returns a structured result or a "broken at step N" report for royal-caribbean-skill-repair.
---

# Royal Caribbean navigator (Claude in Chrome)

**Last verified in Chrome:** 2026-12-06 (Utopia of the Seas, Jun 28 2027, 4-night, category 4D, cabin 6708, 2 adults):
total $2,620.96, matching the owner's sheet to the cent. Work in one tab, one quote at a time, normal pace.

**Cloud browsers are blocked** ("OOPS... LOOKS LIKE ROYALCARIBBEAN.COM IS ON VACATION", HTTP 200). The owner's Chrome
is not blocked. If Chrome ever shows that page, it's real maintenance: record `blocked`, retry later. Never work around it.

## Input
A quote from `cruise-tracker/quotes.json` (`line: "royal-caribbean"`). Useful: ship, `sail_date`, `nights`, guests
(ages), `residency`, `discounts`, `category_code`, `sheet.quoted_cabin`.

## Steps
If a landmark and its fallback both fail: stop, screenshot, return `status: "broken"`, `broken_step`, expected vs seen.

1. **Search page.** Open `https://www.royalcaribbean.com/cruises`. Close the cookie notice with its **×** (don't accept).
   - Landmark: sale banner (e.g. "LAST CHANCE CYBER SALE"), search bar Where / When / From + "Search cruises", left
     **Filters** (Number of nights, Ships, Number of Guests, Promotions, Ports of Call), "All Cruise Search Results (N)",
     "Pricing shown includes all taxes & fees".
   - A `?ship=` URL parameter does **not** filter (tried `ship=UT`): use the filter.
2. **Filter by ship.** Filters → **Ships** → "View more" → tick the ship's checkbox (accessible name = ship name, e.g.
   "Utopia of the Seas"). Results drop to that ship (Utopia: 5 itineraries) and a chip "Utopia of the Seas ×" appears.
3. **Pick the itinerary.** Match nights + port. The sail date's weekday helps: Utopia's 4-nights leave **Monday**,
   3-nights **Friday** (both Port Canaveral). Cards: "<N> Nights / <name>", ship ★, "ROUNDTRIP FROM", "AVG PER PERSON*
   $X", buttons **View itinerary** and **View <N> Dates**. Click **View <N> Dates**.
4. **Pick the date.** A right-hand drawer opens: title, a date carousel (‹ ›) of "Mon – Fri $price" chips grouped by year.
   Find the chip by its text (e.g. "Jun 28 - Jul 2 $904") with the find tool, scroll to it, click. The drawer shows
   "Monday, Jun 28 – Friday, Jul 2, 2027" and cards **Interior / Ocean View / Balcony / Suite** with "Starting from $X
   /person, includes taxes & fees" and **Book Now**.
   - Date not in the carousel → try the ship's other itineraries → `status: "sailing_not_found"`.
5. **Book Now on the quote's type** (4x/2x "Ocean View Balcony" codes are under **Balcony**). This opens the booking flow
   (steps: Party Size → Room Selection → Add ons → Review → Guest Info → Pay). Nothing is held or reserved here.
6. **Party Size.** "Room 1 Configuration": **Adults (Age 13+)** and **Children (Age 0-12)** with −/+. Match the quote
   (kids 13+ count as adults). **Apply a promo code and exclusive rates** opens a panel with: Crown & Anchor/email verify,
   promo code, **State/province of residency** dropdown, **Seniors (55+)**, **Police & EMT**, **Military**. Always set
   **State/province of residency = the quote's `residency`, which defaults to Massachusetts** (owner rule: MA unless they
   say otherwise). Tick senior/police/military **only** if the quote used them. Close (×). Click **Continue to Room Selection**.
7. **Room Selection.** Tabs Interior / Ocean View / Balcony / Suite with "From $X". Under the tab, "N options available":
   guarantee cards first ("Royal chooses your … Balcony"), then named classes, each with "$X USD /person*" and
   "$Y Total/Room" and a **Select** (a radio; find it as "Select your <class>, Starting from …").
   Utopia Balcony (2026-12-06, 2 adults): Neighborhood View Balcony guarantee $2,065 · Ocean View Balcony guarantee $2,187
   · Boardwalk View Balcony $2,351 · Central Park View Balcony $2,404 · **Ocean View Balcony $2,621** · Ocean View with
   Large Balcony $3,041 · Connecting Ocean View Balcony $3,075 (totals per room). The class cards show **no codes**:
   pick the class that holds the code (4D/2D = "Ocean View Balcony"), then confirm the code on the next page.
8. **Room Location** ("Select the location"). Shows "Your stateroom" with the auto-picked cabin and a **code badge** (e.g.
   "4D"), a deck dropdown, "Filter by Avg/person price" chips (one per category on that deck), **Deck plan view** /
   **List view**. List view → **View all cabins**: rows `Room · Category · Location · Price/person · Select`.
   - Find the quote's code (and the client's cabin, if `sheet.quoted_cabin` is set) and click its **Select**.
   - Category = location: Utopia deck 6 Ocean View Balcony = **4D** Fwd/Aft ($1,311 pp), **2D** Mid ($1,380 pp).
   - Code not listed on any deck → `sold_out` with note "4D not offered for N guests" (the owner has seen only a
     guarantee offered for some party sizes).
9. **Read the price** from the left **Summary**: Cruise fare, Discounts (with promo names, e.g. "60% Off Second Guest",
   "Last Chance Cyber Sale"), Subtotal, Cruise Taxes & fees, **Total price** (also in the sticky bar "Taxes & fees
   included: $X USD"). Return `fare_plus_taxes` = Total price (it's fare − discounts + taxes; no perk charges on RC).
   `price_per_person` = the list's Price/person. Do **not** click "Continue to Add-ons", sign in or enter guest info.
10. **Screenshot** the summary to `cruise-tracker/screenshots/<quote-id>_<YYYY-MM-DD>.png` if the tools can save it;
    otherwise put the summary lines in the history notes.

## Shortcut
The Room Location URL is `/room-selection/room-location?…` and carries the whole state (groupId, sailDate, shipCode,
packageCode, destinationCode, selectedCurrencyCode, country, cabinClassType, roomIndex, r0a…r0J for guests/category/
cabin). The browser tool hides query values, so it isn't stored here. If the owner pastes that URL from a check, save it
on the quote as `rc_room_url` and try it first next time (fall back to steps 1–8 if it errors or shows a different date).

## Known quirks
- Cards in the search list carry badges like "Last Minute Cruise Deals", "**10% Off Resident Rate**", "Early Booking
  Bonus": resident rates exist, so `residency` can change the price. Default Massachusetts unless the owner states another.
- Prices on every step "include taxes and fees". The search list and date chips show the cheapest room per person.
- Onboard-credit offers from a quote (e.g. "$50 OBC") weren't shown in the public flow up to Room Location.
- The page fetch/XHR listener trick used on NCL is lost when the booking flow loads a new page; reading the visible
  Summary/list text was enough here.
- Reference (2026-12-06, 2 adults, residency left blank, before the MA rule): Utopia Jun 28 2027 4-night, 4D cabin 6708 Aft: fare $3,722, discounts
  −$1,317, taxes $215.96, total $2,620.96 ($1,311 pp). Cheapest balcony guarantee total $2,064.96.

## Troubleshooting (try before `royal-caribbean-skill-repair`)
| What you see | Likely cause | Do this |
|---|---|---|
| "ON VACATION" page | Cloud browser, or real maintenance | `blocked`; Chrome only; retry later |
| Ship filter not in list | Collapsed list | Ships → "View more" |
| Date chip not visible | Carousel off-screen | Find by text, scroll_to, click |
| Wrong cabin code badge on Room Location | Auto-pick took another category | List view → View all cabins → Select the right code; try other decks in the dropdown |
| Price differs from the sheet by a resident/senior % | Exclusive rate set or not set | Match the quote's residency/discount in the Party Size panel |
Only when none of these explains it is it a site change → `royal-caribbean-skill-repair`.

## Output
The result object in `cruise-quote-tracker` §2.
