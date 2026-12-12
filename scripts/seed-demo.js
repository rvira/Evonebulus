// Generate committed demo seed data from LIVE Tavily + Claude (real events, real URLs).
// Usage: node --env-file=.env scripts/seed-demo.js
// Writes data/seed-kb.json, data/seed-changes.json and the demo health into data/seed-store.json.
import { writeFileSync, readFileSync } from 'node:fs';
import * as store from '../lib/store.js';
import { refreshKB, refreshBusiness } from '../lib/refresh.js';

if (process.env.KV_REST_API_URL) { console.error('Unset KV_REST_API_URL so the script uses the in-memory store.'); process.exit(1); }
const log = (e) => console.log(e.type === 'error' ? `! ${e.message}` : `- ${e.text}`);

await refreshKB({ onEvent: log, perBusiness: false });
const r = await refreshBusiness('demo', 'full', { onEvent: log });
console.log(r.message);

const kb = [...((await store.get('kb:restaurant'))?.entries || []), ...((await store.get('kb:retail'))?.entries || [])];
writeFileSync('data/seed-kb.json', JSON.stringify(kb, null, 2) + '\n');
writeFileSync('data/seed-changes.json', JSON.stringify((await store.get('changes:demo')) || [], null, 2) + '\n');
const seed = JSON.parse(readFileSync('data/seed-store.json', 'utf8'));
seed['health:demo'] = await store.get('health:demo');
writeFileSync('data/seed-store.json', JSON.stringify(seed, null, 2) + '\n');
console.log(`Wrote ${kb.length} KB entries, ${(await store.get('changes:demo'))?.length || 0} changes.`);
