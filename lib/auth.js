// Placeholder auth (SPEC 2b): any username/password logs in. NOT real security.
export const COOKIE = 'ht_user';
export const DEMO_USER = 'demo';

export function sanitizeUsername(raw) {
  if (typeof raw !== 'string') return null;
  const u = raw.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40);
  return u.length ? u : null;
}

export function parseCookies(header) {
  const out = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (!k) continue;
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

export function getUser(req) {
  return sanitizeUsername(parseCookies(req.headers?.cookie)[COOKIE] || '');
}

export function loginCookie(username) {
  return `${COOKIE}=${encodeURIComponent(username)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`;
}

export function logoutCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
