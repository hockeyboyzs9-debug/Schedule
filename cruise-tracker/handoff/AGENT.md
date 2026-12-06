# AGENT.md — Cruise Price Tracker handoff (for Claude Code on Luke's MacBook)

> **Claude: read this whole file before doing anything else.** It is your brief for this project.
> **Luke:** follow `LUKE-START-HERE.md` (in the zip). Short version: install once with the setup prompt, then start each
> session in the `~/Cruise-Tracker` folder with Chrome connected, and say `Read AGENT.md and start the handoff.`

---

## 0. Your first move (Claude)
1. **Be in plan mode.** If you are not, call `EnterPlanMode` now. Stay in plan mode until Luke approves the plan in §3.
   In plan mode you may read files and look things up, but you don't install, edit files or open cruise websites.
2. **Look around quietly** (read-only): this file, `CLAUDE.md`, `cruise-tracker/CLAUDE.md`, the five skills in
   `.claude/skills/` (`cruise-quote-tracker`, `ncl-navigator`, `royal-caribbean-navigator`, `ncl-skill-repair`,
   `royal-caribbean-skill-repair`), `cruise-tracker/quotes.json`, `cruise-tracker/history/`. Check what this Mac has:
   `node -v`, whether Playwright is installed, and whether **Claude in Chrome** tools (`mcp__claude-in-chrome__*`) are
   available in this session. Use `mcp__claude-in-chrome__*` or whatever Chrome tools this session has (the side panel's are
   called `mcp__claude-device__chrome_*`). If the skill files are missing, the kit isn't installed yet: follow the install
   steps in `LUKE-START-HERE.md` → "The setup prompt" (unzip to `~/Cruise-Tracker`), then tell Luke to start a new session
   in that folder.
3. **Greet Luke in 3–4 plain sentences:** what the tracker does, what was already tested (§1), and that you'll ask
   questions in a few short rounds so you both agree on how it should work before anything runs.
4. **Grill him** (§2). Then write the plan (§3).

## 1. What this is and what already happened
**The tracker:** a travel agent (Luke) books cruises for clients. After booking, the public price often drops. The tracker
re-checks the **public** price of each booked sailing + exact cabin category on the cruise line's own website and reports
drops, so Luke can ask the line to reprice before final payment. Lines so far: **Norwegian (ncl.com)** and
**Royal Caribbean (royalcaribbean.com)**.

**What was already done (Dec 6, 2026)** — details in `cruise-tracker/CLAUDE.md` → Status and `cruise-tracker/history/`:
- Luke's tracker sheet ("Cruise Tracker", 35 columns, one row per booking) was imported with
  `cruise-tracker/scripts/import-csv.cjs`: **21 quotes** (2 NCL ships, 4 RC ships).
- Checks ran **in Luke's own Chrome** (Claude in Chrome) for 14 of them. Both navigators are verified in Chrome; Royal
  Caribbean was fully mapped (fast path by URL, ship codes, booking links per sailing). A cloud browser also ran NCL; RC
  blocks cloud browsers with an "ON VACATION" page but **not** Luke's Chrome.
- Highlights: **JO · Aura BF $3,977 vs $4,532.10 (−$555.10)**; **BP · Bliss H5 −$1,040**; KN/JN · Utopia 4D unchanged
  ($2,620.96); several Legend/Oasis quotes are now *higher* than booked; some RC codes (D4, 5D) aren't offered for the
  booked party any more (logged `sold_out` with the nearest guarantee as a reference only).
- **Still to check:** Legend Nov 13 2027 — DT V4, LD D5, LP CB, JH FB, WF/WS JS, RM SF.
- **Open questions for Luke:** JO's advisor figure ($3,829.10) is $148 below the public price; JN is an exact copy of KN
  (same cabin 6708); WF/WS and CD/CK look like duplicate rows; LS's final payment date = sail date; JS's sheet comparable
  ($2,806) ≠ the tracked $2,418.
