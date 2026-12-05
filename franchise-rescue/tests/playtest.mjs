// Playwright walkthrough at iPhone size: new career -> lines -> play a game -> live feed -> sim season -> playoffs.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL = process.env.URL ?? 'http://localhost:4317/';
const OUT = process.env.OUT ?? 'playtest-output';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let n = 0;
const shot = async (name, full = false) => { await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage: full }); };
const click = (text) => page.getByRole('button', { name: text, exact: false }).first().click();

await page.goto(URL);
await page.waitForSelector('text=New career');
await shot('launch');
await click('New career');
await page.getByRole('button', { name: /^BUF/ }).first().click();
await page.fill('input', 'Sam');
await shot('setup', true);
await click('Take over');
await page.waitForSelector('text=Preseason');
await shot('home-preseason', true);
await page.locator('.tabs button').nth(1).click();
await shot('lines', true);
// swap two forwards
await page.locator('.slot').nth(0).click();
await page.locator('.slot').nth(3).click();
await page.locator('.tabs button').nth(0).click();
await click('Start season');
await page.waitForSelector('text=Play game');
await shot('home-regular');
await click('Play game');
await page.waitForSelector('text=Last game', { timeout: 30000 });
await shot('home-after-game', true);
await page.locator('text=Box score & live feed').click();
await shot('game-summary', true);
await page.getByRole('tab', { name: 'Box score' }).click();
await shot('game-box', true);
await page.getByRole('tab', { name: /Live feed/ }).click();
await page.waitForTimeout(5000);
await shot('game-live');
await click('Skip');
await shot('game-live-final', true);
await page.locator('.back').click();
// sim a month
await click('Sim ▾');
await shot('sim-sheet');
await click('One month');
await page.waitForSelector('.busy', { state: 'detached', timeout: 120000 });
await shot('home-month', true);
await page.locator('.tabs button').nth(2).click();
await shot('standings', true);
await page.getByRole('tab', { name: 'Leaders' }).click();
await shot('leaders', true);
await page.getByRole('tab', { name: 'Scores' }).click();
await shot('scores', true);
await page.locator('.tabs button').nth(1).click();
await page.getByRole('tab', { name: 'Stats' }).click();
await shot('team-stats', true);
await page.getByRole('tab', { name: 'Roster' }).click();
await shot('roster', true);
await page.locator('table.t tr.tap').first().click();
await shot('player', true);
await page.locator('.back').click();
// whole season
await page.locator('.tabs button').nth(0).click();
const t0 = Date.now();
for (let i = 0; i < 20; i++) {
  const done = await page.locator('text=2027 champions').count();
  if (done) break;
  const sim = page.getByRole('button', { name: 'Sim ▾' });
  if (await sim.count()) {
    await sim.click();
    await page.getByRole('button', { name: /Whole season|To the Cup final/ }).click();
  } else {
    await page.getByRole('button', { name: /Sim to Cup/ }).click();
  }
  await page.waitForSelector('.busy', { state: 'detached', timeout: 300000 });
}
console.log('season sim seconds', ((Date.now() - t0) / 1000).toFixed(1));
await shot('home-end', true);
await page.locator('.tabs button').nth(2).click();
await page.getByRole('tab', { name: 'Playoffs' }).click();
await shot('playoffs', true);
await page.locator('.tabs button').nth(0).click();
await page.locator('.iconbtn').click();
await shot('settings', true);
// reload: career should come back from IndexedDB
await page.reload();
await page.waitForSelector('.tabs', { timeout: 15000 });
await shot('after-reload');
console.log('errors', JSON.stringify(errors));
await browser.close();
