#!/usr/bin/env node
// Two-screen playtest for Crowd Says + Scoreboard + Add boards.
// Usage: (npm run dev in another terminal) then
//   BASE_URL=http://localhost:5173 SCALE=1 node tests/playtest/crowd-says.mjs
// Phone and TV run as two pages in ONE browser so the local (same-browser) sync works.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const SCALE = Number(process.env.SCALE ?? 1);
const OUT = process.env.OUT ?? 'playtest-output/crowd-says';
fs.mkdirSync(OUT, { recursive: true });

const packs = ['family-1', 'bar-1'].map((p) => JSON.parse(fs.readFileSync(`src/games/crowd-says/content/${p}.json`, 'utf8')));
const allBoards = packs.flatMap((p) => p.items);
const boardFor = (prompt) => {
  const b = allBoards.find((x) => x.prompt === prompt.trim());
  if (!b) throw new Error(`Unknown board: ${prompt}`);
  return b;
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ hasTouch: true, deviceScaleFactor: SCALE });
const phone = await ctx.newPage();
await phone.setViewportSize({ width: 390, height: 844 });
const tv = await ctx.newPage();
await tv.setViewportSize({ width: 1920, height: 1080 });
const errors = [];
for (const [name, p] of [['phone', phone], ['tv', tv]]) {
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name} console: ${m.text()}`));
}

let n = 0;
const results = [];
const check = (ok, label) => {
  results.push(`${ok ? '✅' : '❌'} ${label}`);
  if (!ok) console.log(`❌ ${label}`);
};
async function shot(name, which = 'both') {
  const id = String(++n).padStart(2, '0');
  await tv.waitForTimeout(900);
  if (which !== 'tv') await phone.screenshot({ path: `${OUT}/${id}-${name}-phone.png`, fullPage: true });
  if (which !== 'phone') await tv.screenshot({ path: `${OUT}/${id}-${name}-tv.png` });
}
const tvPrompt = async () => (await tv.locator('.tv-prompt').first().innerText()).replace(/^\d+\.\s*/, '');
const guess = async (text) => {
  await phone.getByLabel('Answer').fill(text);
  await phone.getByRole('button', { name: 'Go' }).click();
  await tv.waitForTimeout(500);
};
const tap = (name) => phone.getByRole('button', { name, exact: true }).click();

/** No unrevealed answer text may appear on the TV or the no-host phone. */
async function assertNoLeaks(label, board, revealed, tvOnly = false) {
  const prompt = board.prompt.toLowerCase();
  for (const [who, page] of tvOnly ? [['TV', tv]] : [['TV', tv], ['phone', phone]]) {
    const text = (await page.locator('body').innerText()).toLowerCase();
    const leaked = board.answers
      .filter((a) => !revealed.has(a.text) && a.text.length >= 4 && !prompt.includes(a.text.toLowerCase()))
      .filter((a) => new RegExp(`\\b${a.text.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text));
    check(leaked.length === 0, `${label}: ${who} shows no hidden answers${leaked.length ? ` (leaked: ${leaked.map((a) => a.text)})` : ''}`);
  }
}

// ---------- Home + setup (no-host) ----------
await phone.goto(`${BASE}/`);
await shot('home', 'phone');
await phone.getByText('CROWD SAYS', { exact: true }).click();
await phone.getByLabel('Team 1 name').fill('Quizzly Bears');
await phone.getByLabel('Team 2 name').fill('Trivia Newton John');
await phone.getByRole('button', { name: 'Set rounds' }).click();
await phone.getByRole('button', { name: '3', exact: true }).click();
await shot('setup-nohost', 'phone');
await phone.getByRole('button', { name: 'Create game' }).click();
await phone.waitForURL(/\/host\/[A-Z]{4}$/);
const room = phone.url().split('/').pop();

// ---------- TV joins by code ----------
await tv.goto(`${BASE}/display`);
await shot('code-entry', 'tv');
await tv.keyboard.type(room.toLowerCase());
await tv.waitForURL(new RegExp(`/display/${room}$`));
await shot('press-ok', 'tv');
await tv.getByRole('button', { name: 'Press OK to start' }).click();
await shot('lobby');
check((await tv.locator('body').innerText()).includes('Quizzly Bears'), 'TV joined the room and shows team names');

