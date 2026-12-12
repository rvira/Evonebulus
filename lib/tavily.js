// Thin wrapper over the Tavily API (api.tavily.com, Bearer tvly-… key).
import { ConfigError } from './claude.js';

function key() {
  const k = process.env.TAVILY_API_KEY;
  if (!k) throw new ConfigError('TAVILY_API_KEY is not set. Add it to .env (local) or Vercel env vars.');
  return k;
}

async function post(path, body, timeoutMs = 30000) {
  const r = await fetch(`https://api.tavily.com${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = null; }
  if (!r.ok) throw new Error(`Tavily ${path} ${r.status}: ${j?.detail?.error || j?.detail || j?.error || text.slice(0, 200)}`);
  return j;
}

export async function search({ query, topic, time_range, max_results = 5, search_depth = 'basic', include_domains }) {
  const body = { query, max_results: Math.min(Math.max(Number(max_results) || 5, 1), 10), search_depth };
  if (topic === 'news' || topic === 'general') body.topic = topic;
  if (['day', 'week', 'month', 'year'].includes(time_range)) body.time_range = time_range;
  if (Array.isArray(include_domains) && include_domains.length) body.include_domains = include_domains.slice(0, 10);
  const j = await post('/search', body);
  return (j.results || []).map((x) => ({
    title: x.title || '', url: x.url, content: x.content || '', published_date: x.published_date || null, score: x.score,
  }));
}

export async function extract(urls) {
  const j = await post('/extract', { urls: urls.slice(0, 3) }, 45000);
  return {
    results: (j.results || []).map((x) => ({ url: x.url, raw_content: x.raw_content || '' })),
    failed: (j.failed_results || []).map((x) => ({ url: x.url, error: x.error })),
  };
}