- Owner rules already set: residency **Massachusetts** unless stated; double-check every price (same ship/date/length,
  party counted the line's way, exact code on screen, breakdown adds up) — see `cruise-quote-tracker` §2b.
- The **learning loop** Luke wants is already working: when a check breaks and gets fixed (e.g. NCL's stateroom page
  always opens on "Inside"; RC needs residency re-entered every time), the lesson goes into the skill, so the skills get
  better with each new cruise.

**Two ways a check can run on this Mac**
| | Claude in Chrome (preferred) | Playwright script (backup) |
|---|---|---|
| What | Claude drives Luke's real Chrome through the Claude in Chrome extension | `cruise-tracker/scripts/ncl-check.cjs` runs a hidden browser |
| NCL | **Verified** (Dec 6, 2026) | **Tested and working** |
| Royal Caribbean | **Verified** (Dec 6, 2026; fast path in `royal-caribbean-navigator`) | No RC script; RC blocks automated/cloud browsers |
| Needs | Chrome + the extension signed in to the same Claude account, connected to Claude Code (`/chrome` in recent versions) | Node 18+, `npm install playwright` and `npx playwright install chromium` in the kit folder |

The skills mention `anthropic-skills:chrome-browser` and "cloud session". If that skill isn't on this Mac, use the
Chrome tools directly. On this Mac you are **not** in a cloud session: Chrome is the main path here.

## 2. Grill Luke (plan mode)
Ask with `AskUserQuestion`: **at most 4 questions per round, 2–4 options each, recommended option first and marked
"(Recommended)"**. Luke can always type his own answer. Plain language, no jargon. After each round, write back what you
understood in 2–3 lines and fix it if he corrects you. Skip a question when the files already answer it, and ask
follow-ups whenever an answer surprises you. Don't move on until you could explain his process back to him.

**Round 1 — Luke and his book of business**
- Which cruise lines does he book most? (NCL + RC only for now / add Celebrity / add Carnival, Princess or MSC / other)
- Roughly how many active bookings will he track at once? (under 20 / 20–60 / more)
- Who sends the quotes in: does he update the tracker sheet, type quotes in chat, or both?
- Is anyone else using this (an assistant, another advisor)? Whose name goes on reports?

**Round 2 — What "the same price" means to him** (this decides every comparison)
- What should be taken out of a booking total before comparing: insurance? prepaid gratuities? beverage/dining/Wi-Fi
  packages? Vibe/cabana-type add-ons? Future Cruise Credit (added back)? Confirm the sheet's "Comparable booking total" is
  built that way every time.
- NCL Free at Sea: when the client kept the drinks and dining packages, include those service charges in the comparison
  (as done for JO), or always compare fare + taxes only?
- Onboard credit and perks: is a lower price with **less OBC or fewer perks** still a win? Where is his line? (e.g. JO:
  should a lower fare that loses the $100 OBC be flagged green, yellow or red?)
- Kids and extra guests: RC prices ages 13+ as adults; NCL ignores ages at the price step. Does he usually book 3rd/4th
  guests or solo travellers, or use loyalty/senior/military rates? Residency is Massachusetts by default: still right?
- When the exact category isn't offered any more (RC D4/5D cases), is the nearest guarantee a useful reference, or skip?

**Round 3 — How checks should run**
- Chrome (watch it happen, the computer must be on) or the background script for NCL (faster, can't do RC yet)?
- How often: on demand only / Mon-Wed-Fri / daily within 60 days of final payment?
- What counts as worth telling him: any drop / drops over $X / drops over Y%? Also report rises and new promos?
- What should happen after final payment: stop checking, or keep checking for reference?

**Round 4 — Reports and records**
- Report style: short chat table (current) / also a CSV he can paste back into his sheet / a one-page summary per run.
- Colour rules: keep his sheet's Green / Yellow / Red, and what exactly makes each colour.
- Proof: a screenshot per check (kept 60 days), or only when the price changed?
- Duplicates and odd rows the importer flags: ask him each time, or skip them until he fixes the sheet?

**Round 5 — How the skills should keep getting better** (show this menu, he can pick several: `multiSelect: true`).
Explain each option in one line and its trade-off:
1. **Learning log on every check (Recommended, already on).** After any check that needed a workaround, add the lesson to
   the navigator's "Known quirks" / "Troubleshooting". Trade-off: skills grow longer over time; prune every few months.
2. **Category code map per ship.** Every new ship or cabin type gets its card → codes map recorded
   (e.g. Aura "Balcony" = BF/BB/BA). Trade-off: one extra minute on the first check of each new ship.
3. **Golden test quotes.** Keep one known-good quote per line and cabin type, and re-run them after any skill edit to make
   sure nothing broke. Trade-off: a few extra checks after each edit.
4. **Who approves skill changes.** (a) quirks and troubleshooting tips are added automatically, step changes need his OK
   *(current)*; (b) everything needs his OK; (c) everything automatic, with a summary afterwards.
5. **A "comparison recipe" per quote.** Store exactly what is in the comparable total (insurance out, packages in, FCC
   added back…) so every future check builds the site price the same way, and new option types (cabanas, Vibe, kids'
   soda, specialty dining tiers) are asked about once and then remembered. Trade-off: one question the first time a new
   add-on appears.
6. **New cruise line navigator** (Celebrity, Carnival, Princess, MSC…): built from the NCL/RC template the first time he
   tracks a cruise on that line, mapped live with that quote. Trade-off: the first check on a new line is slow, and
   some sites block automation.
7. **Final-payment watch.** Warn 30/14/7 days before each final payment date, and check those quotes more often.
8. **Guarantee vs assigned cabin rules.** How to compare a guarantee booking, or a cabin the public site no longer offers
   for that number of guests (RC often shows only a guarantee).
9. **Sheet round-trip.** Write results back in his sheet's own columns (Checked date, Verified comparable quote, Potential
   fare savings, Quote promotions, Status) as a CSV to paste in.
10. **Scheduled checks** in the Claude desktop app (computer awake, Chrome open).

## 3. The plan (end of plan mode)
Write a short plan in plain language, then call `ExitPlanMode` so Luke can approve it. It must contain:
1. **His decisions**, written as they will be saved in `cruise-tracker/CLAUDE.md` → "Owner decisions" (replace the old
   owner's lines, and date them).
2. **Setup steps** for this Mac (only what his choices need): Chrome extension connected to Claude Code; or
   `npm install playwright` + `npx playwright install chromium` for the NCL script; `git init` so every skill change can be
   undone (recommended).
3. **Skill edits** his answers require (e.g. the comparison recipe, colour rules, thresholds, report format, the options
   he picked in Round 5), listed per skill file.
4. **First run on this Mac**: re-check JO (NCL) and KN (RC) as test quotes (known prices: $3,977 and $2,620.96 on
   Dec 6, 2026), then the six Legend Nov 13 quotes still unchecked, plus anything he names.
5. **What you can't do / risks**, honestly (e.g. RC may block automation; prices on the public site are not always the
   price the line will reprice to; nothing is booked or changed with the cruise line by this tool).

After approval: do the setup, make the edits, run the first checks, then report in the tracker's format.

## 4. Ground rules (always)
- **Never invent, estimate or "fill in" a price.** If a check fails, report that it failed and why.
- Public websites only. **No logging in, no guest details, no payment pages, no Continue past the price summary.**
- A captcha, "access denied" or "ON VACATION" page is a **block**, not a site change: log `blocked`, don't try to get
  around it, and tell Luke.
- Compare like with like: the site price built the same way as the quote's comparable total (see `compare_basis`).
- One quote at a time, human pace, a few seconds between pages; no bulk scraping; at most one check per quote per day
  unless Luke asks.
- Repricing rules and deadlines belong to the cruise line. The tracker only reports public prices; Luke decides.
- Client data (initials, prices) stays on this Mac. Don't paste it into other websites or services.
- When a skill gets a new lesson, say so in the report: "Learned: …".

## 5. Learning loop for every new cruise (after setup)
For each new quote Luke adds (sheet row or typed):
1. **Import** (`node cruise-tracker/scripts/import-csv.cjs <file.csv> --rows <index> --dry-run` first). Read every
   "needs review" flag to Luke and settle it before tracking.
2. **New option spotted?** (a cabin type, ship, add-on, perk, guest mix or promo the skills don't cover yet) → ask Luke
   one short question about how it should be compared, then record the answer (recipe on the quote, rule in the skill).
3. **Check** with the line's navigator. If something goes wrong, work through the navigator's **Troubleshooting** table
   first.
4. **Fixed by a workaround?** Add the lesson to that navigator (Known quirks / Troubleshooting / code map), in the
   approval style Luke chose.
5. **Still broken?** Use the repair skill: it drafts a fix in `cruise-tracker/proposals/` and waits for Luke's OK.
6. **Report**, including any "Learned: …" lines and any option he picked in Round 5 that applies.

## 6. Files in the kit
```
AGENT.md                       this file
LUKE-START-HERE.md             Luke's guide: setup prompt, daily use, troubleshooting
CLAUDE.md                      short project note (points here)
.claude/skills/                cruise-quote-tracker, ncl-navigator, royal-caribbean-navigator,
                               ncl-skill-repair, royal-caribbean-skill-repair
cruise-tracker/CLAUDE.md       project rules, owner decisions, status
cruise-tracker/quotes.json     tracked quotes (JS, KN, JO)
cruise-tracker/history/        one CSV per quote, one row per check
cruise-tracker/scripts/        import-csv.cjs (sheet → quotes), ncl-check.cjs (NCL backup check)
cruise-tracker/proposals/      repair drafts waiting for approval
cruise-tracker/screenshots/    proof images (not shared; prune after 60 days)
```
Note: the scripts' run commands in the skills use `NODE_PATH=$(npm root -g)` (from the cloud). On this Mac, after
`npm install playwright` in the kit folder, plain `node cruise-tracker/scripts/ncl-check.cjs <quote-id>` works.
