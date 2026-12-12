import { getQuery, sendJson } from '../lib/http.js';
import { withUser } from '../lib/api.js';
import * as store from '../lib/store.js';

export default withUser(async (req, res, username) => {
  const user = (await store.get(`user:${username}`)) || { username, business: null };
  const prev_visit = user.last_visit || null;
  if (getQuery(req).visit) {
    user.prev_visit = prev_visit;
    user.last_visit = new Date().toISOString();
    await store.set(`user:${username}`, user);
  }
  sendJson(res, 200, { username, business: user.business || null, prev_visit: user.prev_visit || null });
});
