# Setting up the Cruise Price Tracker as a Claude Project (claude.ai)

About 15 minutes. You need a Claude plan that includes Projects, Skills and Claude in Chrome.

## What's in the zip
```
1-skills/                  upload each zip as a skill (step 2). Don't unzip them.
  cruise-quote-tracker.zip         the front desk: add quotes, run checks, report
  ncl-navigator.zip                step-by-step Norwegian website guide
  royal-caribbean-navigator.zip    step-by-step Royal Caribbean website guide
  ncl-skill-repair.zip             fixes the Norwegian guide when the site changes
  royal-caribbean-skill-repair.zip same for Royal Caribbean
2-project-files/           upload all of these to the Project (step 4)
  AGENT.md                         Claude's brief for this Project (read every chat)
  cruise-tracker-CLAUDE.md         owner decisions and status
  quotes.json                      your 21 tracked bookings
  history.csv                      every price check so far (Dec 6, 2026)
  LESSONS.md                       what Claude learns about the sites (starts empty)
  import-csv.js.txt                the sheet-import rules, for reference
3-project-instructions.txt  paste into the Project's instructions (step 3)
SETUP.md                    this file
```

## Step 1: Turn on what the skills need
1. claude.ai → your initials (bottom left) → **Settings** → **Capabilities**.
2. Turn on **Code execution and file creation**. Skills need it, and it lets Claude hand you updated files.
3. Install the **Claude in Chrome** extension in Chrome (Chrome Web Store → "Claude"). Sign in with the same account.

## Step 2: Upload the 5 skills (account-wide, one time)
1. Settings → **Capabilities** → **Skills** → **Upload skill**.
2. Pick `1-skills/cruise-quote-tracker.zip`. Repeat for the other 4 zips.
3. Make sure all 5 are switched **on**.
4. **Avoid doubles:** if you see older cruise skills or plugins (`cruise-price-tracker`, `cruise-site-navigator`,
   `browser-playbook-repair`), switch them **off**. Otherwise two sets of instructions compete. The 5 new ones are the
   newest and most detailed (all 21 checks, Royal Caribbean fast path, Legend code map).

Skills belong to your account, not to one Project, so they also work in other chats. The Project gives them your data.

## Step 3: Create the Project
1. claude.ai → **Projects** → **Create project**. Name: "Cruise Price Tracker".
2. Open **Instructions** (Set project instructions), paste everything in `3-project-instructions.txt`, and save.

## Step 4: Add the Project files
In the Project's **Files / Project knowledge** panel, upload everything in `2-project-files/`.

## Step 5: First chat (the interview)
Open a new chat in the Project and say:

> **Read AGENT.md and start.**

Claude interviews you in a few short multiple-choice rounds: what counts as the same price, how often to check, what's
worth reporting, report style, and how the skills should learn. Then it shows a plan. Say yes or change it. At the end
it gives you an updated `cruise-tracker-CLAUDE.md` to replace in the Project files.

## Everyday use
Open a chat **in the Project**, with Chrome open. Things to say:

| You say | What happens |
|---|---|
| `check my cruise quotes` | Checks each active quote in a Chrome tab, one at a time; drops first |
| `check JO and KN` | Only those clients |
| `track this: Utopia of the Seas Jun 28 2027, 4D balcony, 2 adults, $2,838.96 incl. $218 insurance, final payment Apr 14 2027` | Adds a booking |
| `import rows 22 and 23` + attach your Cruise Tracker CSV | Adds sheet rows; flags anything odd first |
| `list my quotes` | Table with the last price found |
| `JO is booked` / `close KN` | Changes the status; history is kept |
| `the Royal Caribbean check failed` | Troubleshoots, then drafts a fix for your OK |

**After every chat that changed something**, Claude gives you new versions of `quotes.json`, `history.csv` and maybe
`LESSONS.md` or `cruise-tracker-CLAUDE.md`. In the Project files, **delete the old file and upload the new one**. This is
the one manual step: a Project can't save files by itself.

## Good to know
- **Chrome connection.** The checks need Claude in Chrome tools in the chat. If Claude says it has none, open the Claude
  in Chrome side panel and run the check there ("check KN using the Royal Caribbean navigator"). Or use Claude Code on
  your computer with Chrome connected: the earlier zip kit for Luke covers that. Claude never guesses a price.
- **The first time** Claude opens ncl.com or royalcaribbean.com, the extension asks you to allow the site. Allow it.
- **Comparing like with like:** the public price is built the same way as your comparable total (insurance out, packages
  in if the client kept them). Royal Caribbean counts ages 13+ as adults. Residency defaults to Massachusetts.
- **How the skills learn:** lessons go into LESSONS.md, which Claude reads before every check. Every few months,
  Claude can fold them into new skill zips for you to re-upload (Settings → Capabilities → Skills: delete the old one,
  upload the new one).
- **Limits:** public prices only (not agent or past-guest rates); the line decides on repricing (usually not after final
  payment); Chrome must be open; no automatic schedule inside a Project (use Claude Code or the desktop app for that).

## Something wrong?
| Problem | Fix |
|---|---|
| Claude doesn't seem to know the tracker | Chat is outside the Project, or the skills are off. Open the chat inside the Project; check Settings → Capabilities → Skills. |
| "No Chrome tools" | Chrome open, extension signed in to the same account. Otherwise use the side panel or Claude Code. |
| A price looks wrong | Say `double-check KN`. Claude shows the breakdown; check residency, ages and the category code. |
| "blocked" | The site showed a block or maintenance page. Try later. Claude won't work around it. |
| Old data showing | You didn't replace a file after the last chat. Upload the newest `quotes.json` / `history.csv`. |
