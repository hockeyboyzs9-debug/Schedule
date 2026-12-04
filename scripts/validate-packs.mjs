// Validates every content pack JSON in src/games/*/content against the content-pack schema.
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import fs from 'node:fs';
import path from 'node:path';

const schema = JSON.parse(fs.readFileSync('.claude/skills/game-content-writer/references/content-pack.schema.json', 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);
let bad = 0;
for (const game of fs.readdirSync('src/games')) {
  const dir = path.join('src/games', game, 'content');
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const file = path.join(dir, f);
    const ok = validate(JSON.parse(fs.readFileSync(file, 'utf8')));
    console.log(`${ok ? '✓' : '✗'} ${file}`);
    if (!ok) { bad++; console.log(validate.errors.slice(0, 5)); }
  }
}
process.exit(bad ? 1 : 0);
