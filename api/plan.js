import { getQuery, sendJson, startStream } from '../lib/http.js';
import { withUser, getProfile } from '../lib/api.js';
import * as store from '../lib/store.js';
import { runScout } from '../lib/agents.js';

export default withUser(async (req, res, username) => {
  if (!getQuery(req).run) {
    const saved = await store.get(`plan:${username}`);
    return sendJson(res, 200, { plan: saved?.plan || null, sources: saved?.sources || [], updated_at: saved?.updated_at || null });
  }
  const profile = await getProfile(username);
  if (!profile) return sendJson(res, 400, { error: 'Set up your business first.' });
  const { emit, end } = startStream(res);
  emit({ type: 'step', text: `Scout is researching ${profile.name}…` });
  try {
    const { result, sources, calls } = await runScout({ profile, username, onEvent: emit });
    const saved = { plan: result, sources, calls, updated_at: new Date().toISOString() };
    await store.set(`plan:${username}`, saved);
    emit({ type: 'plan', plan: result, sources });
  } catch (e) { emit({ type: 'error', message: e.message }); }
  end();
});
