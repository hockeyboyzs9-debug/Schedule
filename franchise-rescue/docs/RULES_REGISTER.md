# Rules register

Each rule the game enforces or models, its status, and its source. Status: **unverified** (best-known version, shown
in Settings → Rules in use, DECISIONS S06) · **verified** (checked against a primary document, with link).

| ID | Rule | As implemented | Status | Source / to verify against |
|---|---|---|---|---|
| R-SCHED-1 | 84-game regular season; division 4×, same-conference other division 3×, other conference 2× | `src/domain/schedule.ts` | unverified | 2025 NHL–NHLPA MOU; NHL 2026-27 schedule release |
| R-SCHED-2 | Opening night 2026-10-07; season spans ~180 days; no 3 games in 3 days | generated calendar, not the real one | unverified | NHL 2026-27 schedule |
| R-STAND-1 | 2 pts W, 1 pt OTL/SOL; tiebreakers: pts, pts%, RW, ROW, W, H2H pts, GD, GF | `src/domain/standings.ts` | unverified | NHL standings rules |
| R-OT-1 | RS: 5-min 3-on-3 OT, then 3-round shootout (sudden death after); SO goals not in player stats; winner gets +1 goal | `src/domain/sim/engine.ts` | unverified | NHL rulebook Rule 84 |
| R-OT-2 | Playoffs: 20-min 5-on-5 sudden-death periods | engine | unverified | NHL rulebook Rule 84 |
| R-PEN-1 | Minor 2:00 ends on PP goal; double minor drops to the second half; coincidental minors → 4-on-4; fights 5:00 each, no manpower change; max two players in the box per team counted | engine | unverified | NHL rulebook Rules 16, 19, 20, 46 |
| R-PO-1 | 16 teams: top 3 per division + 2 wild cards per conference; best division winner plays WC2; best-of-7, 2-2-1-1-1 | `src/domain/playoffs.ts` | unverified | NHL playoff format |
| R-ROSTER-1 | Active NHL roster ≤ 23 healthy players; injured players don't count (treated as IR); call-ups/send-downs free (no waivers yet) | `src/domain/lineup.ts`, `career.ts` | unverified (waivers/IR rules come with step 2) | CBA Art. 13, 16 |
| R-STAT-1 | +/- excludes PP goals; EN goals don't count against goalies; one W/L/OTL per team; shutout only for a goalie who played the whole win | engine | unverified | NHL stat conventions |
