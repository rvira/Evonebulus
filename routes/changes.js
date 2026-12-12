import { sendJson } from '../lib/http.js';
import { withUser } from '../lib/api.js';
import * as store from '../lib/store.js';
import { sortChanges, pruneOld } from '../lib/sort.js';

export function markNew(changes, prevVisit, now = Date.now()) {
  const pv = prevVisit ? Date.parse(prevVisit) : now - 24 * 3600e3;
  return changes.map((c) => ({ ...c, is_new: Date.parse(c.created_at || 0) > pv }));
}

export default withUser(async (req, res, username) => {
  const user = await store.get(`user:${username}`);
  const changes = sortChanges(pruneOld((await store.get(`changes:${username}`)) || []));
  sendJson(res, 200, { changes: markNew(changes, user?.prev_visit), prev_visit: user?.prev_visit || null });
});
