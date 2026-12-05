// Playwright walkthrough at iPhone size: new career -> lines -> game -> live feed -> cap -> trade -> season -> offseason -> 2027-28.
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
await page.getByRole('tab', { name: 'Cap' }).click();
await shot('cap', true);
await page.getByRole('tab', { name: 'Staff' }).click();
await shot('staff', true);
await page.getByRole('tab', { name: 'Business' }).click();
await shot('business', true);
// trade: ask Toronto for a player, let the Trade Finder build the package, propose
await page.locator('.tabs button').nth(0).click();
await page.getByRole('button', { name: 'Trade', exact: true }).click();
await page.selectOption('select[aria-label="Trade partner"]', 't-tor');
await page.locator('.card.flush').first().locator('.list .item').nth(6).click();
await click('What would it take?');
await shot('trade-finder', true);
const propose = page.getByRole('button', { name: 'Propose' });
if (await propose.isEnabled()) { await propose.click(); await page.waitForTimeout(300); }
await shot('after-trade', true);
await page.locator('.tabs button').nth(2).click();
await page.getByRole('tab', { name: 'Moves' }).click();
await shot('moves', true);
await page.getByRole('tab', { name: 'News' }).click();
await shot('news', true);
// scouting the draft class
await page.locator('.tabs button').nth(0).click();
await page.getByRole('button', { name: 'Scouting', exact: true }).click();
await shot('scouting');
await page.getByRole('button', { name: 'Scout', exact: true }).first().click();
await page.getByRole('button', { name: 'Scout', exact: true }).first().click();
await page.locator('.list .item button.grow').first().click();
await shot('prospect', true);
await page.locator('.back').click();
await page.locator('.back').click();
// whole season
await page.locator('.tabs button').nth(0).click();
const t0 = Date.now();
for (let i = 0; i < 20; i++) {
  const done = await page.locator('text=Start the offseason').count();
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
// offseason: awards -> re-sign -> free agency -> new season
await click('Start the offseason');
if (await page.getByRole('button', { name: /Stay anyway/ }).count()) {
  await shot('fired', true);
  await page.getByRole('button', { name: /Stay anyway/ }).click();
}
await shot('off-awards', true);
await click('Draft lottery');
await shot('off-draft', true);
await click('Go to the draft');
await shot('draft-live');
await click('Sim to my pick');
const draftBtn = page.getByRole('button', { name: 'Draft', exact: true }).first();
if (await draftBtn.isEnabled()) { await shot('draft-my-pick'); await draftBtn.click(); }
await click('Auto-draft rest');
await shot('draft-done');
await page.locator('.back').click();
await click('Re-signing');
await shot('off-resign', true);
const offerBtn = page.getByRole('button', { name: 'Offer', exact: true });
if (await offerBtn.count()) {
  await offerBtn.first().click();
  await shot('offer-sheet');
  await click('+250K');
  await click('Offer contract');
  await shot('offer-result');
  await page.waitForTimeout(1200);
  if (await page.locator('.sheet-bg').count()) await page.locator('.sheet-bg').click({ position: { x: 10, y: 10 } });
}
await click('Open free agency');
await shot('off-fa', true);
await page.getByRole('button', { name: 'Free agents', exact: true }).click();
await shot('fa-list', true);
await page.getByRole('button', { name: 'Offer', exact: true }).first().click();
await click('Send offer');
await shot('fa-offer');
await page.waitForTimeout(1200);
if (await page.locator('.sheet-bg').count()) await page.locator('.sheet-bg').click({ position: { x: 10, y: 10 } });
await page.locator('.back').click();
for (let i = 0; i < 5; i++) await click('Sim FA day');
await shot('off-ready', true);
await page.locator('.tabs button').nth(2).click();
await page.getByRole('tab', { name: 'History' }).click();
await shot('history', true);
await page.locator('.tabs button').nth(0).click();
await page.getByRole('button', { name: /Start 2027-28/ }).click();
await page.waitForSelector('text=Preseason');
await shot('new-season', true);
await page.locator('.tabs button').nth(1).click();
await page.getByRole('tab', { name: 'Cap' }).click();
await shot('new-season-cap', true);
await page.getByRole('tab', { name: 'Business' }).click();
await shot('business-season2', true);
await page.getByRole('tab', { name: 'Roster' }).click();
await shot('new-season-roster', true);
await page.locator('table.t tr.tap').first().click();
await shot('player-season2', true);
await page.locator('.back').click();
await page.locator('.tabs button').nth(0).click();
await click('Start season');
await page.waitForSelector('text=Play game');
await click('Play game');
await page.waitForSelector('text=Last game', { timeout: 30000 });
await shot('season2-game', true);
await page.locator('.iconbtn').click();
await shot('settings', true);
// reload: career should come back from IndexedDB
await page.reload();
await page.waitForSelector('.tabs', { timeout: 15000 });
await shot('after-reload');
console.log('errors', JSON.stringify(errors));
await browser.close();
