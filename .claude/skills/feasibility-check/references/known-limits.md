# Known limits and their fixes

| Area | Limit | Fixes to offer |
|---|---|---|
| **Casting** | iOS Safari can't send a *separate* screen to an Apple TV. AirPlay mirroring copies the whole phone screen (answers would show). Apple TV has no browser. | ✅ Decided: the TV runs `/display` on a **Fire TV Stick (Silk)** or **laptop on HDMI**. Alternatives: a spare iPad mirrors `/display`; "presentation mode" on a single phone; a native iOS app later (needs a Mac). |
| **Native apps** | Building iOS/tvOS apps needs a Mac + Xcode. Not possible in this cloud session. App Store needs a $99/yr Apple developer account. | Stay a PWA; a native build is a separate phase on the user's Mac. |
| **Fire TV / Silk** | The screensaver can kick in; Wake Lock support is uncertain; Silk is Chromium-based but older; the remote's D-pad is clumsy for input. | Fire TV screensaver set to "Never" (venue checklist); request Wake Lock anyway; test at 1920×1080 in Chromium; never require typing on the TV: join by room code from the host or QR. |
| **Real-time sync** | Needs a hosted service. The sandbox network must allow its host. | Supabase (free tier). The user creates the project; add its exact `<ref>.supabase.co` host to the environment. |
| **Venue Wi-Fi** | Can be slow or captive-portal. Displays drop. | Host-authoritative snapshots + auto-reconnect; phone-hotspot fallback in the checklist. |
| **Player phones** (later phase) | Buzz-in fairness depends on network latency; captive portals block joins; some players won't scan QR codes. | Server-timestamped buzzes with a tolerance window; the host can always override; keep a host-only path for every game. |
| **Music / audio** | Playing copyrighted songs/clips needs licensing; we don't ship them. | No music rounds (user decision). Sound *effects* and announcer voice are fine: generated (ElevenLabs, ask first) or CC0. |
| **Images** | Random web images are copyrighted. | AI-generated (Higgsfield/ElevenLabs, ask before spending credits) or Wikimedia Commons with license + attribution recorded. |
| **Copying games/shows** | Can't recreate a specific existing game or TV show (name, look, characters, exact format). | Original game in the same genre; change the name, look and at least one core mechanic. |
| **Research** | Can't watch or hear videos. TikTok returns an empty app shell. Reddit is refused. YouTube video pages are blocked; YouTube *search* works. | `game-research/scripts/yt_search.mjs`; ask the user to paste links, captions or screenshots (images are readable). |
| **Generation credits** | Image/voice/sound generation spends the user's credits. | Ask first, with a count; generate one sample before a batch. |
| **"Make it look like ___"** | Without a reference, visual taste is a guess. | Ask for 1–3 reference screenshots, or show 2–3 quick theme options as screenshots first. |
| **Testing on real devices** | Can't run a real iPhone or Fire TV here. | Playwright at iPhone 390×844 (WebKit) and 1920×1080 (Chromium); give the user a 5-minute on-device test list. |
| **Cruise sites** (cruise-tracker) | A cloud session can't drive the owner's Chrome. In a cloud browser ncl.com works but royalcaribbean.com shows a static "ON VACATION" page (cloud visitors blocked). | ✅ Decided: checks run in the owner's Chrome via Claude in Chrome, from a Claude session on their computer. Backup: `cruise-tracker/scripts/ncl-check.cjs` in the cloud for NCL only. |
