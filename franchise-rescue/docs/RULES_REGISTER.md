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
| R-ROSTER-1 | Active NHL roster ≤ 23 healthy players; injured players don't count (treated as IR); call-ups blocked only if they don't fit under the cap | `src/domain/lineup.ts`, `career.ts` | unverified | CBA Art. 13, 16 |
| R-STAT-1 | +/- excludes PP goals; EN goals don't count against goalies; one W/L/OTL per team; shutout only for a goalie who played the whole win | engine | unverified | NHL stat conventions |
| R-SCHED-3 | 84-game regular season | schedule | **verified** | 2025 MOU item 39 (OCR of the signed MOU PDF) |
| R-CAP-1 | Upper limit 2026-27 $104.0M, 2027-28 $113.5M; lower limits $76.9M / $83.5M; 2028+ from the MOU formula (lower = upper − $30M; upper never below $104M), values for 2028-29+ projected | `src/domain/cba.ts` CAP_TABLE | unverified (2026-28 figures are from the Jan 30 2025 letter, not in the MOU text; formula verified, MOU §50.5) | 2025 MOU Attachment §50.5(b) |
| R-CAP-2 | Minimum salary $850K (26-27), $900K, $950K, $1.0M (29-30) | cba.ts | **verified** | 2025 MOU item 26 |
| R-CAP-3 | ELC max $1.0M (2026 draft class) | cba.ts | **verified** | 2025 MOU item 29 |
| R-CAP-4 | Max term 7 yrs re-signing own player, 6 yrs otherwise | cba.ts | **verified** | 2025 MOU item 38 |
| R-CAP-5 | Max single salary 20% of the upper limit; 50-contract limit; payroll counts NHL cap hits + dead cap; AHL players count only above min salary + $375K (buried relief) | contracts.ts | unverified | CBA §50.5, 50.6 |
| R-CAP-6 | LTIR: injured ≥10 games adds the player's cap hit to space (simplified; real rule is 10 games and 24 days, and relief is above the cap) | contracts.ts | unverified | CBA §50.10 |
| R-TRADE-1 | Retained salary: max 3 retained contracts per team, max 50%; dead cap booked until the contract ends | trade.ts | unverified (MOU item 35 adds a 75-day gap before a second retention on the same contract: not modeled) | CBA §50.5(e)(iii), MOU item 35 |
| R-TRADE-2 | NMC players can't be traded; NTC players block ~10 fixed teams each; deadline Mar 5; frozen in playoffs | trade.ts | unverified | CBA §11.8 |
| R-WAIVE-1 | Non-ELC players 23+ with 3+ pro seasons need waivers to go down; worst team claims first if the player beats its depth and fits its cap | career.ts | unverified (real exemption depends on age at signing and NHL games) | CBA Art. 13 |
| R-RFA-1 | UFA at 27 by June 30 or 7 pro seasons; otherwise RFA. RFAs re-sign cheaper; unsigned RFAs simply become free agents (no qualifying offers, offer sheets or arbitration) | contracts.ts, offseason.ts | unverified (simplified) | CBA Art. 10, 12 |
| R-FA-1 | Free agency = 5 rounds; players take the best offer (money × term fit × team appeal) once it beats a threshold that falls each day | offseason.ts | game design | — |
| R-BUYOUT-1 | Buyout: 2/3 of remaining salary (1/3 if under 26) spread over twice the remaining years | offseason.ts | unverified | CBA §50.9(i) |
| R-AWARD-1 | Awards from stats: Art Ross, Rocket Richard, Hart (points + team success), Vezina (sv%/wins, 30+ GP), Norris, Calder (ELC, ≤25), Conn Smythe, Presidents' Trophy | offseason.ts | game design (not voting) | — |
| R-DRAFT-1 | Draft lottery: 16 non-playoff teams, two draws (odds 18.5% → 0.5% by finish), a winner moves up at most 10 spots; then non-playoff teams by points, playoff teams by round reached then points, Cup winner last; 7 rounds | draft.ts | unverified | NHL draft lottery rules |
| R-DRAFT-2 | Draftees: rights held while unsigned; ELC 3 yrs (18-21), 2 yrs (22-23), 1 yr after; signed players under 20 stay in junior unless called up; unsigned rights lapse at 22 (simplified) | draft.ts | unverified (real rights periods depend on league: CHL/NCAA/Europe) | CBA Art. 8, 9 |
| R-DEV-1 | Development once a summer: under 26 grow toward hidden potential (faster with games played); 26-29 flat; 30+ decline (goalies 2 years later); skating/endurance fall first | develop.ts | game design | — |
| R-STAFF-1 | Staff (all fictional): head coach adds up to about ±0.8 rating points per game; development/AHL coaches change young players' growth by about ±25%; goalie coach for goalies; director of scouting narrows potential estimates. Vacancies count as 35 | staff.ts, develop.ts, engine `coach` | game design | — |
| R-OWNER-1 | Owner sets 2 goals each preseason from roster strength and owner focus; season review: +14 per goal met, −10 to −24 per goal missed (by patience), +35 for a Cup; first season cushioned; below 20 = fired, with offers from struggling teams | staff.ts | game design | — |
| R-MEDIA-1 | News only reports sim facts (results, standings, stats, moves, staff and GM changes); no quotes or claims about real players | staff.ts | design rule (D03) | — |
| R-BIZ-1 | Business model (game values, not real club finances): market size by city (rough), arena capacity 16,800-19,400 (seeded, not real), demand from fan interest, win %, price and arena level; revenue = tickets + concessions + merch + league media share ($56M) + sponsors + playoff gates; costs = player cap hits + staff + operations ($58M + facility upkeep) | business.ts | game design | — |
