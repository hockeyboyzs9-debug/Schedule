# Venue setup checklist

## Hardware
- **Host:** iPhone, charged, with the web app added to the home screen (Safari → Share → Add to Home Screen).
- **Display:** a Fire TV Stick plugged into the TV (Silk browser), *or* a laptop on HDMI with the browser full-screen (F11).
- Venue Wi-Fi password, or a phone hotspot as backup.

## One-time Fire TV prep
1. Install **Amazon Silk Browser** from the Fire TV app store.
2. Settings → Display & Sounds → Screensaver → **Start time: Never** (otherwise the TV dims mid-game).
3. Bookmark the display link.

## ⚠️ Until Supabase is connected
The phone and TV only sync when they're **in the same browser on the same device** (e.g. two windows on a laptop: one as the host, one full-screen on the TV over HDMI). Phone ↔ Fire TV across devices needs the Supabase step (see `docs/architecture.md`).

**Test mode:** `npm run build:demo` builds a version with the phone controls and TV screen on one page (synced in memory), for trying the game from a Claude artifact link on a laptop or phone. Sound plays after tapping "Press OK to start" in the TV pane.

## Before guests arrive (10 min)
1. On the iPhone, open the app → pick a game, theme and content pack → **Create room**.
2. On the TV, open the app → **This is the TV** → type the room code → **Press OK to start** (turns on sound). The TV shows the game's lobby.
3. Start the game and listen for the first sound on the TV.
4. Check the TV volume and that the text is readable from the back of the room.
5. Enter the team names.

## If something goes wrong
- **TV shows "Reconnecting…":** wait 10 seconds; it recovers automatically. If it doesn't, refresh the TV browser. The game state is safe on the host.
- **Host phone locks:** unlock and reopen. The game resumes where it was.
- **Wi-Fi dies:** switch both devices to the phone hotspot.
