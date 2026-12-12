// Run the daily KB job locally: node --env-file=.env scripts/refresh-kb.js
import { refreshKB } from '../lib/refresh.js';
const report = await refreshKB({ onEvent: (e) => console.log(e.type === 'error' ? `! ${e.message}` : `- ${e.text}`), perBusiness: false });
console.log(JSON.stringify(report, null, 2));
