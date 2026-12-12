import { getQuery, sendJson } from '../lib/http.js';
import { withUser } from '../lib/api.js';
import * as store from '../lib/store.js';

export default withUser(async (req, res, username) => {
  const { change_id } = getQuery(req);
  if (!change_id) return sendJson(res, 400, { error: 'change_id is required' });
  const changes = (await store.get(`changes:${username}`)) || [];
  if (!changes.some((c) => c.id === change_id)) return sendJson(res, 404, { error: 'Event not found.' });
  sendJson(res, 200, { briefs: (await store.get(`briefs:${change_id}`)) || [] });
});
