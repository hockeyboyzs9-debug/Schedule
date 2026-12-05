#!/usr/bin/env node
// Back buttons + "end this game?" pop-ups on the phone and the TV.
// Usage: (npm run dev) then BASE_URL=http://localhost:5173 SCALE=2 node tests/playtest/back-nav.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const SCALE = Number(process.env.SCALE ?? 1);
const OUT = process.env.OUT ?? 'playtest-output/back-nav';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ hasTouch: true, deviceScaleFactor: SCALE });
const phone = await ctx.newPage();
await phone.setViewportSize({ width: 390, height: 844 });
const tv = await ctx.newPage();
await tv.setViewportSize({ width: 1920, height: 1080 });
const errors = [];
for (const [n, p] of [['phone', phone], ['tv', tv]]) p.on('pageerror', (e) => errors.push(`${n}: ${e.message}`));
const results = [];
const check = (ok, label) => results.push(`${ok ? '✅' : '❌'} ${label}`);
const shot = async (p, name) => { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/${name}.png` }); };

// Setup screen: back goes home with no question
await phone.goto(`${BASE}/`);
await phone.getByText('CROWD SAYS', { exact: true }).click();
await shot(phone, '01-setup-back-phone');
await phone.getByTestId('back').click();
check(new URL(phone.url()).pathname === '/', 'Setup: Back goes straight home');

// Add boards: back goes home
await phone.getByText('ADD BOARDS', { exact: true }).click();
await phone.getByTestId('back').click();
check(new URL(phone.url()).pathname === '/', 'Add boards: Back goes home');

// New game, lobby: back leaves without asking
await phone.getByText('CROWD SAYS', { exact: true }).click();
await phone.getByRole('button', { name: 'Create game' }).click();
await phone.waitForURL(/\/host\/[A-Z]{4}$/);
const room = phone.url().split('/').pop();
await phone.getByTestId('back').click();
check(new URL(phone.url()).pathname === '/', 'Lobby (not started): Back leaves without a pop-up');
await phone.getByText(/Resume game/).click();

// TV joins
await tv.goto(`${BASE}/display`);
await shot(tv, '02-tv-code-back');
await tv.getByLabel('Room code').fill(room);
await tv.getByTestId('start-display').click();
await phone.getByRole('button', { name: /start/i }).first().click();
await tv.waitForTimeout(800);

// Mid-game: back asks first
await phone.getByTestId('back').click();
check(await phone.getByRole('dialog').isVisible(), 'Mid-game: Back shows the end-game pop-up');
await shot(phone, '03-end-game-popup-phone');
await phone.getByTestId('keep-playing').click();
check(!(await phone.getByRole('dialog').count()) && /\/host\//.test(phone.url()), 'Keep playing closes the pop-up and stays in the game');

// End game button uses the same pop-up
await phone.getByRole('button', { name: 'End game', exact: true }).click();
check(await phone.getByTestId('end-now').isVisible(), 'End game button asks first');
await phone.getByTestId('keep-playing').click();

// TV exit button appears on input, asks first
await tv.mouse.move(400, 300);
await tv.mouse.move(420, 320);
check(await tv.getByTestId('back').isVisible(), 'TV: Exit appears when the remote/mouse is used');
await shot(tv, '04-tv-exit-button');
await tv.getByTestId('back').click();
await shot(tv, '05-tv-leave-popup');
await tv.getByTestId('tv-stay').click();
check(!(await tv.getByRole('dialog').count()), 'TV: Stay closes the pop-up');
await tv.waitForTimeout(4500);
check(!(await tv.getByTestId('back').count()), 'TV: Exit hides itself again during play');

// End game & exit
await phone.getByTestId('back').click();
await phone.getByTestId('end-exit').click();
check(new URL(phone.url()).pathname === '/', 'End game & exit goes home');
await tv.waitForTimeout(1500);
const tvText = await tv.locator('body').innerText();
check(/WIN|wins|winner|FINAL|tie/i.test(tvText), 'TV shows the final result after ending');
await shot(tv, '06-tv-after-end');

// Scoreboard with scores asks before leaving
await phone.getByText('SCOREBOARD ONLY', { exact: true }).click();
await phone.waitForURL(/\/host\//);
await phone.getByRole('button', { name: '+1' }).first().click();
await phone.getByTestId('back').click();
check(await phone.getByRole('dialog').isVisible(), 'Scoreboard with scores: Back asks first');
await shot(phone, '07-scoreboard-popup-phone');
await phone.getByTestId('exit-resume').click();
check(new URL(phone.url()).pathname === '/', 'Scoreboard: Leave goes home');

check(errors.length === 0, `No page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
console.log(results.join('\n'));
await browser.close();
