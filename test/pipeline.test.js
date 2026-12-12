import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickTopics, dedupe, collect, planQueries, TOPICS } from '../lib/collector.js';
import { buildResult, changeId } from '../lib/analyst.js';
import { gate, summarize, refreshBusiness, pruneKb, DAILY_CAP } from '../lib/refresh.js';
import { authorized } from '../routes/cron/refresh.js';
import { validateBusiness } from '../routes/business.js';
import { markNew } from '../routes/changes.js';
import { tavilyExtract } from '../lib/tools.js';
import { createSources } from '../lib/agent.js';
import * as store from '../lib/store.js';

const profile = { name: 'Kéan Coffee', city: 'Tustin', type: 'restaurant', category: 'coffee', chains: ['Starbucks'] };

test('pickTopics: full uses all 6, auto rotates 2 so all covered in 3 runs', () => {
  assert.equal(pickTopics('full').length, 6);
  const seen = new Set([0, 1, 2].flatMap((r) => pickTopics('auto', r)));
  assert.equal(seen.size, TOPICS.length);
  assert.equal(pickTopics('auto', 7).length, 2);
});

test('planQueries builds a query per topic from the profile', () => {
  const q = planQueries(profile, { now: new Date('2026-12-12') });
  assert.ok(q.reviews.query.includes('"Kéan Coffee"'));
  assert.deepEqual(q.buzz.include_domains, ['reddit.com']);
  assert.ok(q.chains.query.includes('Starbucks'));
});

test('dedupe removes seen and repeated URLs and items without URL', () => {
  const out = dedupe([{ url: 'a' }, { url: 'b' }, { url: 'a' }, {}, null, { url: 'c' }], new Set(['c']));
  assert.deepEqual(out.map((x) => x.url), ['a', 'b']);
});

test('collect: light mode uses basic/day, survives one failing search', async () => {
  const calls = [];
  const search = async (p) => { calls.push(p); if (calls.length === 1) throw new Error('rate limited'); return [{ url: `https://u/${calls.length}`, title: 't' }]; };
  const errs = [];
  const r = await collect(profile, { mode: 'auto', rotation: 0, search, onEvent: (e) => e.type === 'error' && errs.push(e) });
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.search_depth === 'basic' && c.time_range === 'day'));
  assert.equal(r.items.length, 1);
  assert.equal(r.errors.length, 1);
  assert.equal(errs.length, 1);
});

test('collect: full first run uses advanced/month', async () => {
  const calls = [];
  await collect(profile, { mode: 'full', firstRun: true, search: async (p) => { calls.push(p); return []; } });
  assert.equal(calls.length, 6);
  assert.ok(calls.every((c) => c.search_depth === 'advanced' && c.time_range === 'month'));
});

const items = [{ url: 'https://a', title: 'Boba opening', published_date: '2026-12-09' }, { url: 'https://b', title: 'Market' }];

test('buildResult maps items to changes, resolves health refs, skips bad items', () => {
  const existing = [{ id: 'chg_old', url: 'https://old', headline: 'Old', direction: 'threat', magnitude: 'high' }];
  const out = {
    changes: [
      { item: 1, type: 'competitor_opening', headline: 'Boba', direction: 'threat', magnitude: 'high', confidence: 'med', rationale: 'r', what_happened: 'w [1]', actions: [{ text: 'a', effort: 'low', impact: 'high' }], outcome: 'o' },
      { item: 2, type: 'bogus', headline: 'Market', direction: 'opportunity', magnitude: 'medium', confidence: 'high', rationale: 'r', what_happened: 'w', actions: [], outcome: 'o' },
      { item: 9, headline: 'out of range' },
      { item: 1, headline: 'duplicate' },
    ],
    health: { status: 'nonsense', summary: 's [1][2]', top_action: { text: 'Do it', ref: 'item:1' }, source_refs: ['item:1', 'chg_old', 'bogus'] },
  };
  const r = buildResult({ out, items, existing, username: 'demo', now: new Date('2026-12-12T12:00:00Z') });
  assert.equal(r.newChanges.length, 2);
  assert.equal(r.newChanges[0].id, changeId('https://a'));
  assert.equal(r.newChanges[1].type, 'local_buzz');
  assert.equal(r.newChanges[0].published, '2026-12-09');
  assert.equal(r.health.status, 'stable');
  assert.equal(r.health.top_action.change_id, changeId('https://a'));
  assert.equal(r.health.sources.length, 2);
  assert.equal(r.health.counts.high_threats, 2);
});

test('buildResult ignores items already in the feed', () => {
  const existing = [{ id: changeId('https://a'), url: 'https://a', headline: 'x' }];
  const r = buildResult({ out: { changes: [{ item: 1, headline: 'h', direction: 'threat', magnitude: 'low' }], health: {} }, items, existing, username: 'demo' });
  assert.equal(r.newChanges.length, 0);
});

