// P3/P4 per-business refresh and P2 daily KB job (SPEC 2b, 5b).
import * as store from './store.js';
import { collect, dedupe } from './collector.js';
import { assess } from './analyst.js';
import { sortChanges, pruneOld, countHealth } from './sort.js';
import { industries } from './industries.js';
import * as tavily from './tavily.js';
import { callForcedTool, MODEL } from './claude.js';
import { createHash } from 'node:crypto';

export const CACHE_MS = 4.5 * 60 * 1000;
export const COOLDOWN_MS = 2 * 60 * 1000;
export const DAILY_CAP = 300;

const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const noCaps = (username) => process.env.DEMO_NO_COOLDOWN === '1' && username === 'demo';

export async function getRefreshState(username, now = Date.now()) {
  const last = (await store.get(`last_refresh:${username}`)) || null;
  const lastManual = (await store.get(`last_manual:${username}`)) || null;
  const searchesToday = Number(await store.get(`searches:${username}:${today(now)}`)) || 0;
  const cooldownRemaining = lastManual && !noCaps(username) ? Math.max(0, Math.ceil((COOLDOWN_MS - (now - Date.parse(lastManual))) / 1000)) : 0;
  return { last, searchesToday, cooldownRemaining, autoPaused: !noCaps(username) && searchesToday >= DAILY_CAP };
}

/**
 * Decide whether a refresh may run. Returns { ok:true } | { cached:true, result } | { status:429, error, retry_after }.
 */
export function gate({ mode, state, now = Date.now(), username }) {
  if (state.last?.at && now - Date.parse(state.last.at) < CACHE_MS && mode === 'auto') {
    return { cached: true, result: { ...(state.last.result || {}), cached: true, new_count: 0, message: 'Up to date' } };
  }
  if (!noCaps(username) && state.searchesToday >= DAILY_CAP) {
    return { status: 429, error: 'Daily search cap reached. Auto-refresh paused for today.', retry_after: 3600 };
  }
  if (mode !== 'auto' && state.cooldownRemaining > 0) {
    return { status: 429, error: `Please wait ${state.cooldownRemaining}s before refreshing again.`, retry_after: state.cooldownRemaining };
  }
  return { ok: true };
}

export function summarize(newChanges) {
  if (!newChanges.length) return 'No new changes';
  const parts = [];
  for (const dir of ['threat', 'opportunity']) for (const mag of ['high', 'medium', 'low']) {
    const n = newChanges.filter((c) => c.direction === dir && c.magnitude === mag).length;
    if (n) parts.push(`${n} ${mag[0].toUpperCase() + mag.slice(1)} ${n > 1 ? (dir === 'threat' ? 'threats' : 'opportunities') : dir}`);
  }
  return `${newChanges.length} new change${newChanges.length > 1 ? 's' : ''}: ${parts.join(', ')}`;
}

/** Run a per-business refresh. mode: 'auto' (light) | 'full' | 'cron'. Assumes gate() passed. */
export async function refreshBusiness(username, mode = 'full', { onEvent = () => {}, deps = {} } = {}) {
  const user = await store.get(`user:${username}`);
  const profile = user?.business;
  if (!profile) throw new Error('No business set up for this account.');
  const existing = pruneOld((await store.get(`changes:${username}`)) || []);
  const rotation = Number(await store.get(`rotation:${username}`)) || 0;
  const kb = (await store.get(`kb:${profile.type}`)) || { entries: [] };
  const nowIso = new Date().toISOString();
  if (mode !== 'auto' && mode !== 'cron') await store.set(`last_manual:${username}`, nowIso);

  onEvent({ type: 'step', text: `Reading knowledge base (${kb.entries?.length || 0} items)…` });
  const seen = new Set(existing.map((c) => c.url));
  let collected;
  try {
    collected = await collect(profile, { mode: mode === 'auto' ? 'auto' : 'full', rotation, firstRun: existing.length === 0, seenUrls: seen, onEvent, search: deps.search });
  } catch (e) {
    if (mode !== 'auto' && mode !== 'cron') await store.set(`last_manual:${username}`, null); // failed runs don't charge cooldown
    throw e;
  }
  await store.incrBy(`searches:${username}:${today()}`, collected.searches, 2 * 86400);
  if (mode === 'auto') await store.set(`rotation:${username}`, rotation + 1);

  let newChanges = [];
  let health = await store.get(`health:${username}`);
  if (collected.items.length) {
    onEvent({ type: 'step', text: `Classifying ${collected.items.length} new item${collected.items.length > 1 ? 's' : ''}…` });
    try {
      const r = await assess({ profile, items: collected.items.slice(0, 18), existing, kbEntries: kb.entries || [], username, call: deps.call });
      newChanges = r.newChanges;
      health = r.health;
    } catch (e) {
      onEvent({ type: 'error', message: `Classification failed: ${e.message}` });
      if (mode !== 'auto' && mode !== 'cron') await store.set(`last_manual:${username}`, null);
      if (e.name === 'ConfigError') throw e;
    }
  } else {
    onEvent({ type: 'step', text: 'No new items found.' });
  }
  const all = sortChanges([...newChanges, ...existing]);
  await store.set(`changes:${username}`, all);
  if (health) { health.counts = countHealth(all); await store.set(`health:${username}`, health); }
  const result = { new_count: newChanges.length, counts: countHealth(newChanges), message: summarize(newChanges), cached: false, errors: collected.errors };
  await store.set(`last_refresh:${username}`, { at: new Date().toISOString(), mode, message: result.message, result });
  return { ...result, newChanges };
}

