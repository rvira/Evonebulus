import {
  api, streamNdjson, esc, cite, citeList, timeAgo, fmtDate, errMsg, requireUser,
  toast, wireMoreMenu, feedItem, renderSources, TYPE_LABELS, STATUS_LABELS,
} from '/app.js';

const $ = (id) => document.getElementById(id);
const AUTO_MS = 5 * 60 * 1000;
const PAGE = 15;

let me = null;
let changes = [];
let health = null;
let lastRefreshAt = null;
let autoPaused = false;
let showAll = false;
let openId = null;
let refreshing = false;
let autoTimer = null;

wireMoreMenu();

function showErr(e) { $('err').textContent = errMsg(e); $('err').classList.remove('hidden'); }
function clearErr() { $('err').classList.add('hidden'); }

/* ---------- Loading ---------- */

async function loadAll() {
  const [h, c] = await Promise.all([
    api('/api/health').catch((e) => { showErr(e); return null; }),
    api('/api/changes').catch((e) => { showErr(e); return null; }),
  ]);
  if (h) {
    health = h.health;
    lastRefreshAt = h.last_refresh ? h.last_refresh.at : null;
    autoPaused = !!h.auto_paused;
  }
  if (c) changes = c.changes || [];
  render();
}

function render() {
  renderHeader();
  renderHealth();
  const empty = !health && changes.length === 0;
  $('emptyCard').classList.toggle('hidden', !empty);
  $('eventsCard').classList.toggle('hidden', empty);
  $('refreshBtn').classList.toggle('hidden', empty);
  if (!empty) renderEvents();
}

function renderHeader() {
  const b = me.business;
  $('bizName').textContent = `· ${b.name}, ${b.city}`;
  document.title = `Home Turf · ${b.name}`;
  $('lastRef').textContent = lastRefreshAt ? `Last refreshed ${timeAgo(lastRefreshAt)}` : '';
  $('paused').classList.toggle('hidden', !autoPaused);
  $('emptyText').textContent = `We'll scan news, Reddit, reviews and city sources for ${b.name} in about a minute.`;
}

function renderHealth() {
  const el = $('healthBody');
  if (!health) {
    el.innerHTML = `<p class="muted">No assessment yet. Generate your intel to see how ${esc(me.business.name)} is doing against the chains nearby.</p>`;
    return;
  }
  const st = health.status || 'stable';
  const c = health.counts || {};
  el.innerHTML = `
    <div class="health-head">
      <span class="dot ${esc(st)}"></span>
      <span class="health-status">${esc(STATUS_LABELS[st] || st)}${health.qualifier ? `<span class="qual">, ${esc(health.qualifier)}</span>` : ''}</span>
      <span class="health-fresh">updated ${esc(timeAgo(health.updated_at || lastRefreshAt))}<button id="miniRefresh" title="Refresh my intel">↻</button></span>
    </div>
    <p class="health-summary">${cite(health.summary || '', health.sources)}</p>
    ${health.top_action && health.top_action.text ? `<button class="do-first" id="doFirst"><b>Do this first:</b> ${esc(health.top_action.text)} →</button>` : ''}
    <div class="counts">${plural(c.high_threats ?? 0, 'high threat', 'high threats')} · ${plural(c.high_opps ?? 0, 'high opportunity', 'high opportunities')} · ${plural(c.total ?? changes.length, 'event', 'events')} tracked</div>`;
  $('miniRefresh').addEventListener('click', () => refresh('full'));
  const df = $('doFirst');
  if (df) df.addEventListener('click', () => {
    const id = health.top_action.change_id;
    const ch = changes.find((x) => x.id === id);
    if (ch) { openId = id; renderEvents(); openDrawer(ch, ''); }
    else toast('That event is no longer in your feed.');
  });
}

/* ---------- Events ---------- */

function filtered() {
  const dir = $('fDir').value, mag = $('fMag').value, type = $('fType').value;
  const days = Number($('fDays').value || 30);
  const cutoff = Date.now() - days * 86400000;
  return changes.filter((c) => {
    if (dir && c.direction !== dir) return false;
    if (mag && c.magnitude !== mag) return false;
    if (type && c.type !== type) return false;
    // Recent = published OR picked up by Home Turf within the window (older stories found today still count).
    const times = [c.published, c.created_at].map((x) => new Date(x).getTime()).filter((t) => !Number.isNaN(t));
    const d = times.length ? Math.max(...times) : NaN;
    if (!Number.isNaN(d) && d < cutoff && !c.is_new) return false;
    return true;
  });
}