// ---------- Round 1: tap-race face-off, play, strikes, steal ----------
await tap('Start game');
await shot('faceoff-buzz');
let board = boardFor(await tvPrompt());
const revealed = new Set();
await assertNoLeaks('round 1 start', board, revealed);
await phone.getByRole('button', { name: 'Quizzly Bears' }).dispatchEvent('pointerdown');
await tv.waitForTimeout(300);
check((await tv.locator('.banner').innerText()).includes('Quizzly Bears'), 'Tap race: first tapper answers first');
await guess(board.answers[1].text);
revealed.add(board.answers[1].text);
await shot('faceoff-first-answer');
await guess('definitely not on the board');
await shot('faceoff-result');
check((await phone.locator('body').innerText()).includes('won the face-off'), 'Higher answer wins the face-off');
await tap('Play');
await guess(board.answers[2].accept?.[0] ?? board.answers[2].text);
revealed.add(board.answers[2].text);
await assertNoLeaks('mid-round', board, revealed);
await shot('mid-round');
await guess('zebra crossing');
await tv.waitForTimeout(150);
await tv.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-strike-overlay-tv.png` });
await shot('dispute-offer', 'phone');
// Dispute that should fail (nothing close)
await phone.getByRole('button', { name: 'Quizzly Bears agree' }).click();
await phone.getByRole('button', { name: 'Trivia Newton John agree' }).click();
await tv.waitForTimeout(300);
check((await tv.locator('body').innerText()).includes('NO CLOSE ANSWER'), 'Dispute with nothing close is rejected');
await guess('purple monkey dishwasher');
await guess('xylophone');
await shot('steal');
check((await tv.locator('.banner').innerText()).includes('STEAL'), '3 strikes → other team can steal');
await guess(board.answers[0].text);
revealed.add(board.answers[0].text);
await shot('stolen');
check((await phone.locator('body').innerText()).includes('stole'), 'Correct steal takes the bank');
const tvAll = (await tv.locator('body').innerText()).toLowerCase();
check(board.answers.every((a) => tvAll.includes(a.text.toLowerCase())), 'Round over: TV shows every answer');

// ---------- Reconnect: reload the TV mid-round ----------
await tap('Next');
await tv.waitForTimeout(500);
const beforeReload = await tvPrompt();
await tv.reload();
await tv.getByRole('button', { name: 'Press OK to start' }).click();
await tv.waitForTimeout(1200);
check((await tvPrompt()) === beforeReload, 'TV reload catches up to the same board');

// ---------- Round 2: #1 answer wins face-off outright, then pass ----------
board = boardFor(await tvPrompt());
await phone.getByRole('button', { name: 'Trivia Newton John' }).dispatchEvent('pointerdown');
await guess(board.answers[0].text);
check((await phone.locator('body').innerText()).includes('Trivia Newton John won the face-off'), '#1 answer wins the face-off outright');
await tap('Pass');
for (const a of board.answers.slice(1)) await guess(a.accept?.at(-1) ?? a.text);
await shot('board-cleared');
check((await phone.locator('body').innerText()).includes('Quizzly Bears won'), 'Clearing the board wins the bank');

// ---------- Round 3 (double points) then finale ----------
await tap('Next');
board = boardFor(await tvPrompt());
await shot('round3-double');
await phone.getByRole('button', { name: 'Quizzly Bears' }).dispatchEvent('pointerdown');
await guess(board.answers[0].text);
await tap('Play');
for (const a of board.answers.slice(1)) await guess(a.text);
await tap('Next');
await tv.waitForTimeout(500);
await shot('finale-intro');
check((await tv.locator('body').innerText()).includes('LIGHTNING ROUND'), 'Leader goes to the Lightning finale');
await tap('Start the clock');
const p1 = [];
for (let q = 0; q < 5; q++) {
  const b = boardFor(await tvPrompt());
  p1.push(b);
  await phone.getByLabel('Answer').fill(q === 4 ? 'banana split sundae' : b.answers[1].text);
  await phone.getByRole('button', { name: 'Go' }).click();
  await tv.waitForTimeout(250);
  if (q === 1) await shot('finale-answering');
}
for (let i = 0; i < 5; i++) {
  await phone.getByRole('button', { name: /Reveal answer/ }).click();
  await tv.waitForTimeout(250);
}
await shot('finale-p1-revealed');
const nextBtn = phone.getByRole('button', { name: /On to player 2|Final result/ });
const toP2 = (await nextBtn.innerText()).includes('player 2');
await nextBtn.click();
if (toP2) {
  await tap('Start the clock');
  await tv.waitForTimeout(300);
  const tvText = (await tv.locator('body').innerText()).toLowerCase();
  check(!tvText.includes(p1[0].answers[1].text.toLowerCase()) || p1[0].prompt.toLowerCase().includes(p1[0].answers[1].text.toLowerCase()), "Player 1's answers are hidden while player 2 plays");
  await phone.getByLabel('Answer').fill(p1[0].answers[1].text);
  await phone.getByRole('button', { name: 'Go' }).click();
  await tv.waitForTimeout(300);
  check((await phone.locator('body').innerText()).includes('Question 1 of 5'), 'Player 2 repeating player 1 must try again');
  await shot('finale-p2-duplicate');
  for (let q = 0; q < 5; q++) {
    await phone.getByLabel('Answer').fill(p1[q].answers[0].text);
    await phone.getByRole('button', { name: 'Go' }).click();
    await tv.waitForTimeout(200);
  }
  for (let i = 0; i < 6; i++) {
    await phone.getByRole('button', { name: /Reveal answer|Final result/ }).click();
    await tv.waitForTimeout(250);
  }
}
await shot('finale-done');
await tap('Finish');
await shot('game-over');

// ---------- Hosted mode ----------
await phone.goto(`${BASE}/crowd-says/new`);
await phone.getByRole('button', { name: '🎤 A host' }).click();
await phone.getByRole('button', { name: 'Create game' }).click();
await phone.waitForURL(/\/host\/[A-Z]{4}$/);
const room2 = phone.url().split('/').pop();
await tv.goto(`${BASE}/display/${room2}`);
await tv.getByRole('button', { name: 'Press OK to start' }).click();
await tap('Start game');
await phone.getByRole('button', { name: 'Team Blue' }).dispatchEvent('pointerdown');
await tv.waitForTimeout(400);
board = boardFor(await tvPrompt());
await shot('hosted-host-sees-answers');
const phoneText = await phone.locator('body').innerText();
check(board.answers.every((a) => phoneText.includes(a.text)), 'Hosted: host phone shows all answers');
await assertNoLeaks('hosted', board, new Set(), true);
await phone.locator('.answer').nth(2).click();
await phone.getByRole('button', { name: '✗ Not on the board' }).click();
await shot('hosted-after-taps');

// ---------- Standalone scoreboard ----------
await phone.goto(`${BASE}/`);
await phone.getByText('SCOREBOARD ONLY').click();
await phone.waitForURL(/\/host\/[A-Z]{4}$/);
const room3 = phone.url().split('/').pop();
await tv.goto(`${BASE}/display/${room3}`);
await tv.getByRole('button', { name: 'Press OK to start' }).click();
await phone.getByRole('button', { name: '+ Add team' }).click();
const plus10 = phone.getByRole('button', { name: '+10' });
await plus10.nth(1).click();
await plus10.nth(2).click();
await plus10.nth(2).click();
await phone.getByRole('button', { name: '+5' }).first().click();
await tv.waitForTimeout(1200);
await shot('scoreboard');
check((await tv.locator('.score-row.lead').innerText()).includes('Team 3'), 'Scoreboard: leader is highlighted');

// ---------- Add boards (paste from Claude) ----------
await phone.goto(`${BASE}/boards`);
await phone.getByPlaceholder(/Grandma/).fill("Grandma's 80th");
await shot('boards-prompt', 'phone');
await phone.getByLabel("Paste Claude's reply").fill(`Here you go!\n\`\`\`\nPACK: Grandma's 80th | family\nQ: Name something grandma always has in her purse\n- Tissues (kleenex, tissue) = 35\n- Candy (mints, butterscotch) = 25\n- Lipstick = 15\n- Glasses (reading glasses) = 10\n- Coupons = 8\n\nQ: Name something people do at a retirement home\n- Play bingo (bingo) = 40\n- Play cards (cards) = 25\n- Watch TV (tv) = 20\n- Nap (sleep) = 10\n\`\`\``);
await phone.getByRole('button', { name: 'Check boards' }).click();
await shot('boards-preview', 'phone');
await phone.getByRole('button', { name: 'Save pack' }).click();
await phone.goto(`${BASE}/crowd-says/new`);
check((await phone.locator('body').innerText()).includes("Grandma's 80th"), 'Pasted boards appear as a pack in game setup');

check(errors.length === 0, `No page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
console.log(results.join('\n'));
await browser.close();
process.exit(results.some((r) => r.startsWith('❌')) ? 1 : 0);
