// UI-DIET-SPEC 8.2: gzip size of the built app against the budgets. Run after `npm run build`.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET = { initialJs: 85, initialCss: 8, lazyJs: 320 };
const html = readFileSync('dist/index.html', 'utf8');
const kb = (f) => gzipSync(readFileSync(join('dist/assets', f)), { level: 9 }).length / 1024;
const sum = { initialJs: 0, initialCss: 0, lazyJs: 0 };

for (const f of readdirSync('dist/assets').filter((f) => /\.(js|css)$/.test(f))) {
  const size = kb(f);
  const initial = html.includes(f);
  // lazyJs is the map (MapLibre + NazarMap); lazy screens (Drive, Officer, Report, Profile) are listed only.
  const map = /^(maplibre-gl|NazarMap)-/.test(f);
  const key = f.endsWith('.css') ? (initial ? 'initialCss' : null) : initial ? 'initialJs' : map ? 'lazyJs' : null;
  if (key) sum[key] += size;
  console.log(`${initial ? 'INITIAL' : 'lazy   '} ${size.toFixed(1).padStart(7)} KB  ${f}`);
}
let fail = /fonts\.(googleapis|gstatic)\.com/.test(html);
if (fail) console.log('FAIL web font still referenced in index.html');
for (const [k, max] of Object.entries(BUDGET)) {
  const ok = sum[k] <= max;
  fail ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${k} ${sum[k].toFixed(1)} KB (budget ${max})`);
}
process.exit(fail ? 1 : 0);
