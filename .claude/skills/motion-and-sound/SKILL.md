---
name: motion-and-sound
description: Add the "fun layer" to live party/bar games — reveal animations, score count-ups, leaderboard reshuffles, countdown tension, round title stings, confetti/winner moments, sound effects, background loops and an announcer voice. Use this whenever a game or screen feels flat, static, boring or "not exciting enough", when building reveal/finale/leaderboard moments, timers, transitions, or when the user asks for sounds, music beds, a voice-over, hype, juice or polish.
---

# Motion & sound

In a loud room, **motion and sound are how the audience knows something happened.** A score that silently changes is invisible; a score that ticks up with a "ding" while the team's row slides into first place gets a cheer. That's the difference between "a quiz on a TV" and a game night.

## Moments every game should have
| Moment | Motion | Sound cue |
|---|---|---|
| Round start | Full-screen title card slams in (scale 1.2→1, 400ms), holds 2s | `sting-round` |
| Item appears | Prompt fades/slides up (250ms); options stagger 80ms apart | `whoosh-soft` |
| Timer | Smooth bar; last 5s pulse + red | `tick` each second for the last 5, `buzzer-end` |
| Lock-in / pause | Brief dim of the screen + "Pencils down!" | `lock` |
| Reveal | 1s suspense hold (host-controlled), then the correct answer flips/highlights; wrong options fade to 30% | `drumroll-short` → `reveal-correct` |
| Score update | Numbers count up over ~800ms with an ease-out | `ding` per team (throttled) |
| Leaderboard | Rows animate to their new positions (FLIP), the leader gets a crown/glow | `shuffle` |
| Finale / winner | Confetti burst, winner name scales up, spotlight | `fanfare` |

Timings are starting points. Keep every animation **interruptible**: if the host taps "Next", jump to the end state instantly. The host's pace always wins.

## Implementation guidance
- Animate only `transform` and `opacity` (the Fire TV is modest hardware). Use CSS transitions or the Web Animations API. Use Framer Motion only if the project already includes it; FLIP for reordering lists.
- Respect `prefers-reduced-motion` with simple fades.
- Every animation is driven by the **state snapshot** (e.g. `phase: "reveal"`), never by a separate timer on the display. That way the display that reconnects mid-reveal shows the correct end state.
- Sound plays **on the display only** (the host phone stays silent unless the host turns on "monitor").
- Browsers block audio until a user gesture: the display's join screen needs a big "Tap / press OK to start" button, which unlocks audio. (Fire TV remote "OK" counts as a gesture.)
- Sound bus in `src/engine/sound.ts`: named cues → files in `public/sounds/`, master volume, mute, ducking for voice. Preload all cues for the game on join.

## Sound assets
- **Sound effects:** CC0 sources (record the source and license in `public/sounds/CREDITS.md`) or generated with the ElevenLabs connector. **Ask the user before generating** (it spends credits); generate one, get approval, then the batch.
- **Announcer voice** (optional): ElevenLabs text-to-speech for fixed lines ("Round three!", "Pencils down!"). Pick a voice from `creative_list_voices`, generate one sample line first, then ask before doing the rest.
- **No copyrighted music** (see feasibility-check). Background loops must be CC0 or generated.
- Keep cues short (≤ 2s, except the fanfare), normalized to about the same loudness, and in `.mp3` + `.ogg`.

## Check
`playtest-qa` captures a short video or screenshot sequence of each moment. Ask the user to watch the reveal and the leaderboard moments specifically. They decide whether it "feels fun".
