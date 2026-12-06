// Import rows from the owner's "Cruise Tracker" sheet (CSV export) into cruise-tracker/quotes.json.
// Usage: node cruise-tracker/scripts/import-csv.cjs <file.csv> [--rows 0,1] [--dry-run]
//   --rows  the sheet's "index" column values to import (default: all rows)
// Existing quotes (same line + ship + sail date + category + client) are updated, never duplicated.
// The sheet's earlier check columns are kept under "sheet" for reference; they are not treated as our checks.
// Prints one line per row: added / updated / needs review, plus the reasons.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const QUOTES = path.join(ROOT, 'quotes.json');

function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.some((x) => x.trim())).map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

const num = (s) => { if (s == null || s === '') return null; const m = String(s).replace(/[$,]/g, '').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
const blank = (s) => s == null || s === '' || /^(unknown|none reported|none shown)$/i.test(s);

function lineOf(s) {
  if (/royal/i.test(s)) return 'royal-caribbean';
  if (/norwegian|ncl/i.test(s)) return 'ncl';
  return null;
}
function shipSlug(line, ship) {
  // "Utopia of the Seas" -> utopia ; "Norwegian Aura" -> aura
  const s = ship.replace(/^Norwegian\s+/i, '').replace(/\s+of the Seas$/i, '');
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function children(s) {
  // "2 children, ages 9 and 10" / "1 child, age 11" / ""
  if (blank(s)) return [];
  const ages = (s.split(/ages?/i)[1] || '').match(/\d+/g) || [];
  const n = num(s) || ages.length;
  return Array.from({ length: n }, (_, i) => ({ age: ages[i] != null ? Number(ages[i]) : null, type: 'child' }));
}

function toQuote(r) {
  const review = [];
  const line = lineOf(r['Cruise line']);
  if (!line) review.push(`unsupported cruise line "${r['Cruise line']}"`);
  const cat = (r['Category code'] || '').toUpperCase() || null;
  const date = r['Sail date'];
  const client = r['Client ID'] || null;
  const adults = num(r['Adults']) || 2;
  const kids = children(r['Children and ages']);
  const total = num(r['Original total']);
  const ins = num(r['Insurance']);
  const grats = num(r['Prepaid gratuities']);
  const cmp = num(r['Comparable booking total']);
  const addOnText = r['Separate add-ons'] || '';
  const notes = r['Intake notes'] || '';
  const perks = r['Original perks'] || '';

  let compare = cmp;
  if (compare == null && total != null) {
    compare = Math.round((total - (ins || 0) - (grats || 0)) * 100) / 100;
    review.push('no comparable total in sheet; used total − insurance − gratuities');
  }
  if (!blank(addOnText) && !/excludes/i.test(notes)) review.push(`add-ons "${addOnText}": confirm whether they are in the total`);
  if (r['Assignment'] && !/assigned|guarantee/i.test(r['Assignment'])) review.push('assignment type unspecified');
  if (r['Final payment due'] && date && r['Final payment due'] >= date) review.push('final payment date is on/after sail date — confirm');

  // What the comparable total contains, so the site price is built the same way.
  // NCL: if the sheet says beverage/dining packages were retained in the comparable total, add those perk charges.
  let basis = 'fare_plus_taxes';
  const perkCharges = [];
  if (line === 'ncl' && /retains? beverage/i.test(notes)) perkCharges.push('beverage');
  if (line === 'ncl' && /retains?[^.]*dining/i.test(notes)) perkCharges.push('dining');
  if (perkCharges.length) basis = 'fare_plus_taxes_plus_perk_charges';
  else if (line === 'ncl' && /free at sea|beverage|dining|open bar/i.test(perks)) review.push('NCL perks listed: confirm whether their charges are in the comparable total');

  const id = [line === 'ncl' ? 'ncl' : 'rc', shipSlug(line, r['Ship'] || ''), (date || '').replace(/-/g, ''), (cat || 'any').toLowerCase()].join('-');
  return {
    review,
    quote: {
      id,
      line,
      ship: r['Ship'],
      sail_date: date,
      nights: null,
      departure_port: null,
      cabin_type: r['Cabin description'] || null,
      category_code: cat,
      cabin_assignment: /guarantee/i.test(r['Assignment']) ? 'guarantee' : /assigned/i.test(r['Assignment']) ? 'assigned' : null,
      guests: [...Array.from({ length: adults }, () => ({ age: null, type: 'adult' })), ...kids],
      residency: 'MA', // owner rule: Massachusetts unless stated otherwise
      discounts: [],
      quoted_price: total,
      price_basis: 'total',
      includes_taxes: true,
      currency: r['Currency'] || 'USD',
      price_components: {
        insurance: ins, prepaid_gratuities: grats,
        onboard_credit: blank(r['Original onboard credit']) ? null : num(r['Original onboard credit']),
        perks: blank(perks) ? null : perks,
        addons: blank(addOnText) ? {} : { text: addOnText },
        addons_in_total: blank(addOnText) ? null : /included in the stated total/i.test(notes) ? true : null,
      },
      cruise_fare_to_compare: compare,
      compare_basis: basis,
      perk_charges_in_compare: perkCharges,
      final_payment_due: r['Final payment due'] || null,
      deposit_terms: blank(r['Original rate and deposit terms']) ? null : r['Original rate and deposit terms'],
      quoted_on: null,
      client_ref: client,
      status: 'active',
      notes,
      sheet: {
        index: r['index'], checked: r['Checked date (ET)'] || null, source: r['Official source'] || null,
        quoted_cabin: r['Quoted cabin'] || null, verified_comparable: num(r['Verified comparable quote']),
        potential_savings: num(r['Potential fare savings']), promotions: r['Quote promotions'] || null,
        quoted_obc: r['Quoted onboard credit'] || null, status: r['Status'] || null,
        advisor_new_total: num(r['Reported new full total']), advisor_difference: num(r['Reported full-price difference']),
        advisor_breakdown: r['Advisor price breakdown'] || null,
      },
    },
  };
}

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && !/^\d+(,\d+)*$/.test(a));
if (!file) { console.error('usage: import-csv.cjs <file.csv> [--rows 0,1] [--dry-run]'); process.exit(1); }
const ri = args.indexOf('--rows');
const pick = ri >= 0 ? new Set(args[ri + 1].split(',')) : null;
const dry = args.includes('--dry-run');

const db = JSON.parse(fs.readFileSync(QUOTES, 'utf8'));
const rows = parseCsv(fs.readFileSync(file, 'utf8')).filter((r) => !pick || pick.has(r['index']));
const sameTrip = (a, b) => a.line === b.line && a.ship === b.ship && a.sail_date === b.sail_date && a.category_code === b.category_code;
const seen = new Map();
for (const r of rows) {
  const { quote, review } = toQuote(r);
  // Exact duplicate rows for two clients are worth flagging (often a copy-paste).
  const key = JSON.stringify([quote.ship, quote.sail_date, quote.category_code, quote.quoted_price, quote.cruise_fare_to_compare]);
  if (seen.has(key)) review.push(`same trip and price as client ${seen.get(key)} — duplicate row?`);
  seen.set(key, quote.client_ref);

  const existing = db.quotes.find((x) => sameTrip(x, quote) && x.client_ref === quote.client_ref);
  let action;
  if (existing) {
    // Don't overwrite what the owner already confirmed: refresh only the sheet snapshot, report differences.
    existing.sheet = quote.sheet;
    for (const k of ['quoted_price', 'cruise_fare_to_compare', 'final_payment_due', 'cabin_assignment'])
      if (quote[k] != null && existing[k] != null && quote[k] !== existing[k])
        review.push(`sheet ${k} ${quote[k]} ≠ tracked ${existing[k]} — kept tracked value; update by hand if the sheet is right`);
    action = 'updated'; Object.assign(quote, { id: existing.id, cruise_fare_to_compare: existing.cruise_fare_to_compare, compare_basis: existing.compare_basis || 'fare_plus_taxes' });
  } else {
    if (db.quotes.some((x) => x.id === quote.id)) quote.id += '-' + (quote.client_ref || 'x').toLowerCase();
    db.quotes.push(quote); action = 'added';
  }
  console.log(`${action.padEnd(7)} ${quote.id}  ${quote.client_ref} · ${quote.ship} · ${quote.sail_date} · ${quote.category_code} · compare $${quote.cruise_fare_to_compare} (${quote.compare_basis})`);
  for (const m of review) console.log(`        needs review: ${m}`);
}
if (!dry) fs.writeFileSync(QUOTES, JSON.stringify(db, null, 2) + '\n');
