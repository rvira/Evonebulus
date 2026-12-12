import { getQuery, sendJson, startStream } from '../lib/http.js';
import { withUser, getProfile } from '../lib/api.js';
import { getRefreshState, gate, refreshBusiness } from '../lib/refresh.js';

export default withUser(async (req, res, username) => {
  const mode = getQuery(req).mode === 'auto' ? 'auto' : 'full';
  if (!(await getProfile(username))) return sendJson(res, 400, { error: 'Set up your business first.' });
  const g = gate({ mode, state: await getRefreshState(username), username });
  if (g.status === 429) return sendJson(res, 429, { error: g.error, retry_after: g.retry_after }, { 'Retry-After': String(g.retry_after) });
  const { emit, end } = startStream(res);
  if (g.cached) { emit({ type: 'result', ...g.result }); return end(); }
  try {
    const r = await refreshBusiness(username, mode, { onEvent: emit });
    emit({ type: 'result', new_count: r.new_count, counts: r.counts, message: r.message, cached: false });
  } catch (e) {
    emit({ type: 'error', message: e.message });
  }
  end();
});
