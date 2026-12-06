# Cruise Price Tracker — Luke, start here

This kit teaches Claude Code on your MacBook to re-check the **public** price of your clients' booked cruises on
ncl.com and royalcaribbean.com, using **your own Chrome**, and to tell you when a price drops so you can ask the line to
reprice before final payment. It never logs in, never books, never touches payment pages and never changes anything with
the cruise line. You decide what to do with each result.

---

## Part 1 — Before you start (one time, ~10 minutes)

1. **Claude Code on the Mac.** Either:
   - the **Claude desktop app** (claude.ai/download) → sign in → the **Code** tab, or
   - Claude Code in **Terminal** (claude.com/claude-code has the one-line install). Run `claude update` if you already have it.
2. **Chrome + the Claude in Chrome extension.** Install "Claude" from the Chrome Web Store, pin it, open it once and sign
   in with the **same Claude account** as Claude Code.
3. **Connect Claude Code to Chrome.**
   - Terminal: start Claude Code with `claude --chrome`, or type `/chrome` inside a session and turn it on.
   - Desktop app: in the Code tab, turn on the Chrome connection for the session (Chrome must be open).
   - Not offered? Update Claude Code and the extension. Your plan needs Claude in Chrome access.
4. **Download both files** you were sent to your Mac: `cruise-tracker-kit.zip` and `AGENT.md`. Don't unzip; Claude does it.
5. Keep Chrome **open**, and the Mac awake, whenever checks run.

## Part 2 — Install the skills (one time)

1. Open Claude Code (desktop **Code** tab: start a new session in any folder, e.g. your home folder; or Terminal: `claude`).
2. **Attach both files** to your first message (drag them into the message box), or leave them in Downloads.
3. Copy everything in the grey box below, paste it as your message, and send.
4. Claude asks permission before unzipping and copying files: approve those.
5. When Claude says it's done, **start a new session in the `Cruise-Tracker` folder** (Part 3). The skills only load in
   a session opened in that folder.

### The setup prompt

```text
Hi Claude. I'm Luke, a travel agent. I've attached (or saved in ~/Downloads) two files: cruise-tracker-kit.zip and
AGENT.md. They install a Cruise Price Tracker: skills that re-check my clients' booked cruise prices on ncl.com and
royalcaribbean.com in my own Chrome (Claude in Chrome extension). Please install it:

1. Find both files (use the paths of my attachments if there are any, otherwise ~/Downloads). Don't open any cruise
   websites yet.
2. Unzip cruise-tracker-kit.zip and put the contents of its cruise-tracker-kit folder in ~/Cruise-Tracker (create it).
   If ~/Cruise-Tracker already exists, don't overwrite it: tell me what's different and ask first.
3. Compare my uploaded AGENT.md with ~/Cruise-Tracker/AGENT.md. If they differ, keep the newer one and tell me.
4. Check the install. These must exist in ~/Cruise-Tracker:
   AGENT.md, LUKE-START-HERE.md, CLAUDE.md, cruise-tracker/CLAUDE.md, cruise-tracker/quotes.json, the history folder,
   cruise-tracker/scripts/import-csv.cjs and ncl-check.cjs, and 5 skills in .claude/skills/ (cruise-quote-tracker,
   ncl-navigator, royal-caribbean-navigator, ncl-skill-repair, royal-caribbean-skill-repair), each with a SKILL.md.
   Tell me how many quotes are in quotes.json.
5. Run `cd ~/Cruise-Tracker && git init && git add -A && git commit -m "Install cruise tracker kit"` so every future
   skill change can be undone. If git isn't installed, macOS will offer the Command Line Tools: tell me to accept.
6. Check whether this session has Claude in Chrome tools. Tell me yes/no. If no, explain in plain words how to turn the
   Chrome connection on (claude --chrome or /chrome in Terminal; the Chrome toggle in the desktop app).
7. Optional backup for Norwegian checks without Chrome: ask me first. If I say yes, run `npm install playwright` and
   `npx playwright install chromium` in ~/Cruise-Tracker. If Node isn't installed, say so and skip it.
8. Finish with a short summary: what's installed where, what's missing, and the exact steps for my next session:
   open a NEW Claude Code session in ~/Cruise-Tracker with Chrome connected, switch to plan mode, and say
   "Read AGENT.md and start the handoff."
Don't start the AGENT.md interview in this session: the skills only load in a session opened in ~/Cruise-Tracker.
```

