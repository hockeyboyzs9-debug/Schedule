# TV display rules (10-foot UI)

## Readability math
Viewers 3–10 m away on a 50–65" TV. At 1080p, 48px text ≈ 2.5 cm tall on a 55" TV, about the minimum comfortable size at the back of a bar.

| Element | Min size @1080p | Notes |
|---|---|---|
| Question / prompt | 64px | ≤ 4 lines, max-width ~1500px |
| MC options | 48px | Letter badges A/B/C/D ≥ 64px |
| Scores | 72px numerals | Tabular numbers (`font-variant-numeric: tabular-nums`) |
| Team names | 40px | Truncate with an ellipsis after ~16 characters, plus a full-name tooltip on the host |
| Timer | 160px numerals, or a full-width bar ≥ 24px tall | Turns red in the last 5 s |
| Room code | 96px, monospace | Letters chosen to avoid 0/O and 1/I confusion |

## Layout
- 5% safe area: 96px left/right, 54px top/bottom.
- Grid: 12 columns, 32px gutter.
- Leaderboard: ≤ 8 rows visible. With more teams, paginate or show the top 5 plus "and N more".
- MC options in a 2×2 grid (not a vertical list), so they read faster from a distance.

## Color
- Text contrast ≥ 7:1 on its background. Check with a contrast tool before shipping a theme.
- Team colors: 8 distinct hues, also distinguishable for color-blind viewers (pair with icons/patterns).
- Correct = green + ✓ icon, wrong = red + ✗ icon: never color alone.
- Avoid pure white backgrounds (glare in dark rooms); avoid thin fonts.

## Performance (Fire TV Silk is modest hardware)
- Animate only `transform` and `opacity`. No big blur filters or huge box-shadows.
- Keep images ≤ 1920px wide, WebP/AVIF, preloaded before their reveal.
- Test with Chromium at 1920×1080 and a 4× CPU throttle in Playwright (`page.context().newCDPSession` → `Emulation.setCPUThrottlingRate`).

## Phases every game needs a TV view for
Lobby/join → rules → round title card → item (question/prompt/board) → timer running → answer reveal → scores update → leaderboard → break/intermission → finale → winner.