function magLabel(m) { return { high: 'HIGH', medium: 'MED', low: 'LOW' }[m] || String(m || '').toUpperCase(); }

function renderEvents() {
  const list = filtered();
  const shown = showAll ? list : list.slice(0, PAGE);
  $('noMatch').classList.toggle('hidden', list.length > 0);
  $('showMore').classList.toggle('hidden', showAll || list.length <= PAGE);
  $('showMore').textContent = `Show ${list.length - PAGE} more`;
  $('events').innerHTML = shown.map((c) => `
    <li class="ev ${esc(c.magnitude)}" data-id="${esc(c.id)}">
      <div class="ev-row">
        <span class="arrow ${esc(c.direction)}">${c.direction === 'threat' ? '▼' : '▲'}</span>
        <span class="badge ${esc(c.direction)} ${esc(c.magnitude)}">${magLabel(c.magnitude)}</span>
        <span class="ev-headline">${esc(c.headline)}</span>
        <span class="ev-date">${esc(fmtDate(c.published || c.created_at))}</span>
        <span>${c.is_new ? '<span class="new-tag">NEW</span>' : ''}</span>
      </div>
      ${openId === c.id ? detailHtml(c) : ''}
    </li>`).join('');
  if (openId) wireDetail();
}

function detailHtml(c) {
  const isThreat = c.direction === 'threat';
  const src = c.url ? ` · <a href="${esc(c.url)}" target="_blank" rel="noopener">source</a>` : '';
  const acts = (c.actions || []).map((a) => `
    <li>${esc(a.text)}<div class="act-meta">Effort: ${esc(a.effort || '?')} · Impact: ${esc(a.impact || '?')}${a.deadline ? ` · ${esc(deadlineText(fmtDate(a.deadline)))}` : ''}</div></li>`).join('');
  return `
    <div class="ev-detail">
      <div class="ev-meta ${esc(c.direction)}">${isThreat ? '▼ Threat' : '▲ Opportunity'} · ${esc(magLabel(c.magnitude))} · <span class="muted">confidence ${esc(c.confidence || 'n/a')} · ${esc(fmtDate(c.published || c.created_at))}${src}<span class="type-chip">${esc(TYPE_LABELS[c.type] || c.type || '')}</span></span></div>
      <h3>${esc(c.headline)}</h3>
      <p><b>What happened:</b> ${cite(c.what_happened || c.summary || '', c.sources)}</p>
      <p><b>Why it matters to you:</b> ${cite(c.rationale || '', c.sources)}</p>
      ${acts ? `<div class="actions-head ${esc(c.direction)}">${isThreat ? 'MITIGATE THE DAMAGE' : 'CAPITALIZE ON IT'}</div><ol class="actions">${acts}</ol>` : ''}
      ${c.outcome ? `<p class="outcome">${isThreat ? 'Damage limited' : 'Expected upside'}: ${cite(stripOutcomeLabel(c.outcome), c.sources)}</p>` : ''}
      <div class="ev-buttons">
        <button class="btn-primary" data-act="dig">Dig deeper: research a full plan</button>
        <form class="ask" data-act="ask"><input aria-label="Ask about this event" placeholder="Ask about this event…" name="q"><button type="submit">Ask</button></form>
      </div>
    </div>`;
}

function wireDetail() {
  const li = document.querySelector(`.ev[data-id="${CSS.escape(openId)}"]`);
  if (!li) return;
  const c = changes.find((x) => x.id === openId);
  const dig = li.querySelector('[data-act="dig"]');
  if (dig) dig.addEventListener('click', (ev) => { ev.stopPropagation(); openDrawer(c, ''); });
  const form = li.querySelector('form[data-act="ask"]');
  if (form) {
    form.addEventListener('click', (ev) => ev.stopPropagation());
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const q = form.q.value.trim();
      if (q) openDrawer(c, q);
    });
  }
}

