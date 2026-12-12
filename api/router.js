// Single Vercel Function that dispatches every /api/* route (Hobby plan allows 12 functions).
// vercel.json rewrites /api/:path* -> /api/router?path=:path*; handlers live in routes/.
import login from '../routes/login.js';
import logout from '../routes/logout.js';
import me from '../routes/me.js';
import business from '../routes/business.js';
import lookup from '../routes/lookup.js';
import health from '../routes/health.js';
import changes from '../routes/changes.js';
import refreshBusiness from '../routes/refresh-business.js';
import plan from '../routes/plan.js';
import react from '../routes/react.js';
import briefs from '../routes/briefs.js';
import kb from '../routes/kb.js';
import kbRefresh from '../routes/kb/refresh.js';
import cronRefresh from '../routes/cron/refresh.js';
import { sendJson } from '../lib/http.js';

export const ROUTES = {
  login, logout, me, business, lookup, health, changes, 'refresh-business': refreshBusiness,
  plan, react, briefs, kb, 'kb/refresh': kbRefresh, 'cron/refresh': cronRefresh,
};

export function routeName(reqUrl) {
  const u = new URL(reqUrl, 'http://localhost');
  const p = u.searchParams.get('path') || u.pathname.replace(/^\/api\/?/, '');
  return p.replace(/^\/+|\/+$/g, '');
}

export default async function handler(req, res) {
  const fn = ROUTES[routeName(req.url)];
  if (!fn) return sendJson(res, 404, { error: 'Not found' });
  return fn(req, res);
}