// ---------- P2: daily knowledge base ----------
const submitKb = {
  name: 'submit_kb_entries',
  description: 'Submit short knowledge-base entries for relevant Orange County items only.',
  input_schema: {
    type: 'object',
    properties: {
      entries: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'integer' }, topic: { type: 'string' }, city: { type: 'string' }, category: { type: 'string' },
            title: { type: 'string' }, summary: { type: 'string' }, published: { type: 'string' }, event_date: { type: 'string', description: 'YYYY-MM-DD if this is a dated event' },
          },
          required: ['item', 'topic', 'title', 'summary'],
        },
      },
    },
    required: ['entries'],
  },
};

export function pruneKb(entries, now = Date.now()) {
  return (entries || []).filter((e) => !e.expires_at || Date.parse(e.expires_at) > now);
}

export async function refreshKB({ onEvent = () => {}, perBusiness = true, deps = {} } = {}) {
  const search = deps.search || tavily.search;
  const report = [];
  for (const ind of industries()) {
    const key = `kb:${ind.id}`;
    const kb = (await store.get(key)) || { entries: [] };
    const current = pruneKb(kb.entries);
    const seen = new Set(current.map((e) => e.url));
    const batches = await Promise.all(Object.entries(ind.topics).map(async ([topic, q]) => {
      onEvent({ type: 'step', text: `KB ${ind.name}: ${topic}…` });
      try { return (await search({ ...q, max_results: 5 })).map((r) => ({ ...r, topic })); }
      catch (e) { onEvent({ type: 'error', message: `KB ${ind.id}/${topic}: ${e.message}` }); return []; }
    }));
    const items = dedupe(batches.flat(), seen).slice(0, 30);
    let added = [];
    if (items.length) {
      onEvent({ type: 'step', text: `Summarizing ${items.length} new ${ind.name} items…` });
      try {
        const out = await callForcedTool({
          model: MODEL(), tool: submitKb, call: deps.call, max_tokens: 8000,
          system: 'You maintain a knowledge base for independent Orange County (California) businesses competing with chains. Keep only items relevant to OC (or statewide California rules). Summaries: 1-2 factual sentences from the evidence only.',
          user: `INDUSTRY: ${ind.name}\n\nITEMS:\n${items.map((it, i) => `[${i + 1}] (${it.topic}) ${it.title}\nURL: ${it.url}\n${String(it.content || '').slice(0, 500)}`).join('\n\n')}`,
        });
        const now = new Date();
        added = (out.entries || []).map((e) => {
          const it = items[(e.item || 0) - 1];
          if (!it) return null;
          const exp = e.event_date && !Number.isNaN(Date.parse(e.event_date)) ? new Date(Date.parse(e.event_date) + 864e5) : new Date(now.getTime() + 30 * 864e5);
          return {
            id: 'kb_' + createHash('sha1').update(it.url).digest('hex').slice(0, 12),
            industry: ind.id, category: e.category || null, topic: e.topic || it.topic, city: e.city || null,
            title: e.title, summary: e.summary, url: it.url, published: e.published || it.published_date || null,
            fetched_at: now.toISOString(), expires_at: exp.toISOString(),
          };
        }).filter(Boolean);
      } catch (e) {
        // Claude unavailable: keep the raw Tavily items (title + snippet) so the KB still fills.
        onEvent({ type: 'error', message: `KB summarize ${ind.id}: ${e.message}. Storing raw search results instead.` });
        added = rawKbEntries(items, ind.id);
      }
    }
    const entries = [...added, ...current];
    await store.set(key, { entries, updated_at: new Date().toISOString() });
    report.push({ industry: ind.id, added: added.length, total: entries.length });
    onEvent({ type: 'step', text: `KB ${ind.name}: +${added.length} (${entries.length} total)` });
  }
  if (perBusiness) {
    const users = await store.list('user:');
    for (const k of users) {
      const username = k.slice(5);
      try {
        const r = await refreshBusiness(username, 'cron', { onEvent, deps });
        report.push({ user: username, new: r.new_count });
      } catch (e) { onEvent({ type: 'error', message: `Business pass ${username}: ${e.message}` }); }
    }
  }
  return report;
}

// Fallback KB entries straight from search results (no LLM): title + trimmed snippet.
export function rawKbEntries(items, industryId, now = new Date()) {
  return (items || []).filter((it) => it?.url).map((it) => ({
    id: 'kb_' + createHash('sha1').update(it.url).digest('hex').slice(0, 12),
    industry: industryId, category: null, topic: it.topic || 'local_buzz', city: null,
    title: String(it.title || it.url).slice(0, 160),
    summary: String(it.content || '').replace(/\s+/g, ' ').replace(/^#+\s*/, '').slice(0, 280),
    url: it.url, published: it.published_date || null, raw: true,
    fetched_at: now.toISOString(), expires_at: new Date(now.getTime() + 30 * 864e5).toISOString(),
  }));
}
