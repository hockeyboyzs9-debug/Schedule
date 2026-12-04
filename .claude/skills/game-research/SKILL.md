---
name: game-research
description: Research games, formats, trends and audience tastes on the web, YouTube and social media to inspire original party/bar games and content — what hosts do on trivia nights, popular party games, viral group challenges, seasonal/theme ideas, what a specific crowd (sports fans, a decade, a local area) is into. Use this whenever the user asks for new game ideas, "what's popular", "what are people doing on TikTok/YouTube", inspiration, competitor or venue research, trending topics for questions, or wants a video/post analyzed. Logs findings to docs/ideas/.
---

# Game research

Purpose: ground new games and content in what actually works with real audiences, then design **originals**. Research is for inspiration and facts, never for copying a specific game, show or someone's questions.

## What each source gives you here (tested 2026-12-04)
| Source | Access | How |
|---|---|---|
| Web (articles, guides, blogs, news) | ✅ | WebSearch tool; the `web-fetch` agent for a specific page |
| YouTube search results | ✅ titles, channel, views, age, length, snippet, URL | `NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1 node .claude/skills/game-research/scripts/yt_search.mjs "<query>" 15` |
| YouTube single video | ⚠️ watch pages are blocked; oEmbed gives title + channel only | `curl -s "https://www.youtube.com/oembed?url=<video-url>&format=json"` |
| Watching/hearing video | ❌ | Ask the user for screenshots (images are readable), captions, or a description |
| TikTok | ❌ returns an empty app shell | WebSearch with `site:tiktok.com` for titles/snippets, or ask the user for links + screenshots |
| Instagram / Facebook | ❌ login wall | WebSearch snippets; ask the user |
| Reddit | ❌ the fetch tool refuses it | WebSearch snippets (`site:reddit.com …`); ask the user to paste a thread |
| Wikipedia / Wikimedia Commons | ✅ | `curl`/web-fetch; good for fact-checking and free-licensed images |

If something you need is in the ❌ rows, say so briefly and ask the user for the specific link/screenshot rather than guessing what a video contains. That's the `feasibility-check` rule applied to research.

## Process
1. **Check `docs/ideas/` first.** Don't redo recent research.
2. **Frame the question:** audience (bar/family), genre, theme, venue type.
3. **Search wide, then narrow.** Run 3–5 queries in parallel (WebSearch + YouTube helper). Useful query shapes:
   - `"<genre> game night ideas"`, `"bar trivia round ideas <theme>"`, `"party games for large groups"`, `"<holiday> party games adults"`
   - `"how to host <format>"` (host tips), `"<format> mistakes"` (failure modes)
   - YouTube: sort the results by views to find formats with proven appeal; look for repeated patterns across channels.
4. **Extract patterns, not content:** the mechanics, pacing, what makes the room react, and what hosts complain about. Record view counts as a rough popularity signal.
5. **Turn them into original ideas:** for each pattern, propose a twist that fits the phone-host + TV setup. Hand promising ones to `game-design` for a proper pitch.
6. **Log** to `docs/ideas/YYYY-MM-DD-<topic>.md` (sources linked, an ideas table with status) and add it to the index in `docs/ideas/README.md`.

## Topical content (questions about current events, trends)
Use WebSearch with the current date in mind, prefer sources from the last few months, and date-stamp items ("As of December 2026…"). Pass facts to `game-content-writer` with their URLs.