$('events').addEventListener('click', (ev) => {
  const row = ev.target.closest('.ev-row');
  if (!row) return;
  const id = row.parentElement.dataset.id;
  openId = openId === id ? null : id;
  renderEvents();
});
$('showMore').addEventListener('click', () => { showAll = true; renderEvents(); });
$('filterToggle').addEventListener('click', () => $('filters').classList.toggle('hidden'));
for (const id of ['fDir', 'fMag', 'fType', 'fDays']) $(id).addEventListener('change', renderEvents);
$('fType').innerHTML += Object.entries(TYPE_LABELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');

/* ---------- Drawer (reaction brief) ---------- */

let drawerRun = 0;

function closeDrawer() {
  drawerRun++;
  $('drawer').classList.remove('open');
  $('backdrop').classList.remove('open');
  $('drawer').setAttribute('aria-hidden', 'true');
}
$('drawerClose').addEventListener('click', closeDrawer);
$('backdrop').addEventListener('click', closeDrawer);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeDrawer(); });

function renderBrief(brief, sources) {
  if (!brief) return '<p class="muted">No brief returned.</p>';
  const isThreat = brief.direction === 'threat';
  const acts = (brief.actions || []).map((a) => `
    <li>${cite(a.text, sources)} ${citeList(a.sources, sources)}
      <div class="act-meta">Effort: ${esc(a.effort || '?')} · Impact: ${esc(a.impact || '?')}${a.deadline ? ` · ${esc(deadlineText(a.deadline))}` : ''}${a.contact ? ` · Contact: ${esc(a.contact)}` : ''}</div></li>`).join('');
  return `<div class="brief">
    <h4>What changed</h4><p>${cite(brief.what_changed || '', sources)} <span class="muted small">(confidence ${esc(brief.confidence || 'n/a')})</span></p>
    <h4>Likely impact</h4><p>${cite(brief.impact || '', sources)}${brief.direction ? ` <span class="muted small">(${esc(brief.direction)} · ${esc(brief.magnitude || '')})</span>` : ''}</p>
    ${acts ? `<h4 style="color:${isThreat ? 'var(--threat)' : 'var(--opp)'}">${isThreat ? 'Mitigate the damage' : 'Capitalize on it'}</h4><ol class="actions">${acts}</ol>` : ''}
    ${brief.outcome ? `<p class="outcome">${isThreat ? 'Damage limited' : 'Expected upside'}: ${cite(stripOutcomeLabel(brief.outcome), sources)}</p>` : ''}
    ${brief.social_post ? `<h4>Ready-to-post copy</h4><div class="social">${esc(brief.social_post)}</div>` : ''}
    ${sources && sources.length ? `<h4>Sources</h4>${renderSources(sources)}` : ''}
  </div>`;
}

async function openDrawer(change, question) {
  const run = ++drawerRun;
  $('drawerTitle').textContent = question ? `Ask: ${question}` : (change.direction === 'threat' ? 'Mitigate the damage' : 'Capitalize on it');
  $('drawerBody').innerHTML = `
    <p><b>${esc(change.headline)}</b></p>
    <h4>Agent research <span id="dSpin"><span class="spinner"></span></span></h4>
    <ul class="feed" id="dFeed"></ul>
    <div id="dBrief"></div>
    <div id="dPrev"></div>`;
  $('drawer').classList.add('open');
  $('backdrop').classList.add('open');
  $('drawer').setAttribute('aria-hidden', 'false');

  loadPrevBriefs(change.id, run);

  const url = `/api/react?change_id=${encodeURIComponent(change.id)}&question=${encodeURIComponent(question || '')}`;
  try {
    await streamNdjson(url, {}, (ev) => {
      if (run !== drawerRun) return;
      if (ev.type === 'brief') {
        $('dBrief').innerHTML = `<h4>Reaction brief</h4>${renderBrief(ev.brief, ev.sources)}`;
      } else {
        const li = feedItem(ev);
        if (li) $('dFeed').appendChild(li);
      }
    });
  } catch (e) {
    if (run === drawerRun) $('dBrief').innerHTML = `<div class="error-box">${esc(errMsg(e))}</div>`;
  } finally {
    if (run === drawerRun && $('dSpin')) $('dSpin').innerHTML = '';
  }
}

