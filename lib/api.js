// Shared endpoint helpers: auth guard + uniform error handling.
import { getUser } from './auth.js';
import { sendJson } from './http.js';
import * as store from './store.js';

export function withUser(fn) {
  return async (req, res) => {
    const username = getUser(req);
    if (!username) return sendJson(res, 401, { error: 'Not logged in' });
    try { return await fn(req, res, username); }
    catch (e) {
      console.error(e);
      if (!res.headersSent) sendJson(res, e.name === 'ConfigError' ? 503 : 500, { error: e.message || 'Server error' });
      else { try { res.write(JSON.stringify({ type: 'error', message: e.message }) + '\n'); res.end(); } catch {} }
    }
  };
}

export async function getProfile(username) {
  const u = await store.get(`user:${username}`);
  return u?.business || null;
}
