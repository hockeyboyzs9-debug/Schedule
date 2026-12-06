// NCL price check in the cloud browser (Playwright Chromium).
// Usage: node cruise-tracker/scripts/ncl-check.cjs <quote-id>
// Prints one JSON result (see .claude/skills/cruise-quote-tracker/SKILL.md §2) and saves proof files.
// Run with: NODE_PATH=$(npm root -g) node ...   (Playwright is preinstalled globally in the cloud sandbox)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const today = new Date().toISOString().slice(0, 10);
const out = (o) => { console.log(JSON.stringify(o, null, 2)); process.exit(0); };

(async () => {
  const id = process.argv[2];
  const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'quotes.json'), 'utf8')).quotes.find((x) => x.id === id);
  if (!q) throw new Error('quote not found: ' + id);
  const shipCode = q.ship_code || q.ship.replace(/^Norwegian\s+/i, '').split(/\s+/).pop().toUpperCase();
  const nGuests = q.guests.length;
  const shot = path.join(ROOT, 'screenshots', `${id}_${today}.png`);
  const raw = path.join(ROOT, 'screenshots', `${id}_${today}.json`);
  const result = { quote_id: id, checked_at: new Date().toISOString(), status: 'broken', currency: 'USD',
    category_code: q.category_code, screenshot: path.relative(path.resolve(ROOT, '..'), shot), broken_step: null, notes: '' };
  const fail = (step, msg) => { result.broken_step = step; result.notes = msg; out(result); };

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York', userAgent: UA });
  const p = await ctx.newPage();
  const api = (url, body) => p.evaluate(async ([url, body]) => {
    const r = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    return { status: r.status, json: r.ok ? await r.json() : null, text: r.ok ? '' : (await r.text()).slice(0, 300) };
  }, [url, body]);

  try {
    // Step 1: open the ship's search page (also gets the site's bot-check cookies).
    await p.goto(`https://www.ncl.com/vacations?ships=${shipCode}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(5000);
    if (!/NCL|Norwegian/i.test(await p.title())) return fail(1, 'Search page did not load (title: ' + (await p.title()) + ')');

    // Step 2: list the ship's itineraries, then find the sailing date in each one's sailings.
    let codes = [];
    for (let off = 0; off < 120; off += 12) {
      const r = await api(`/api/v2/vacations/search?ships=${shipCode}&filterConfig=search-filters-configuration&limit=12&offset=${off}`);
      if (r.status !== 200) return fail(2, `search API HTTP ${r.status}`);
      const items = r.json.itineraries || [];
      codes.push(...items.map((i) => i.code).filter((c) => c.startsWith(shipCode)));
      if (items.length < 12) break;
    }
    if (!codes.length) return fail(2, 'no itineraries returned for ship code ' + shipCode);
    let hit = null;
    for (const c of codes) {
      const r = await api(`/api/vacation-builder/v2/itinerary/${c}/sailings?numberOfGuests=${nGuests}`);
      if (r.status !== 200) continue;
      const s = (r.json.results || []).find((x) => x.sailing.sailStartDate.startsWith(q.sail_date));
      if (s) { hit = { code: c, ...s }; break; }
      await p.waitForTimeout(800);
    }
    if (!hit) { result.status = 'sailing_not_found'; result.notes = `${q.ship} ${q.sail_date} not in ${codes.length} itineraries`; await browser.close(); return out(result); }
    const pkg = hit.sailing.packageId;
    result.itinerary_code = hit.code; result.package_id = pkg;

    // Step 3: open the Staterooms & Offers page for that sailing.
    let availability = null, uiPriceBody = null;
    p.on('response', async (r) => { if (r.url().includes('/stateroom-types-availability')) { try { availability = await r.json(); } catch {} } });
    p.on('request', (r) => { if (r.url().includes('/vacation-builder/price-summary') && r.method() === 'POST') uiPriceBody = JSON.parse(r.postData() || '{}'); });
    await p.goto(`https://www.ncl.com/vacation-builder/planning/stateroom?itineraryCode=${hit.code}&packageId=${pkg}&guests=${nGuests}&gateway=NONE`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.getByText('Stateroom Category').first().waitFor({ timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(3000);
    if (!availability) return fail(3, 'stateroom page loaded no availability data');

    // Step 4: find the cabin card that holds the category, check availability.
    let card = null, typeCode = null;
    for (const t of availability.results[0].result.stateroomTypesPricing)
      for (const s of t.stateroomsPricing || [])
        if ((s.stateroom.categoryIds || []).includes(q.category_code)) {
          const cat = (s.categoryPricing || []).find((c) => c.standardOption?.pricedCategoryCode === q.category_code);
          card = { title: s.stateroom.title, available: cat ? cat.isAvailable : s.isAvailable, soldOut: cat ? cat.isSoldOut : s.isSoldOut };
          typeCode = t.code;
        }
    if (!card) return fail(4, `category ${q.category_code} not listed for this sailing`);
    if (!card.available || card.soldOut) { result.status = 'sold_out'; result.notes = `${q.category_code} (${card.title}) not available`; await p.screenshot({ path: shot }); await browser.close(); return out(result); }

    // Step 5: click "Select" on that card like a person, so the site builds its own price request (with today's default offers).
    const sel = p.getByText('Select', { exact: true });
    let clicked = false;
    for (let i = 0; i < (await sel.count()); i++) {
      const head = await sel.nth(i).evaluate((b) => { let a = b.parentElement; while (a && !/Per Person/.test(a.textContent)) a = a.parentElement; return a ? a.textContent.trim() : ''; });
      if (head.startsWith(card.title + '$')) { await sel.nth(i).click(); clicked = true; break; }
    }
    if (!clicked) return fail(5, `no "Select" button on a card titled "${card.title}"`);
    await p.waitForTimeout(8000);
    await p.screenshot({ path: shot });
    if (!uiPriceBody) return fail(5, 'clicking Select did not request a price summary');

    // Step 6: re-ask the same price summary for the exact category code.
    uiPriceBody.stateroomFilters[0].pricedCategoryCode = q.category_code;
    uiPriceBody.stateroomFilters[0].stateroomTypeCode = typeCode;
    const ps = await api('/api/vacation-builder/price-summary', uiPriceBody);
    if (ps.status !== 200) return fail(6, `price-summary HTTP ${ps.status}: ${ps.text}`);
    fs.writeFileSync(raw, JSON.stringify({ request: uiPriceBody, response: ps.json }, null, 1));
    const groups = ps.json.staterooms[0].pricing.priceGroups;
    const g = (code) => groups.find((x) => x.code === code);
    const fare = g('STATEROOM')?.priceItems.filter((i) => !i.strikethrough).reduce((s, i) => s + (i.totalPrice || 0), 0) ?? null;
    const strike = g('STATEROOM')?.priceItems.find((i) => i.strikethrough)?.totalPrice ?? null;
    const taxes = ps.json.total.taxesAndFees;
    const perks = (g('FREE-AT-SEA')?.priceItems || []).map((i) => ({ title: i.title, total: i.totalPrice, per_guest: (i.guests || []).map((x) => x.price) }));
    Object.assign(result, {
      status: 'ok',
      fare_plus_taxes: fare + taxes,              // compare this to the quote's cruise_fare_to_compare
      fare, taxes_and_fees: taxes, was_fare: strike,
      perks_charges: g('FREE-AT-SEA')?.price ?? 0, perks,
      site_grand_total: ps.json.total.grandTotal,
      price_per_person: Math.round(((fare + taxes) / nGuests) * 100) / 100,
      includes_taxes: true,
      promo_text: (g('STATEROOM')?.priceItems || []).filter((i) => !i.strikethrough).map((i) => i.title).join(', '),
      notes: 'Ages are not applied at this step on ncl.com; priced for ' + nGuests + ' guests in ' + q.category_code + '. Screenshot shows the card page.',
    });
  } catch (e) {
    return fail(result.broken_step || 0, 'error: ' + e.message.split('\n')[0]);
  } finally {
    await browser.close().catch(() => {});
  }
  out(result);
})();