test('gate: cache for auto within 4.5 min, cooldown for manual, daily cap', () => {
  const now = Date.parse('2026-12-12T12:00:00Z');
  const recent = { last: { at: '2026-12-12T11:58:00Z', result: { new_count: 3 } }, searchesToday: 0, cooldownRemaining: 0 };
  assert.ok(gate({ mode: 'auto', state: recent, now }).cached);
  assert.ok(gate({ mode: 'full', state: recent, now }).ok);
  assert.equal(gate({ mode: 'full', state: { ...recent, cooldownRemaining: 30 }, now }).status, 429);
  assert.ok(gate({ mode: 'auto', state: { last: null, searchesToday: 0, cooldownRemaining: 30 }, now }).ok, 'auto ignores manual cooldown');
  const capped = gate({ mode: 'auto', state: { last: null, searchesToday: DAILY_CAP, cooldownRemaining: 0 }, now });
  assert.equal(capped.status, 429);
});

test('summarize describes new changes', () => {
  assert.equal(summarize([]), 'No new changes');
  assert.equal(summarize([{ direction: 'threat', magnitude: 'high' }, { direction: 'opportunity', magnitude: 'medium' }, { direction: 'opportunity', magnitude: 'medium' }]), '3 new changes: 1 High threat, 2 Medium opportunities');
});

test('refreshBusiness: light mode skips Claude when nothing new, and classifies when new', async () => {
  store.resetMemory(new Map([['user:demo', store.loadSeed().get('user:demo')]]));
  let claudeCalls = 0;
  const call = async () => { claudeCalls++; return { content: [{ type: 'tool_use', name: 'submit_assessment', input: { changes: [{ item: 1, type: 'local_event', headline: 'Market', direction: 'opportunity', magnitude: 'high', confidence: 'high', rationale: 'r', what_happened: 'w', actions: [], outcome: 'o' }], health: { status: 'strong', summary: 's', top_action: { text: 't', ref: 'item:1' } } } }] }; };
  const r0 = await refreshBusiness('demo', 'auto', { deps: { search: async () => [], call } });
  assert.equal(r0.new_count, 0);
  assert.equal(claudeCalls, 0);
  const r1 = await refreshBusiness('demo', 'full', { deps: { search: async (p) => [{ url: 'https://m', title: p.query }], call } });
  assert.equal(claudeCalls, 1);
  assert.equal(r1.new_count, 1);
  assert.equal((await store.get('changes:demo')).length, 1);
  assert.equal((await store.get('health:demo')).status, 'strong');
  assert.equal(await store.get('searches:demo:' + new Date().toISOString().slice(0, 10)), 8);
});

test('refreshBusiness rejects users without a business', async () => {
  store.resetMemory(new Map());
  await assert.rejects(refreshBusiness('ghost', 'full', { deps: { search: async () => [] } }), /No business/);
});

test('pruneKb drops expired entries', () => {
  const now = Date.parse('2026-12-12T00:00:00Z');
  assert.deepEqual(pruneKb([{ id: 1, expires_at: '2026-12-01T00:00:00Z' }, { id: 2, expires_at: '2027-01-01T00:00:00Z' }, { id: 3 }], now).map((e) => e.id), [2, 3]);
});

test('cron authorization requires the exact bearer secret', () => {
  assert.equal(authorized({ headers: { authorization: 'Bearer s3cret' } }, 's3cret'), true);
  assert.equal(authorized({ headers: { authorization: 'Bearer wrong' } }, 's3cret'), false);
  assert.equal(authorized({ headers: {} }, 's3cret'), false);
  assert.equal(authorized({ headers: { authorization: 'Bearer ' } }, ''), false, 'no secret configured means reject');
});

test('validateBusiness enforces name, city and in-scope type', () => {
  assert.equal(validateBusiness({ name: 'A', city: 'Irvine', type: 'retail' }), null);
  assert.match(validateBusiness({ name: 'A', city: 'Irvine', type: 'other' }), /only supports/);
  assert.match(validateBusiness({ city: 'Irvine', type: 'retail' }), /name/);
  assert.match(validateBusiness(null), /Missing/);
});

test('markNew flags changes created after the previous visit', () => {
  const r = markNew([{ id: 'a', created_at: '2026-12-12T10:00:00Z' }, { id: 'b', created_at: '2026-12-10T10:00:00Z' }], '2026-12-11T00:00:00Z');
  assert.deepEqual(r.map((c) => c.is_new), [true, false]);
});

test('tavily_extract only accepts URLs from earlier results', async () => {
  const ctx = { sources: createSources() };
  assert.match((await tavilyExtract.handler({ urls: ['https://evil'] }, ctx)).error, /earlier/);
  assert.match((await tavilyExtract.handler({}, ctx)).error, /required/);
});

test('refreshKB falls back to raw search entries when Claude fails', async () => {
  const { refreshKB, rawKbEntries } = await import('../lib/refresh.js');
  store.resetMemory(new Map());
  const search = async (q) => [{ url: `https://x/${encodeURIComponent(q.query)}`, title: 'T', content: '# Heading  text' }];
  const errs = [];
  await refreshKB({ perBusiness: false, deps: { search, call: async () => { throw new Error('401'); } }, onEvent: (e) => e.type === 'error' && errs.push(e) });
  const kb = await store.get('kb:retail');
  assert.ok(kb.entries.length > 0 && kb.entries.every((e) => e.raw && e.industry === 'retail'));
  assert.equal(kb.entries[0].summary, 'Heading text');
  assert.ok(errs.some((e) => /raw search results/.test(e.message)));
  assert.deepEqual(rawKbEntries([{ title: 'no url' }, null], 'retail'), []);
});
