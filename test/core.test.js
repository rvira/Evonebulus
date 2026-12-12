import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortChanges, pruneOld, countHealth } from '../lib/sort.js';
import { sanitizeUsername, parseCookies, getUser, loginCookie } from '../lib/auth.js';
import * as store from '../lib/store.js';

test('sortChanges: magnitude, then threat first, then newest', () => {
  const s = sortChanges([
    { id: 'a', magnitude: 'low', direction: 'threat', published: '2026-12-10' },
    { id: 'b', magnitude: 'high', direction: 'opportunity', published: '2026-12-10' },
    { id: 'c', magnitude: 'high', direction: 'threat', published: '2026-12-01' },
    { id: 'd', magnitude: 'high', direction: 'threat', published: '2026-12-09' },
    { id: 'e', magnitude: 'medium', direction: 'opportunity' },
  ]);
  assert.deepEqual(s.map((x) => x.id), ['d', 'c', 'b', 'e', 'a']);
});

test('sortChanges: tolerates empty, null and unknown labels', () => {
  assert.deepEqual(sortChanges(null), []);
  const s = sortChanges([{ id: 'x', magnitude: 'weird' }, { id: 'y', magnitude: 'low', direction: 'threat' }]);
  assert.equal(s[0].id, 'y');
});

test('pruneOld drops changes older than 90 days but keeps undated ones', () => {
  const now = Date.parse('2026-12-12T00:00:00Z');
  const out = pruneOld([{ id: 'old', created_at: '2026-08-01T00:00:00Z' }, { id: 'new', created_at: '2026-12-01T00:00:00Z' }, { id: 'nodate' }], now);
  assert.deepEqual(out.map((c) => c.id), ['new', 'nodate']);
});

test('countHealth counts high threats and opportunities', () => {
  assert.deepEqual(countHealth([{ direction: 'threat', magnitude: 'high' }, { direction: 'opportunity', magnitude: 'high' }, { direction: 'threat', magnitude: 'low' }]), { high_threats: 1, high_opps: 1, total: 3 });
  assert.deepEqual(countHealth(undefined), { high_threats: 0, high_opps: 0, total: 0 });
});

test('sanitizeUsername normalizes and rejects bad input', () => {
  assert.equal(sanitizeUsername('  Alice.B '), 'alice.b');
  assert.equal(sanitizeUsername('<script>'), 'script');
  assert.equal(sanitizeUsername(''), null);
  assert.equal(sanitizeUsername('!!!'), null);
  assert.equal(sanitizeUsername(42), null);
  assert.equal(sanitizeUsername('a'.repeat(100)).length, 40);
});

test('parseCookies / getUser read the ht_user cookie', () => {
  assert.deepEqual(parseCookies('a=1; ht_user=demo'), { a: '1', ht_user: 'demo' });
  assert.deepEqual(parseCookies(undefined), {});
  assert.equal(getUser({ headers: { cookie: 'ht_user=Demo' } }), 'demo');
  assert.equal(getUser({ headers: {} }), null);
  assert.match(loginCookie('demo'), /HttpOnly/);
});

test('store memory fallback: seed demo user, set/get/list are isolated copies', async () => {
  delete process.env.KV_REST_API_URL;
  store.resetMemory(store.loadSeed());
  const u = await store.get('user:demo');
  assert.equal(u.business.city, 'Tustin');
  u.business.city = 'mutated';
  assert.equal((await store.get('user:demo')).business.city, 'Tustin');
  await store.set('user:bob', { username: 'bob' });
  assert.ok((await store.list('user:')).includes('user:bob'));
  assert.equal(await store.get('missing'), null);
  assert.equal(await store.incrBy('cnt', 2), 2);
  assert.equal(await store.incrBy('cnt', 3), 5);
});

test('router maps rewritten and direct URLs to route names', async () => {
  const { routeName, ROUTES } = await import('../api/router.js');
  assert.equal(routeName('/api/router?path=kb/refresh'), 'kb/refresh');
  assert.equal(routeName('/api/me?visit=1'), 'me');
  assert.equal(routeName('/api/cron/refresh'), 'cron/refresh');
  assert.equal(routeName('/api/router?path=refresh-business&mode=auto'), 'refresh-business');
  assert.ok(ROUTES['refresh-business'] && ROUTES['cron/refresh']);
  assert.equal(ROUTES['nope'], undefined);
});

test('demoUser maps demo flags to the two preset accounts', async () => {
  const { demoUser } = await import('../lib/auth.js');
  assert.equal(demoUser(true), 'demo');
  assert.equal(demoUser('retail'), 'demo-retail');
  assert.equal(demoUser(undefined), null);
  assert.equal(demoUser(false), null);
});
