import { readBody, sendJson, methodNotAllowed } from '../lib/http.js';
import { sanitizeUsername, loginCookie, DEMO_USER } from '../lib/auth.js';
import * as store from '../lib/store.js';

// Placeholder login: any username/password works (SPEC 2b). Passwords are never stored.
export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const body = await readBody(req);
  const username = body.demo ? DEMO_USER : sanitizeUsername(body.username);
  if (!username) return sendJson(res, 400, { error: 'Enter a username (letters, numbers, . _ -).' });
  let user = await store.get(`user:${username}`);
  if (!user) { user = { username, business: null }; await store.set(`user:${username}`, user); }
  sendJson(res, 200, { ok: true, username, has_business: !!user.business }, { 'Set-Cookie': loginCookie(username) });
}
