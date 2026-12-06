---
name: cruise-quote-tracker
description: Track cruise quotes for a travel agent and re-check their public prices on Norwegian (ncl.com) and Royal Caribbean (royalcaribbean.com). Use whenever the user types a cruise quote to track ("track this: Icon of the Seas Mar 14 2027 balcony 4D 2 adults $4,310"), asks to check/re-check cruise prices, asks "did any prices drop", wants to list, close or remove tracked quotes, or a scheduled price check fires. Calls the per-line navigator skills and, on breakage, the repair skills.
---

# Cruise quote tracker

Project folder: `cruise-tracker/` (read its `CLAUDE.md` first). Checks run in the user's **own Chrome via the Claude in
Chrome extension** — read `anthropic-skills:chrome-browser` before the first browser step. The Claude in Chrome **side
panel** counts: its `mcp__claude-device__chrome_*` tools work even when the session itself runs in the cloud. If no Chrome
tools are available, say so; NCL can still run with the backup script
`cruise-tracker/scripts/ncl-check.cjs` (Royal Caribbean blocks cloud browsers). Never invent or estimate a price.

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
  "residency": "MA",                     // state/country; affects price. Default MA (owner rule)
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

### 1b. Import from the owner's tracker sheet (CSV)
The owner keeps a sheet ("Cruise Tracker") with these columns: `index, Client ID, Cruise line, Ship, Sail date, Category
code, Cabin description, Assignment, Adults, Children and ages, Currency, Original total, Insurance, Prepaid gratuities,
Comparable booking total, Final payment due, Original rate and deposit terms, Original onboard credit, Original perks,
Eligible targeted offers, Checked date (ET), Official source, Quoted cabin, Verified comparable quote, Potential fare
savings, Quote promotions, Quoted onboard credit, Quote deposit terms, Repricing eligibility, Status, Separate add-ons,
Intake notes, Reported new full total, Reported full-price difference, Advisor price breakdown`.
1. Dry run first: `node cruise-tracker/scripts/import-csv.cjs <file.csv> --rows <index,…> --dry-run` (omit `--rows` for all).
2. Read every "needs review" line to the user (duplicate rows, add-ons unclear, final payment on/after sail date,
   comparable total missing, sheet value ≠ tracked value). Then run it without `--dry-run`.
3. The importer never overwrites a quote already tracked (same line + ship + date + category + client): it refreshes the
   `sheet` snapshot and reports differences. The `sheet` block holds the owner's earlier checks; they are not our history.
4. `compare_basis`: the sheet's "Comparable booking total" is what we compare to. If its intake notes say it **retains**
   NCL beverage/dining packages, the importer sets `compare_basis: "fare_plus_taxes_plus_perk_charges"` and
   `perk_charges_in_compare: ["beverage","dining"]`, so the site price is built the same way.
A new row with the same columns, pasted in chat, goes through the same script (save it to the scratchpad as CSV with the
header row first).

Rules:
- Ask **one short message** only for missing fields that change the price: ship, sail date, cabin type/category,
  number and ages of guests, whether the price is per person or total and with or without taxes.
  Sensible defaults to state (not ask): 2 adults, USD, **residency Massachusetts (MA)**.
- **Residency rule (owner, 2026-12-06): always use Massachusetts unless the owner states another state for that quote.**
  A quote with no residency gets `"MA"`; set it on every site that asks (Royal Caribbean's "State/province of residency").
  Only an explicit state from the owner overrides it.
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
3. Compare `compare_price` (built per the quote's `compare_basis`; equals `fare_plus_taxes` by default) with the quote's
   `cruise_fare_to_compare`. Convert to the quote's basis (total vs per person, with/without taxes) before comparing. If the site's basis
   can't be matched (e.g. taxes not shown), say so in notes and compare like with like only.
4. Append a row to `cruise-tracker/history/<id>.csv` (create with header if missing):
   `checked_at,status,price_found,quoted_price,change,change_pct,promo_text,screenshot,notes`
5. `blocked` (a bot-block or "ON VACATION" page, captcha, access denied) is **not** `broken`: log it, don't repair,
   tell the user where it can run instead.
   Before calling a repair skill, work through the navigator's **Troubleshooting** table; when a fix is found that way,
   add the lesson to the navigator's "Known quirks"/"Troubleshooting" (the owner asked for this) and mention it in the report.
6. If `status` is still `broken`: stop checking that line, call its repair skill (`ncl-skill-repair` /
   `royal-caribbean-skill-repair`) with the quote and the navigator's failure report. Continue with the other line.

Pace: one quote at a time, no parallel tabs, a few seconds between pages. Don't re-check a quote more than once a day
unless the user asks.

## 2b. Double-check every quote (owner asked, 2026-12-06)
Before reporting a price, confirm it is the same trip the client booked:
- Ship, sail date **and** weekday/length/port match (Royal Caribbean drawer: "Sunday, Mar 7 – Sunday, Mar 14, 2027").
- Party priced as the cruise line counts it (RC: 13+ = adult; NCL: N guests, ages not asked) and residency set (MA default).
- Exact category code is on screen (RC Room Location badge / list row; NCL price-summary `pricedCategoryCode`), and the
  client's cabin number if known. If the code isn't offered, report `sold_out` and give the nearest guarantee as a
  reference price, clearly labelled — never as the client's price.
- The breakdown adds up (fare − discounts + taxes = total; NCL fare + taxes + listed perk charges = site Total).
- Compare with the sheet's last check (`sheet.verified_comparable`): a difference means either a real change or a
  different party/residency/code — say which.
- Group quotes by sailing + party size: one walk-through covers every client with that sailing and party (e.g. Legend
  Nov 13 2-adult balcony = RC, ST, VH, LP). Same cabin + same price for two clients → likely duplicate row; say so.
- Compare the quote's `final_payment_due` with the "Balance due" a new booking shows; flag a mismatch.

## 3. Report
Lead with drops. Plain-language table:

| Client / cruise | Quoted | Now | Change | |
|---|---|---|---|---|
| Smith · Icon of the Seas · Mar 14 2027 · 4D | $4,310 | $4,199 | −$111 (−2.6%) | ⬇️ Price drop — consider repricing |

- `sold_out` → "Category 4D no longer available" (not a price change).
- `sailing_not_found` → "Sailing not found — check date/ship" (not a price change).
- `broken` → "Couldn't check — site changed; repair proposal in `cruise-tracker/proposals/…`".
- `blocked` → "Couldn't check from here — run in Chrome".
- Also check the quote's own arithmetic (total − insurance − add-ons = comparable) and the advisor's reported numbers
  in the `sheet` block; point out anything that doesn't add up or differs from the public price.
- Mention promo changes even when the price didn't move (a new perk can be worth repricing for).
- Remind: repricing rules and final-payment deadlines are set by the cruise line; the tracker only reports public prices.

## Other commands
- "list my quotes" → table of active quotes with last checked price.
- "booked / close / remove <quote>" → set `status`; never delete history.
