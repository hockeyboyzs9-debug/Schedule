# Known issues and limits (step 1)

- **Rosters are as of 2026-12-05**, not opening night. Ratings are a stats formula (docs/RATINGS.md), not scouting; 560 players without NHL games have estimated ratings.
- AHL rosters aren't in the NHL's data: affiliates use real prospects 20+ plus fictional depth players (marked).
- The NHL stats site is public but undocumented; its terms are for personal, non-commercial use — fine for this personal game (D01), never for release.
- Calendar is generated, not the real NHL schedule; no All-Star break.
- No contracts, cap, waivers or trades yet (step 2). Call-ups and send-downs are free.
- No player development, aging or potential yet (step 3); ratings stay fixed all season.
- AHL games are a light stat sim against a generic opponent (S02): no AHL standings or AHL playoffs.
- Starting goalies on strong teams can start ~70 games (a bit above the NHL norm of ~60–65).
- Line deployment is share-based; coaches don't shorten the bench when trailing or match lines.
- Calibration targets are approximate recent NHL averages from memory (R-CAL-1); a sourced data set is still open.
- Sim runs on the main thread in short chunks (fine so far: whole season ~11–14 s in desktop Chromium; not yet timed on an iPhone).
- Real-iPhone checks not done yet: Safari storage eviction (backup covers it), touch feel, and sim speed.
