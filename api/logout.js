import { sendJson } from '../lib/http.js';
import { logoutCookie } from '../lib/auth.js';

export default async function handler(req, res) {
  sendJson(res, 200, { ok: true }, { 'Set-Cookie': logoutCookie() });
}