## Part 3 — First real session: the interview (~20–30 minutes)

1. Start Claude Code **in the Cruise-Tracker folder**, with Chrome connected and in **plan mode**:
   - Terminal: run `cd ~/Cruise-Tracker`, then `claude --chrome --permission-mode plan`
   - Desktop app: Code tab → new session → choose the **Cruise-Tracker** folder → turn Chrome on → switch the mode to
     **Plan** (or press Shift+Tab until it says plan mode).
2. Say: **`Read AGENT.md and start the handoff.`**
3. Claude asks short multiple-choice questions in about 5 rounds. Pick an option or type your own answer. Topics:
   your lines and volume; what "the same price" means to you (insurance, gratuities, packages, onboard credit, future
   cruise credit, kids, residency); how often to check; what counts as worth an alert; how reports should look; and how
   the skills should learn as you add new kinds of cruises (Part 6).
4. Claude writes a plan. Read it. Approve it, or tell Claude what to change.
5. Claude sets things up and runs a **test check** on two quotes with known prices (JO · Norwegian Aura, $3,977 on
   Dec 6, 2026; KN · Utopia of the Seas, $2,620.96). If those match, the tracker works on your Mac.
6. The first time Claude opens ncl.com and royalcaribbean.com, the Chrome extension asks you to **allow** each site. Allow them.

## Part 4 — Everyday use

