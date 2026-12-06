---
name: cruise-quote-tracker
description: Track cruise quotes for a travel agent and re-check their public prices on Norwegian (ncl.com) and Royal Caribbean (royalcaribbean.com). Use whenever the user types a cruise quote to track ("track this: Icon of the Seas Mar 14 2027 balcony 4D 2 adults $4,310"), asks to check/re-check cruise prices, asks "did any prices drop", wants to list, close or remove tracked quotes, or a scheduled price check fires. Calls the per-line navigator skills and, on breakage, the repair skills.
---

# Cruise quote tracker

Project folder: `cruise-tracker/` (read its `CLAUDE.md` first). Checks run in the user's **own Chrome via the Claude in
Chrome extension** — read `anthropic-skills:chrome-browser` before the first browser step. If the Chrome tools aren't
available in this session (e.g. a cloud session), say so and stop; never invent or estimate a price.

## 1. Add a quote
Parse the user's text into a record and append it to `cruise-tracker/quotes.json` → `quotes[]`:

```json
{
  "id": "rc-icon-20270314-4d",          // <line>-<ship-slug>-<yyyymmdd>-<category>
  "line": "royal-caribbean",             // "royal-caribbean" | "ncl"
  "ship": "Icon of the Seas",
  "sail_date": "2027-03-14",
  "nights": 7,
  "departure_port": "Miami",
  "itinerary": "Eastern Caribbean",      // optional, helps pick the right sailing
  "cabin_type": "Balcony",               // Inside | Oceanview | Balcony | Suite | Haven/Suite class etc.
  "category_code": "4D",                 // exact code if known; null if the quote was "cheapest balcony"
  "guests": [{"age": 40}, {"age": 38}],
  "residency": "FL",                     // state/country; affects price
  "discounts": [],                       // e.g. "senior", "military", "loyalty:Diamond" — only if the quote used them
  "quoted_price": 4310.00,
  "price_basis": "total",                // "total" | "per_person"
  "includes_taxes": true,                // true | false
  "currency": "USD",
  "quoted_on": "2026-12-06",
  "client_ref": "Smith",                 // optional, the agent's label
  "status": "active",                    // active | booked | expired | closed
  "cabin_assignment": "assigned",        // assigned | guarantee
  "price_components": {                  // what the agent's total contains
    "insurance": 116.90, "prepaid_gratuities": 0, "onboard_credit": 0,
    "addons": {"specialty_dining": 60}, "addons_in_total": true
  },
  "cruise_fare_to_compare": 2806.00,     // total minus insurance / gratuities / add-ons in it; this is what the website price is compared to
  "final_payment_due": "2026-10-16",
  "notes": ""
}
```

The user's intake template (client initials, ship, sail date, cabin code + assigned/guarantee, guests with kids' ages,
total incl. taxes/fees, insurance, prepaid gratuities, OBC, FCC/add-ons/perks, final payment due) maps onto these fields.
**Always compare the website's cruise fare (incl. taxes/fees) to `cruise_fare_to_compare`**, never to a total that
contains insurance or add-ons. If `addons_in_total` is unknown, ask. If `final_payment_due` has passed, tell the user
that cruise lines generally don't reprice after final payment, and track only if they still want to.

Rules:
- Ask **one short message** only for missing fields that change the price: ship, sail date, cabin type/category,
  number and ages of guests, residency, whether the price is per person or total and with or without taxes.
  Sensible defaults to state (not ask): 2 adults, USD, the user's usual residency once known.
- Echo the stored quote back as one line so the user can spot a mistake.
- Mark quotes `expired` automatically once `sail_date` has passed.

## 2. Run checks
For each `active` quote (or the ones the user named):
1. Follow the line's navigator in Chrome: `ncl-navigator` or `royal-caribbean-navigator`, with the quote record.
2. The navigator returns a **result**:
   ```json
   {"status": "ok|sold_out|sailing_not_found|broken",
    "fare_plus_taxes": 2718, "fare": 2178, "taxes_and_fees": 540, "perks_charges": 576, "site_grand_total": 3294,
    "price_per_person": 1359, "includes_taxes": true, "currency": "USD",
    "category_code": "4D", "promo_text": "60% off 2nd guest", "screenshot": "cruise-tracker/screenshots/<id>_<date>.png",
    "broken_step": null, "notes": ""}
   ```
3. Compare `fare_plus_taxes` with the quote's `cruise_fare_to_compare`. Convert to the quote's basis (total vs per person, with/without taxes) before comparing. If the site's basis
   can't be matched (e.g. taxes not shown), say so in notes and compare like with like only.
4. Append a row to `cruise-tracker/history/<id>.csv` (create with header if missing):
   `checked_at,status,price_found,quoted_price,change,change_pct,promo_text,screenshot,notes`
5. If `status` is `broken`: stop checking that line, call its repair skill (`ncl-skill-repair` /
   `royal-caribbean-skill-repair`) with the quote and the navigator's failure report. Continue with the other line.

Pace: one quote at a time, no parallel tabs, a few seconds between pages. Don't re-check a quote more than once a day
unless the user asks.

## 3. Report
Lead with drops. Plain-language table:

| Client / cruise | Quoted | Now | Change | |
|---|---|---|---|---|
| Smith · Icon of the Seas · Mar 14 2027 · 4D | $4,310 | $4,199 | −$111 (−2.6%) | ⬇️ Price drop — consider repricing |

- `sold_out` → "Category 4D no longer available" (not a price change).
- `sailing_not_found` → "Sailing not found — check date/ship" (not a price change).
- `broken` → "Couldn't check — site changed; repair proposal in `cruise-tracker/proposals/…`".
- Mention promo changes even when the price didn't move (a new perk can be worth repricing for).
- Remind: repricing rules and final-payment deadlines are set by the cruise line; the tracker only reports public prices.

## Other commands
- "list my quotes" → table of active quotes with last checked price.
- "booked / close / remove <quote>" → set `status`; never delete history.
