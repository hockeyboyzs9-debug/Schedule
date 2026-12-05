# Known issues and limits (step 1)

- **Players are fictional placeholders** generated from a seed (real 2026-27 rosters are D02/D07 work; needs network hosts and source terms checked).
- Calendar is generated, not the real NHL schedule; no All-Star break.
- No contracts, cap, waivers or trades yet (step 2). Call-ups and send-downs are free.
- No player development, aging or potential yet (step 3); ratings stay fixed all season.
- AHL games are a light stat sim against a generic opponent (S02): no AHL standings or AHL playoffs.
- Starting goalies on strong teams can start ~70 games (a bit above the NHL norm of ~60–65).
- Line deployment is share-based; coaches don't shorten the bench when trailing or match lines.
- Calibration targets are approximate recent NHL averages from memory (R-CAL-1); a sourced data set is still open.
- Sim runs on the main thread in short chunks (fine so far: whole season ~11–14 s in desktop Chromium; not yet timed on an iPhone).
- Real-iPhone checks not done yet: Safari storage eviction (backup covers it), touch feel, and sim speed.
