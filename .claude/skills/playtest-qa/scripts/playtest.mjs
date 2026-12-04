#!/usr/bin/env node
// Two-screen playtest starter. Copy to tests/playtest/<game>.mjs and adapt the STEPS.
// Usage: BASE_URL=http://localhost:5173 GAME=my-game node playtest.mjs
// Expects the app to support: /host/:room?game=<id>&timer=3  and  /display/:room
// and elements with data-testid attributes named below (adjust to match the app).
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const GAME = process.env.GAME ?? 'my-game';
const ROOM = process.env.ROOM ?? 'TEST';
const OUT = `playtest-output/${GAME}`;
const SCALE = Number(process.env.SCALE ?? 1); // 2 for screenshots sent to the user
fs.mkdirSync(OUT, { recursive: true });

const wk = await webkit.launch();
const cr = await chromium.launch();
const host = await (await wk.newContext({ ...devices['iPhone 13'] })).newPage();
const tv = await (await cr.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SCALE })).newPage();

let n = 0;
async function snap(phase) {
  const id = String(++n).padStart(2, '0');
  await host.screenshot({ path: `${OUT}/${id}-${phase}-host.png` });
  await tv.screenshot({ path: `${OUT}/${id}-${phase}-tv.png` });
  console.log(`📸 ${id} ${phase}`);
}
async function tap(testId) {
  await host.getByTestId(testId).click();
  await tv.waitForTimeout(600); // let sync + animation settle
}
async function tvMustNotShow(text, when) {
  if (text && (await tv.locator('body').innerText()).includes(text)) {
    throw new Error(`TV showed the answer "${text}" during ${when}`);
  }
}

await host.goto(`${BASE}/host/${ROOM}?game=${GAME}&timer=3`);
await tv.goto(`${BASE}/display/${ROOM}`);
await tv.getByTestId('start-display').click().catch(() => {}); // audio-unlock gesture
await snap('lobby');

// ---- STEPS: adapt to the game ----
await tap('start-game');
for (let i = 0; i < 50; i++) {
  const answer = await host.getByTestId('private-answer').innerText().catch(() => null);
  await snap(`item-${i + 1}`);
  await tvMustNotShow(answer, `item ${i + 1}`);
  await tap('reveal');
  await snap(`reveal-${i + 1}`);
  await host.getByTestId('award-0').click().catch(() => {});
  const next = host.getByTestId('next');
  if (!(await next.isVisible().catch(() => false))) break;
  await tap('next');
  if (await tv.getByTestId('phase-finished').isVisible().catch(() => false)) break;
}
await snap('final');

// Reconnect check: reload the TV, then it must catch up to the same phase.
const before = await tv.getByTestId('phase').innerText().catch(() => '');
await tv.reload();
await tv.waitForTimeout(1500);
const after = await tv.getByTestId('phase').innerText().catch(() => '');
console.log(before === after ? '✅ reconnect restored phase' : `❌ reconnect: "${before}" → "${after}"`);

await wk.close();
await cr.close();
console.log(`Done. Screenshots in ${OUT}/`);
