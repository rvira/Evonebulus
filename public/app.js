// Shared browser helpers for Home Turf. No dependencies.

/** JSON fetch. Throws {status, data} on non-2xx. */
export async function api(path, opts = {}) {
  const init = { method: opts.method || 'GET', headers: {} };
  if (opts.body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, init);
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok) throw { status: res.status, data: data || { error: `HTTP ${res.status}` } };
  return data;
}

/**
 * Stream an NDJSON endpoint, calling onEvent for each parsed line.
 * If the response is not 2xx, throws {status, data} (data parsed as JSON when possible).
 */
export async function streamNdjson(url, opts = {}, onEvent = () => {}) {
  const init = { method: opts.method || 'GET', headers: {} };
  if (opts.body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, init);
  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch { data = { error: `HTTP ${res.status}` }; }
    throw { status: res.status, data };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  const handle = (line) => {
    line = line.trim();
    if (!line) return;
    try { onEvent(JSON.parse(line)); } catch { /* ignore malformed line */ }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      handle(buf.slice(0, idx));
      buf = buf.slice(idx + 1);
    }
  }
  handle(buf);
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function srcFor(sources, n) {
  return (sources || []).find((s) => Number(s.n) === Number(n)) || (sources || [])[Number(n) - 1];
}

export function supLink(n, sources) {
  const s = srcFor(sources, n);
  if (!s || !s.url) return `<sup class="cite">[${esc(n)}]</sup>`;
  return `<sup class="cite"><a href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title || s.url)}">${esc(n)}</a></sup>`;
}

/** Escape text then turn [n] / [n][m] / [n, m] markers into superscript source links. */
export function cite(text, sources) {
  return esc(text).replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, (_, nums) =>
    nums.split(',').map((n) => supLink(n.trim(), sources)).join(''));
}

/** Render a sources:[n] array as superscript links. */
export function citeList(nums, sources) {
  return (nums || []).map((n) => supLink(n, sources)).join('');
}

export function timeAgo(iso) {
  if (!iso) return 'never';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function errMsg(e) {
  if (!e) return 'Unknown error';
  if (e.data && e.data.error) return e.data.error;
  if (e.message) return e.message;
  return String(e);
}

/** Fetch /api/me (optionally recording a visit). Redirects to admin login when logged out. */
export async function requireUser(visit = false) {
  try {
    return await api('/api/me' + (visit ? '?visit=1' : ''));
  } catch (e) {
    if (e.status === 401) { location.href = '/admin'; return new Promise(() => {}); }
    throw e;
  }
}

export async function logout() {
  try { await api('/api/logout', { method: 'POST' }); } catch { /* ignore */ }
  location.href = '/admin';
}

let toastTimer;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4000);
}

/** Shared header "More" menu wiring. */
export function wireMoreMenu() {
  const btn = document.getElementById('moreBtn');
  const menu = document.getElementById('moreMenu');
  if (!btn || !menu) return;
  btn.addEventListener('click', (ev) => { ev.stopPropagation(); menu.classList.toggle('open'); });
  document.addEventListener('click', () => menu.classList.remove('open'));
  const lo = document.getElementById('logoutLink');
  if (lo) lo.addEventListener('click', (ev) => { ev.preventDefault(); logout(); });
}

/** Render one agent-feed event into a list element. */
export function feedItem(ev) {
  const li = document.createElement('li');
  li.className = 'feed-' + ev.type;
  if (ev.type === 'thought') li.innerHTML = `<span class="feed-ico">💭</span> ${esc(ev.text)}`;
  else if (ev.type === 'tool_call') {
    const q = ev.label || (ev.input && (ev.input.query || (ev.input.urls || []).join(', '))) || '';
    const verb = { tavily_search: 'Searching', tavily_extract: 'Reading', kb_lookup: 'Checking knowledge base', get_profile: 'Loading profile', get_event: 'Loading event', tavily_crawl: 'Crawling' }[ev.name] || ev.name;
    li.innerHTML = `<span class="feed-ico">🔎</span> <b>${esc(verb)}</b>${q && !ev.label ? ': ' : ' '}${esc(ev.label ? ev.label : q)}`;
  } else if (ev.type === 'tool_result') li.innerHTML = `<span class="feed-ico">✓</span> ${esc(ev.summary || ev.name)}`;
  else if (ev.type === 'step') li.innerHTML = `<span class="feed-ico">›</span> ${esc(ev.text)}`;
  else if (ev.type === 'error') li.innerHTML = `<span class="feed-ico">⚠</span> ${esc(ev.message)}`;
  else return null;
  return li;
}

const TREND = { up: '▲ Trending up', down: '▼ Trending down', flat: '→ Stable', unknown: '' };

export function renderScorecard(scorecard, sources) {
  if (!scorecard || !scorecard.length) return '<p class="muted">No scorecard yet.</p>';
  const srcMap = new Map((sources || []).map((s) => [s.n, s]));
  return `<div class="tiles">${scorecard.map((m) => {
    const na = m.available === false;
    const refs = (m.sources || []).map((n) => srcMap.get(n)).filter(Boolean);
    const detailHtml = na
      ? '<div class="tile-detail">Not indexable on the public web (requires private or point-of-sale access).</div>'
      : refs.length
        ? `<div class="tile-detail">${refs.map((s) => `<a class="tile-src" href="${esc(s.url)}" target="_blank" rel="noopener">↗ ${esc(hostOf(s.url) || s.title || 'Source')}${s.title ? ` — ${esc(s.title)}` : ''}</a>`).join('')}</div>`
        : '';
    return `<article class="tile ${na ? 'na' : ''}">
      <div class="tile-head">
        <div class="tile-metric">${esc(m.metric)}</div>
        <div class="tile-meta">${TREND[m.trend] ? `<span class="trend-${esc(m.trend)}">${TREND[m.trend]}</span> · ` : ''}confidence: ${esc(m.confidence || 'n/a')}</div>
      </div>
      <div class="tile-value">${na ? 'Not available' : cite(m.value, sources)}</div>
      ${detailHtml}
    </article>`;
  }).join('')}</div>`;
}

export function renderSources(sources) {
  if (!sources || !sources.length) return '';
  return `<ol class="sources">${sources.map((s) => `<li value="${esc(s.n)}"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a> <span class="muted small">${esc(hostOf(s.url))}</span></li>`).join('')}</ol>`;
}

export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

export const TYPE_LABELS = {
  competitor_opening: 'Competitor opening',
  competitor_closing: 'Competitor closing',
  chain_move: 'Chain move',
  local_event: 'Local event',
  program: 'Program or grant',
  regulation: 'Regulation',
  local_buzz: 'Local buzz',
  review_shift: 'Review shift',
};

export const STATUS_LABELS = {
  strong: 'Strong',
  stable: 'Stable',
  under_pressure: 'Under pressure',
  at_risk: 'At risk',
};
