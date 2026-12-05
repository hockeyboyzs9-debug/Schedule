# How real players are rated (DECISIONS D07, D09)

Built by `scripts/build-league.mjs` from the raw download made by `scripts/fetch-league.mjs`
(NHL public stats: `api-web.nhle.com` rosters/prospects, `api.nhle.com` stats; personal use only, D01/D02).
Output: `src/data/league-2026.json` (built 2026-12-05; rosters as of that date).

1. **Stats used:** regular-season skater summary, realtime (hits, blocks, takeaways, giveaways), time on ice
   (all, PP, SH) and goalie summary for 2023-24 (weight 0.35), 2024-25 (0.65), 2025-26 (1.0) and 2026-27 so far (1.0).
2. **Regression:** every rate mixes in 40 games of replacement-level play (goalies: 1,500 shots at .893),
   so small samples stay near average.
3. **Attributes** are z-scores within forwards / defence / goalies, mapped as 70 + 8.5·z:
   shooting = goals/60 + shots/60; passing = assists/60 + PP points/game; offensive IQ = scoring rates + PP time;
   defensive IQ = PK time + total TOI + takeaways + plus/minus; physical = hits/60 + weight; blocking = blocks/60;
   faceoffs = faceoff %; discipline = −PIM/60; endurance = TOI/game; durability = games played share;
   skating = TOI + scoring rates + youth. Goalies: save % (regressed) and share of starts.
4. **Ranking:** a value score (scoring rates, ice time, PP/PK trust; goalies save % and starts), shrunk by
   sample size (games / (games + 60)), orders each group. Each player's attributes are then shifted together so
   overall ratings follow a fixed league curve: best forward ≈ 95, the 416th (13 per team) ≈ 62; defence 92 → 62;
   goalies 91 → 66. That keeps the game engine's calibration valid.
5. **Estimated** (flagged in the app): players with fewer than 10 NHL games get age-based ratings
   (NHL roster 68, AHL-age prospects 61, younger 58, ±5).
6. **Levels:** current NHL roster → NHL (cut to 23 by rating); prospects 20+ → AHL; younger prospects → rights held
   (don't play). AHL affiliates short of 14 F / 8 D / 2 G are topped up with **fictional** depth players (marked).

Re-run: `NODE_USE_ENV_PROXY=1 node scripts/fetch-league.mjs <raw>` then `node scripts/build-league.mjs <raw>`,
then `npm run calibrate`.
