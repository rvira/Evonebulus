import { sendJson } from '../../lib/http.js';
import { refreshKB } from '../../lib/refresh.js';

export function authorized(req, secret = process.env.CRON_SECRET) {
  if (!secret) return false;
  return req.headers?.authorization === `Bearer ${secret}`;
}

// Vercel Cron, daily 14:00 UTC (6 AM PT). Rejects any caller without CRON_SECRET.
export default async function handler(req, res) {
  if (!authorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
  const log = [];
  try {
    const report = await refreshKB({ onEvent: (e) => log.push(e.text || e.message) });
    sendJson(res, 200, { ok: true, report, log: log.slice(-50) });
  } catch (e) { sendJson(res, 500, { error: e.message, log: log.slice(-50) }); }
}
