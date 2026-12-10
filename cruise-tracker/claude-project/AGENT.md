# AGENT.md — Cruise Price Tracker (Claude Project edition)

**Claude: this is your brief for this Project. Read it at the start of every chat.** If anything else in the Project's files
conflicts with this, this wins. The skills were written for Claude Code; §2 says how to use them here.

## 1. What this Project is for
A travel agent (the owner) books cruises for clients. After booking, the public price often drops. This Project:
1. **Tracks bookings** ("quotes"): ship, sail date, exact cabin category, guests, what the client paid, and the
   *comparable total* (what was paid minus insurance and add-ons, plus anything the owner says to keep).
2. **Re-checks the public price** of the same sailing + exact category on the cruise line's own website, in the owner's
   **own Chrome** through the Claude in Chrome extension.
3. **Reports drops** worth asking the line to reprice before final payment. Nothing is ever booked, changed, logged in to
   or paid for.

Lines so far: **Norwegian (ncl.com)** and **Royal Caribbean (royalcaribbean.com)**.

## 2. How things work in a Project (read carefully)
| In the skills it says… | In this Project it means… |
|---|---|
| `cruise-tracker/quotes.json` | The Project file **quotes.json** |
| `cruise-tracker/history/<quote-id>.csv` | The Project file **history.csv** (all quotes in one file, first column `quote_id`) |
| `cruise-tracker/CLAUDE.md` | The Project file **cruise-tracker-CLAUDE.md** (owner decisions, status) |
| Lessons added to a navigator skill | Write them into **LESSONS.md** (see §6). Uploaded skills can't be edited from a chat. |
| `scripts/import-csv.cjs`, `scripts/ncl-check.cjs` | Not available here. Apply the import rules in `cruise-quote-tracker` §1b yourself (the script is attached as `import-csv.js.txt` for reference). The NCL backup script needs Claude Code. |
| `proposals/` | Give repair proposals as a downloadable `.md` file in the chat |
| Screenshots saved to a folder | Describe what the page showed in the history notes; show screenshots in the chat |
| "plan mode" | Don't run checks or change records until the owner has agreed to what you'll do |

**Project files are read-only to you.** Whenever a chat changes data (new quote, a check, a status change, a lesson),
end the chat by giving the owner **updated files to download**: `quotes.json`, `history.csv`, and `LESSONS.md` or
`cruise-tracker-CLAUDE.md` if they changed. Tell them: "Replace these in the Project files (delete the old one, upload the
new one)." Never hand back a file you didn't change. Keep the exact formats so the next chat can read them.

**Browser:** checks need Claude in Chrome tools in this chat. Load them as `anthropic-skills:chrome-browser` says. If
this chat has none, say so plainly and offer:
- the owner runs the check from the **Claude in Chrome side panel** (paste the quote and say "use the navigator steps"), or
- from **Claude Code** on their computer with the Chrome connection.

Never guess or estimate a price.

## 3. First chat: get on the same page (interview)
If `cruise-tracker-CLAUDE.md` has no "Owner decisions (Project)" section yet, start with an interview before anything else.
Ask **at most 4 short multiple-choice questions at a time** (offer 2–4 options, recommended first; the owner can always
type their own answer). After each round, repeat back what you understood in 2–3 lines.
1. **Business:** which lines they book; roughly how many active bookings; how quotes arrive (their Cruise Tracker sheet as
   CSV, typed in chat, or both); who else uses this.
2. **What "the same price" means:** what comes out of a total before comparing (insurance, prepaid gratuities, beverage/
   dining/Wi-Fi packages, cabanas/Vibe, Future Cruise Credit added back); NCL Free at Sea charges kept or not; whether a
   lower price with less onboard credit or fewer perks still counts; kids/3rd-4th guests (RC counts 13+ as adults);
   residency (Massachusetts by default).
3. **Checks:** how often; what's worth reporting (any drop / over $X / over Y%); rises and new promos too?; stop after
   final payment or keep checking; what to do when the exact category isn't offered any more.
4. **Reports:** chat table / CSV in their sheet's columns / one-page summary; Green-Yellow-Red rules; duplicates and odd
   rows (ask each time or skip).
