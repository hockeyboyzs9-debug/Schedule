# Public Game Studio

A studio for making **many kinds of games** played in public: bar/restaurant game nights and private or family parties. Trivia is one game family; there are many others (board-reveal finales, challenge wheels, act/draw/describe, bingo-style, vote/bracket, hidden-role, …). Every game should feel **smooth and fun** in a real room.

## The setup every game shares
- **Host remote:** the host's **iPhone** runs `/host/:room` (web app, can be added to the home screen). Its controls and answers are private.
- **Audience screen:** a **TV** runs `/display/:room` full-screen, through a **Fire TV Stick (Silk browser)** or a **laptop on HDMI**. (The iPhone can't send a separate screen to an Apple TV from Safari, and mirroring would show the answers.)
- **Sync:** the host and display stay in step through a real-time service (Supabase Realtime). The host's state is the source of truth.
- **Later:** player phones join with a QR code at `/play/:room`. Design every game so this can be added without a rewrite.

**Current way to play:** Crowd Says runs as a Claude artifact on two devices: see `docs/artifact.md` (link, how the user edits questions through Claude, db layout).

**Separate project:** `franchise-rescue/` is a personal hockey GM sim with its own `CLAUDE.md` and decisions; the party-game rules below don't apply there.

**Separate project:** `cruise-tracker/` is a cruise price tracker for the user's travel-agent work (skills `cruise-quote-tracker`, `ncl-navigator`, `royal-caribbean-navigator` and their `*-skill-repair` skills), with its own `CLAUDE.md`; the party-game rules don't apply there.

See `docs/architecture.md` for the engine and module layout, and `docs/venue-setup.md` for the checklist for the night.

## Standing rules
1. **Check feasibility first.** Before any non-trivial work, use the `feasibility-check` skill. If the request hits a known limit, or you're under ~80% confident the result will match what the user expects, **stop and say so before writing code**. Give 2–3 concrete fixes (hardware, a service or account, a scope change, assets the user could supply). The user explicitly prefers hearing "here's the problem" over getting something they'll be unhappy with.
2. **New-game pipeline:** `game-design` pitch → user OK → `game-content-writer` → `game-engine` → `visual-design` + `motion-and-sound` → `playtest-qa` screenshots → done. Use `game-research` whenever fresh ideas, formats or audience trends would help.
3. **Audience:** every content pack declares `audience: "bar"` (adults; edgy is OK only when flagged) or `"family"` (all ages, clean). Fact-based content carries a source URL per item.
4. **Credits:** image, voice and sound generation (Higgsfield, ElevenLabs) spends the user's credits. Ask before each batch and say roughly how many items.
5. **Original only:** games may share a genre or mechanic with existing ones, but never copy a specific game or TV show's name, branding, characters, art, music or exact format. Images are AI-generated or free-licensed (record the license). No copyrighted music or clips.
6. **Show, don't tell:** visual work isn't done until there are Playwright screenshots at **iPhone 390×844** and **TV 1920×1080** for the user to review.

## The user
Non-specialist, so explain trade-offs in plain language. Hardware: iPhone, Apple TV, and a Fire TV Stick (or a laptop) for the display.

## Environment notes (cloud sessions)
- Use the "Schedule" cloud environment: it allows YouTube, TikTok and Wikipedia/Wikimedia. Reddit can't be fetched by the tools.
- Node's built-in `fetch` needs `NODE_USE_ENV_PROXY=1` in the cloud sandbox.
- Once the user creates a Supabase project, its exact `<ref>.supabase.co` host has to be added to the environment's allowed hosts.