async function loadPrevBriefs(changeId, run) {
  try {
    const r = await api(`/api/briefs?change_id=${encodeURIComponent(changeId)}`);
    if (run !== drawerRun || !r.briefs || !r.briefs.length) return;
    $('dPrev').innerHTML = `<h4>Earlier briefs</h4>` + r.briefs.map((b) => `
      <details class="prev-brief"><summary>${esc(b.question ? `“${b.question}”` : 'Dig deeper')} · ${esc(timeAgo(b.created_at))}</summary>${renderBrief(b.brief, b.sources)}</details>`).join('');
  } catch { /* non-fatal */ }
}

/* ---------- Refresh ---------- */

async function refresh(mode) {
  if (refreshing) return;
  if (mode === 'auto' && autoPaused) return;
  refreshing = true;
  const manual = mode === 'full';
  clearErr();
  if (manual) {
    $('refreshBtn').disabled = true;
    $('generateBtn').disabled = true;
    $('generateBtn').innerHTML = '<span class="spinner"></span>Generating…';
    $('progress').innerHTML = '<span class="spinner"></span>Starting…';
  } else {
    $('autoSpin').classList.remove('hidden');
  }
  let result = null;
  const errors = [];
  try {
    await streamNdjson(`/api/refresh-business?mode=${mode}`, {}, (ev) => {
      if (ev.type === 'step' && manual) $('progress').innerHTML = `<span class="spinner"></span>${esc(ev.text)}`;
      else if (ev.type === 'error') errors.push(ev.message);
      else if (ev.type === 'result') result = ev;
    });
    if (manual) {
      $('progress').textContent = result ? (result.message || `${result.new_count} new changes`) : '';
      if (errors.length) $('progress').textContent += ` · ${errors.join('; ')}`;
    }
    if (result && result.new_count > 0) toast(result.message || `${result.new_count} new changes`);
    else if (manual && result) toast(result.message || 'No new changes');
    await loadAll();
  } catch (e) {
    if (e.status === 429) {
      const msg = `${errMsg(e)}${e.data && e.data.retry_after ? ` (try again in ${e.data.retry_after}s)` : ''}`;
      if (manual) $('progress').textContent = msg;
      if (e.data && /cap|paused/i.test(e.data.error || '')) { autoPaused = true; renderHeader(); }
    } else if (manual) {
      $('progress').textContent = '';
      showErr(e);
    }
  } finally {
    refreshing = false;
    $('refreshBtn').disabled = false;
    $('generateBtn').disabled = false;
    $('generateBtn').textContent = 'Generate my intel';
    $('autoSpin').classList.add('hidden');
  }
}

$('refreshBtn').addEventListener('click', () => refresh('full'));
$('generateBtn').addEventListener('click', () => refresh('full'));

/* Auto-refresh every 5 minutes while the tab is visible (light mode). */
function lastRefreshAge() {
  const t = lastRefreshAt ? new Date(lastRefreshAt).getTime() : 0;
  return Date.now() - t;
}
function startAuto() {
  stopAuto();
  autoTimer = setInterval(() => {
    if (document.visibilityState === 'visible') refresh('auto');
  }, AUTO_MS);
}
function stopAuto() { if (autoTimer) clearInterval(autoTimer); autoTimer = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (lastRefreshAt && lastRefreshAge() > AUTO_MS) refresh('auto');
    startAuto();
  } else {
    stopAuto();
  }
});
// Keep "x min ago" labels fresh.
setInterval(() => { if (me) { renderHeader(); } }, 60000);

/* ---------- Boot ---------- */

me = await requireUser(true);
if (!me.business) { location.href = '/setup'; }
else {
  await loadAll();
  if (document.visibilityState === 'visible') startAuto();
}

// Helpers: the page adds the 'Damage limited' / 'Expected upside' label itself, so drop it if the text repeats it.
function stripOutcomeLabel(t) { return String(t || '').replace(/^\s*(damage limited|expected upside)\s*:\s*/i, ''); }
function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }
// Deadlines are free text ('Dec 20', 'before Christmas', 'within 7 days'): only add 'by' when it reads naturally.
function deadlineText(d) { d = String(d || '').trim(); return /^(by|before|after|within|this|next|today|tonight|tomorrow|end|check|asap|ongoing)\b/i.test(d) ? d : `by ${d}`; }
