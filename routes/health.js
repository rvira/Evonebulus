import { sendJson } from '../lib/http.js';
import { withUser } from '../lib/api.js';
import * as store from '../lib/store.js';
import { getRefreshState } from '../lib/refresh.js';

export default withUser(async (req, res, username) => {
  const health = await store.get(`health:${username}`);
  const st = await getRefreshState(username);
  sendJson(res, 200, {
    health: health || null,
    last_refresh: st.last ? { at: st.last.at, mode: st.last.mode, message: st.last.message } : null,
    auto_paused: st.autoPaused, searches_today: st.searchesToday, cooldown_remaining_s: st.cooldownRemaining,
  });
});
