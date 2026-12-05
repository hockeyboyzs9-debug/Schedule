# Changelog

## 0.6.0 — 2026-12-05 · Step 5: business
- Team → Business: cash, season books (tickets, concessions, merch, media share, sponsors, playoff gates vs payroll, staff, operations), fan interest and attendance.
- Ticket price with a live crowd/gate preview; fan interest follows results and prices.
- Sponsors: offers each season (better when fans are excited), up to 3 at once, with playoff bonuses.
- Facilities: training center (faster development), medical (quicker injury recovery), arena (more spending and demand).
- Money-minded owners now ask for a profit; past seasons' business results are kept.

## 0.5.0 — 2026-12-05 · Step 4: staff, owner, firing, media
- Fictional staff for every team (head coach, development, goalie, AHL coaches, director of scouting) with real effects on games, development and scouting. Team → Staff: let people go and hire from a candidate pool.
- Owner with a personality and two goals each season; job-security meter on Home; mid-season warning; season review that can get you fired, then job offers from other teams (or keep going in sandbox mode).
- AI teams fire and hire head coaches.
- News feed (League → News, Home → Around the league) built only from sim facts.
- Assistant GM (Settings): delegate lines, re-signings, free agency and the draft.

## 0.4.0 — 2026-12-05 · Step 3: draft, scouting, development
- Hidden potential for every player; you see your scouts' estimate as a range (prospects show estimated current rating too). AI teams use their own estimates (no peeking).
- A fictional 256-player draft class each season; Scouting screen with 24 scouting assignments a season to sharpen estimates.
- Draft lottery and 7-round draft in the offseason: sim to your pick, draft, or auto-draft. Undrafted players leave.
- Entry-level contracts for prospects; AI teams sign or drop theirs; your unsigned rights lapse at 22.
- Summer development and aging with a report in your inbox; player pages show overall by season and draft info.

## 0.3.0 — 2026-12-05 · Step 2: contracts, cap, trades, offseason
- Salary cap ledger per season (cap, floor, payroll, dead cap, LTIR, 50 contracts) using 2025 CBA values; min salary, ELC max, 84 games and 7/6-year max terms verified from the MOU.
- Estimated contracts for every player (ELCs, clauses, UFA/RFA status). Cap tab for every team with a 4-year contract grid and draft picks.
- Trades: pick a partner, choose players/picks, retain salary, see the AI's reaction; legality checks (cap, clauses, deadline, 50 contracts, goalies); Trade Finder ("What would it take?" and "Shop him"). AI pickiness follows the difficulty.
- Waivers on send-downs, cap-checked call-ups, buyouts.
- Offseason: awards and season history, re-signing window, 5-day free agency with AI bidding, depth signings, then a new 84-game season (2027-28 and on) with new picks.
- League → History and Moves (transactions). Old saves upgrade automatically.

## 0.2.0 — 2026-12-05 · Real rosters
- 1,393 real players (32 NHL rosters + prospects) with ratings computed from 2023-27 stats (docs/RATINGS.md); rights-held prospect list; fictional AHL depth only where needed.
- Engine recalibrated on the real league (≈3.2 goals, .902 SV%, 22% PP per team-game; leader ≈60 goals).
- Player pages show height/weight and Estimated / Fictional tags.

## 0.1.0 — 2026-12-05 · Step 1: one full NHL season
- Career setup: pick any of 32 teams (with team strength rank), GM name, trade difficulty (Forgiving preselected).
- Fictional league generated from a seed: 40 players per org (23 NHL + 17 AHL), 1–99 overall from 12 skater / 7 goalie attributes.
- 84-game schedule (1,344 games) with home/away balance and limited back-to-backs.
- Event-driven NHL game engine: faceoffs, breakouts, carries/dumps, cycles, shot danger, blocks/misses/saves/rebounds,
  turnovers, hits, penalties and special teams, line changes and fatigue, score effects, pulled goalies, 3-on-3 OT,
  shootouts, playoff OT. Calibrated over a full season (≈3.0 goals, 29 SOG, .908 SV%, 20% PP per team-game).
- Box scores, three stars, full stats (G, A, +/-, PIM, SOG, PPG, hits, blocks, FO, TOI), goalie lines.
- Live text feed with clock, score and shot map for your team's games (pause, 1×/3×/10×, skip).
- Injuries with recovery; AI teams manage call-ups and lines; your lines editor (tap-to-swap, special teams, auto lines,
  rest starter on back-to-backs); roster with call up / send down; player profiles.
- Standings (division / wild card / league with tiebreakers), scores by day and your schedule, league leaders,
  playoffs (16 teams, best-of-7) through the Cup Final.
- Light AHL stat sim; saves to the device (IndexedDB, gzip) with automatic backup/restore via private Claude storage.
