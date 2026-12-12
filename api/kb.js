import { getQuery, sendJson } from '../lib/http.js';
import * as store from '../lib/store.js';
import { industries } from '../lib/industries.js';
import { pruneKb } from '../lib/refresh.js';

export default async function handler(req, res) {
  const { industry } = getQuery(req);
  if (!industry) {
    const out = [];
    for (const ind of industries()) {
      const kb = (await store.get(`kb:${ind.id}`)) || { entries: [] };
      out.push({ id: ind.id, name: ind.name, count: pruneKb(kb.entries).length, updated_at: kb.updated_at || null });
    }
    return sendJson(res, 200, { industries: out });
  }
  if (!industries().some((i) => i.id === industry)) return sendJson(res, 404, { error: 'Unknown industry' });
  const kb = (await store.get(`kb:${industry}`)) || { entries: [] };
  const entries = pruneKb(kb.entries);
  sendJson(res, 200, { industry, entries, updated_at: kb.updated_at || null, count: entries.length });
}
