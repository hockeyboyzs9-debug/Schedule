// Downloads current NHL rosters, team prospects and recent-season stats from the NHL's public stats site
// into a raw folder. Personal use only (DECISIONS D01/D02). Usage:
//   NODE_USE_ENV_PROXY=1 node scripts/fetch-league.mjs <rawDir>
import fs from 'node:fs';
import path from 'node:path';

const RAW = process.argv[2] ?? 'raw';
fs.mkdirSync(RAW, { recursive: true });
const TEAMS = ['ANA','BOS','BUF','CGY','CAR','CHI','COL','CBJ','DAL','DET','EDM','FLA','LAK','MIN','MTL','NSH','NJD','NYI','NYR','OTT','PHI','PIT','SJS','SEA','STL','TBL','TOR','UTA','VAN','VGK','WSH','WPG'];
const SEASONS = ['20232024', '20242025', '20252026', '20262027'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'personal-hockey-sim/0.1' } });
      if (r.ok) return await r.json();
      console.warn(r.status, url);
    } catch (e) {
      console.warn('retry', url, e.message);
    }
    await sleep(800 * (i + 1));
  }
  throw new Error('failed ' + url);
}
const save = (name, data) => fs.writeFileSync(path.join(RAW, name), JSON.stringify(data));

if (!process.env.STATS_ONLY) for (const t of TEAMS) {
  save(`roster-${t}.json`, await get(`https://api-web.nhle.com/v1/roster/${t}/current`));
  save(`prospects-${t}.json`, await get(`https://api-web.nhle.com/v1/prospects/${t}`));
  await sleep(150);
}
for (const s of SEASONS) {
  for (const rep of ['skater/summary', 'skater/realtime', 'skater/timeonice', 'goalie/summary']) {
    const rows = [];
    for (let start = 0; ; start += 100) {
      const url = `https://api.nhle.com/stats/rest/en/${rep}?start=${start}&limit=100&sort=playerId&cayenneExp=seasonId=${s}%20and%20gameTypeId=2`;
      const d = await get(url);
      rows.push(...d.data);
      if (!d.data.length || rows.length >= d.total) break;
      await sleep(120);
    }
    save(`${rep.replace('/', '-')}-${s}.json`, rows);
    console.log(rep, s, rows.length);
  }
}
console.log('done');