Always start in the Cruise-Tracker folder with Chrome connected (plan mode isn't needed after the first session). Then
just talk to Claude. Things you can say:

| You say | What happens |
|---|---|
| `check my cruise quotes` | Checks every active quote, one at a time, in a Chrome tab. Reports drops first. |
| `check JO and KN` | Checks only those clients. |
| `did any prices drop?` | Same as a check, with a short drops-only report. |
| `track this: Norwegian Bliss Feb 13 2027, IA inside, 1 adult + child 10, total $2,922.90 incl. $116.90 insurance, final payment Oct 16 2026` | Adds a quote typed in chat. Claude asks one short question if something that changes the price is missing. |
| `import rows 22 and 23 from this sheet` (attach your Cruise Tracker CSV) | Imports sheet rows, shows anything that looks off (duplicates, missing totals, odd dates), then tracks them. |
| `list my quotes` | Table of tracked quotes with the last price found. |
| `JO is booked` / `close KN` | Marks a quote booked or closed. History is kept. |
| `the Royal Caribbean check failed` | Claude troubleshoots, then drafts a fix for you to approve. |

**Reading a report:**
- **Now** is the public price built **the same way** as your comparable total. For example, insurance is taken out,
  and NCL drink/dining charges are kept if the client kept those packages.
- **⬇️ drop:** worth asking the line to reprice, *before final payment*. Check perks and onboard credit didn't get worse.
- **⬆️ rise:** nothing to do. The client keeps their booked price.
- **sold out:** the exact category isn't on sale for that party any more. A nearby guarantee price may be shown as a
  reference only.
- **blocked:** the site showed a block or maintenance page. Nothing is wrong with your quote. Try again later.
- **"Learned: …"** a skill picked up something new during the check (see Part 6).

**Your sheet:** to add new bookings in bulk, export the Cruise Tracker sheet as CSV (File → Download → CSV) with the
same columns, attach it and say which rows to import.

## Part 5 — How it works (good to know)

- **Five skills** do the work:
  - **cruise-quote-tracker:** the front desk. It adds quotes, runs checks, writes history and reports.
  - **ncl-navigator** and **royal-caribbean-navigator:** step-by-step guides for each website. They say what to click,
    what the page should look like at each step, the fast routes found so far, and a troubleshooting table.
  - **ncl-skill-repair** and **royal-caribbean-skill-repair:** used only when a website really changed. They draft a fix
    in `cruise-tracker/proposals/` and **wait for your OK** before editing a navigator.
- **Where things are saved:** quotes in `cruise-tracker/quotes.json`, one history file per quote in
  `cruise-tracker/history/` (every check is a row; nothing is ever deleted), proof screenshots in
  `cruise-tracker/screenshots/` (kept about 60 days).
- **Comparing like with like:** Claude compares the website's price with your **comparable total**: what the client
  paid, minus insurance and add-ons, plus anything you've said to keep. Each quote remembers how its total was built.
- **Double-checking:** before reporting a price, Claude confirms the same ship, date, length and port, the party counted
  the line's way (Royal Caribbean counts 13+ as adults), residency (Massachusetts unless you say otherwise), the exact
  category code on screen, and a breakdown that adds up.
- **Pace:** one quote at a time, like a person browsing. At most once a day per quote unless you ask.
- **Limits:**
  - These are **public** prices. Your agent portal or the line may show different rates (past-guest, agency).
  - The cruise line decides whether to reprice. Most won't after final payment.
  - The Mac must be awake with Chrome open. Royal Caribbean blocks automated "cloud" browsers, which is why it runs in
    your Chrome.
  - Claude never guesses a price. If it can't check, it says so.

## Part 6 — Making the skills better as you add different cruises

Every check can teach the skills something. In the interview you choose how. Options, and what each costs you:

| Option | What it does | Trade-off |
|---|---|---|
| **Learning log** (on by default) | Any workaround that fixed a check is written into the website's skill, so it doesn't trip next time | Skills grow; tidy them every few months |
| **Cabin code map per ship** | Records which website card holds which category code (e.g. Aura "Balcony" = BF/BB/BA) | One extra minute on a ship's first check |
| **Golden test quotes** | A few known-good quotes re-checked after any skill change, to catch mistakes | A few extra checks after edits |
| **Approval level** | Tips added automatically, step changes need your OK *(current)*; or everything needs OK; or everything automatic | More OKs = safer, slower |
| **Comparison recipe per quote** | The first time a new add-on appears (cabana, Vibe, kids' soda, dining tier, FCC), Claude asks you once how to treat it and remembers | One question per new add-on type |
| **New cruise line** | First Celebrity/Carnival/Princess/MSC booking → Claude maps that site live and writes its navigator | First check on a new line is slow; some sites block automation |
| **Final-payment watch** | Warnings 30/14/7 days before final payment; more frequent checks near the deadline | More checks |
| **Guarantee / unavailable cabin rules** | Your rule for comparing guarantee bookings, or categories no longer offered | One-time decision |
| **Sheet round-trip** | Results come back in your sheet's columns, ready to paste in | None |
| **Scheduled checks** | Runs automatically (e.g. Mon/Wed/Fri morning) from the desktop app | Mac awake, Chrome open |

Change your mind any time: `change the approval level to …`, `turn on final-payment warnings`, `add Celebrity`.
To undo a skill change: `undo the last skill change` (that's why git was set up).

## Part 7 — If something goes wrong

| Problem | Fix |
|---|---|
| Claude says it has no Chrome tools | Chrome open? Extension signed in to the same account? Start with `claude --chrome` or type `/chrome`; in the desktop app turn the Chrome toggle on. Update both if the option is missing. |
| "check my cruise quotes" does nothing special | You're not in the Cruise-Tracker folder. Start a new session there. |
| Chrome asks to allow a site | Allow ncl.com / royalcaribbean.com. That's the extension's normal safety check. |
| A price looks wrong | Say `double-check KN`. Claude re-walks it and shows the breakdown. Check residency, guest ages and the category code. |
| "blocked" or a maintenance page | Try later. Don't ask Claude to get around it; it won't. |
| A check says "broken" | Claude troubleshoots first, then drafts a fix in `cruise-tracker/proposals/`. Read it and say yes or no. |
| You want to start over | Your data is in `~/Cruise-Tracker/cruise-tracker/`. Keep a copy before reinstalling. |
