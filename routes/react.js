import { getQuery, sendJson, startStream } from '../lib/http.js';
import { withUser, getProfile } from '../lib/api.js';
import * as store from '../lib/store.js';
import { runResponder } from '../lib/agents.js';

export default withUser(async (req, res, username) => {
  const { change_id, question = '' } = getQuery(req);
  const profile = await getProfile(username);
  if (!profile) return sendJson(res, 400, { error: 'Set up your business first.' });
  const changes = (await store.get(`changes:${username}`)) || [];
  const change = changes.find((c) => c.id === change_id);
  if (!change) return sendJson(res, 404, { error: 'Event not found.' });
  const { emit, end } = startStream(res);
  emit({ type: 'step', text: `Responder is researching: ${change.headline}` });
  try {
    const q = String(question).slice(0, 500);
    const { result, sources } = await runResponder({ profile, username, change, question: q, onEvent: emit });
    const entry = { brief: result, sources, question: q, created_at: new Date().toISOString() };
    const briefs = (await store.get(`briefs:${change_id}`)) || [];
    await store.set(`briefs:${change_id}`, [entry, ...briefs].slice(0, 10));
    emit({ type: 'brief', brief: result, sources, change_id });
  } catch (e) { emit({ type: 'error', message: e.message }); }
  end();
});
