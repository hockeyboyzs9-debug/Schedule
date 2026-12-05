# Changelog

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
