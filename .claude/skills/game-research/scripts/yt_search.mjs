#!/usr/bin/env node
// Usage: node yt_search.mjs "bar trivia ideas" [maxResults]
// Prints YouTube search results (title, channel, views, age, snippet, url) as JSON.
// Works without an API key by reading the public search page's embedded data.
// In the cloud sandbox run with NODE_USE_ENV_PROXY=1 so fetch uses the HTTPS proxy.
const q = process.argv[2];
const max = Number(process.argv[3] || 15);
if (!q) { console.error('usage: node yt_search.mjs "<query>" [max]'); process.exit(1); }
let m;
for (let attempt = 1; attempt <= 3 && !m; attempt++) {
  const res = await fetch('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), {
    headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-US,en;q=0.9' },
  });
  m = (await res.text()).match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) await new Promise((r) => setTimeout(r, 1000 * attempt));
}
if (!m) { console.error('Could not find results data after 3 tries (YouTube may have changed its page).'); process.exit(2); }
const data = JSON.parse(m[1]);
const out = [];
(function walk(o) {
  if (!o || typeof o !== 'object' || out.length >= max) return;
  if (o.videoRenderer) {
    const v = o.videoRenderer;
    const txt = (x) => x?.simpleText ?? x?.runs?.map((r) => r.text).join('') ?? '';
    out.push({
      title: txt(v.title),
      channel: txt(v.ownerText),
      views: txt(v.viewCountText),
      published: txt(v.publishedTimeText),
      length: txt(v.lengthText),
      snippet: (v.detailedMetadataSnippets?.[0]?.snippetText?.runs ?? []).map((r) => r.text).join(''),
      url: 'https://www.youtube.com/watch?v=' + v.videoId,
    });
    return;
  }
  for (const k in o) walk(o[k]);
})(data);
console.log(JSON.stringify(out, null, 2));