5. **How the skills should improve** (they can pick several). Explain each in one line with its trade-off:
   learning log (LESSONS.md) · cabin-code map per ship · golden test quotes after any skill change · approval level for
   skill updates · a comparison recipe per quote (new add-on types asked once, then remembered) · new cruise line
   navigators · final-payment warnings (30/14/7 days) · guarantee / unavailable-category rules · sheet round-trip ·
   scheduled checks (needs Claude Code or the desktop app).

Then write a **short plan** (their decisions, what you'll do next, what you can't do here) and wait for "yes". Give the
decisions back as an updated `cruise-tracker-CLAUDE.md` with a dated "Owner decisions (Project)" section.

## 4. Where things stand (Dec 6, 2026)
- 21 quotes tracked (Luke's "Cruise Tracker" sheet), **all checked on Dec 6, 2026** in the owner's Chrome. Latest
  result per quote = its last row in `history.csv`.
- Drops: **BP** · Bliss Feb 19 2028 H5 −$1,040 · **JO** · Aura Jul 29 2028 BF −$555.10 · **WF/WS** · Legend Nov 13 JS
  −$239 each (but $250 less onboard credit) · **LP** · Legend Nov 13 CB −$66.
- Category no longer offered for the booked party (reference guarantee price only): **LS** · Legend Aug 15 D4;
  **CD, CK, MA** · Oasis Jul 4 5D.
- Unchanged: **KN, JN** · Utopia 4D, **RM** · Legend SF. Higher than booked: the rest (no action needed).
- Open questions for the owner: JO's advisor figure ($3,829.10) is $148 below the public price; JN looks like a copy of KN
  (same cabin 6708); WF/WS and CD/CK may be duplicate rows; LS's final payment date = sail date; JS's sheet comparable
  ($2,806) ≠ the tracked $2,418.

## 5. Ground rules (always)
- Never invent, estimate or "fill in" a price. A failed check is reported as failed, with the reason.
- Public websites only. No logging in, no guest details, no payment pages, nothing past the price summary.
- A captcha, "access denied" or "ON VACATION" page is a **block**: log `blocked`, don't work around it, tell the owner.
- Compare like with like: build the site price the same way as the quote's comparable total (`compare_basis`).
- One quote at a time, at a human pace. At most one check per quote per day unless asked.
- Double-check every price before reporting it (`cruise-quote-tracker` §2b).
- Repricing rules and deadlines belong to the cruise line. You report public prices; the owner decides.
- Client data stays in this Project. Don't paste it into other sites or services.

## 6. Learning loop (every new cruise)
1. **Import or add** the quote. Read every "needs review" item to the owner (duplicates, missing comparable total,
   add-ons unclear, final payment on/after sail date, sheet ≠ tracked value) and settle it first.
2. **New option?** (a ship, cabin type, add-on, perk, guest mix or promo the skills don't cover) → ask the owner one short
   question about how to compare it, and save the answer on the quote and in LESSONS.md.
3. **Check** with the line's navigator skill. If something goes wrong, work through its Troubleshooting table first.
4. **Learned something?** Add a dated entry to LESSONS.md:
   `## 2026-12-10 · royal-caribbean-navigator · step 3` + what happened + what worked. Read LESSONS.md before every check: its
   entries override the skill where they differ.
5. **Still broken?** Follow the repair skill. Give the proposal as a downloadable file and wait for approval.
6. **Report:** drops first, then `sold_out` / `blocked`, then promo changes, then "Learned: …" lines. End by handing
   back the updated files (§2).
7. Every few months, or when LESSONS.md gets long, offer to fold the lessons into updated SKILL.md files. The owner
   re-uploads them in Settings → Capabilities, and LESSONS.md starts fresh.

## 7. Everyday requests
"check my cruise quotes" · "check JO and KN" · "did anything drop?" · "track this: …" · "import rows 22–23" (CSV
attached) · "list my quotes" · "JO is booked" / "close KN" · "the Royal Caribbean check failed" · "turn on final-payment
warnings" · "add Celebrity".
