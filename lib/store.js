// Key-value store (SPEC 5): Upstash Redis REST when KV_REST_API_URL/TOKEN are set,
// otherwise committed seed files (data/seed-*.json) + in-memory writes.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
let memory = null;

function readJson(file, fallback) {
  try {
    const p = join(ROOT, 'data', file);
    if (!existsSync(p)) return fallback;
    const txt = readFileSync(p, 'utf8').trim();
    return txt ? JSON.parse(txt) : fallback;
  } catch { return fallback; }
}

// Seed layout:
//  seed-store.json   { "<key>": value }  (demo user, health, plan…)
//  seed-changes.json [ change ]           -> changes:<change.username || demo>
//  seed-kb.json      [ kb entry ]         -> kb:<entry.industry>
export function loadSeed() {
  const m = new Map();
  const store = readJson('seed-store.json', {});
  for (const [k, v] of Object.entries(store || {})) m.set(k, v);
  const changes = readJson('seed-changes.json', []);
  if (Array.isArray(changes)) {
    for (const c of changes) {
      const key = `changes:${c.username || 'demo'}`;
      m.set(key, [...(m.get(key) || []), c]);
    }
  }
  const kb = readJson('seed-kb.json', []);
  if (Array.isArray(kb)) {
    for (const e of kb) {
      const key = `kb:${e.industry || 'restaurant'}`;
      const cur = m.get(key) || { entries: [], updated_at: null };
      cur.entries.push(e);
      if (!cur.updated_at || (e.fetched_at && e.fetched_at > cur.updated_at)) cur.updated_at = e.fetched_at || cur.updated_at;
      m.set(key, cur);
    }
  }
  return m;
}

function mem() {
  if (!memory) memory = loadSeed();
  return memory;
}

export function resetMemory(seed) { memory = seed || new Map(); }

function redisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export function backend() { return redisConfig() ? 'redis' : 'memory'; }

async function redis(cmd) {
  const { url, token } = redisConfig();
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`Redis ${cmd[0]} failed: HTTP ${r.status}`);
  const j = await r.json();
  if (j.error) throw new Error(`Redis error: ${j.error}`);
  return j.result;
}

export async function get(key) {
  if (redisConfig()) {
    const v = await redis(['GET', key]);
    if (v !== null && v !== undefined) return JSON.parse(v);
    // Fall back to seed so a fresh Redis still serves the demo account.
    const s = mem().get(key);
    return s === undefined ? null : structuredClone(s);
  }
  const v = mem().get(key);
  return v === undefined ? null : structuredClone(v);
}

export async function set(key, value) {
  if (redisConfig()) { await redis(['SET', key, JSON.stringify(value)]); return; }
  mem().set(key, structuredClone(value));
}

export async function list(prefix) {
  const seedKeys = [...mem().keys()].filter((k) => k.startsWith(prefix));
  if (redisConfig()) {
    const keys = (await redis(['KEYS', `${prefix}*`])) || [];
    return [...new Set([...keys, ...seedKeys])];
  }
  return seedKeys;
}

// Atomic-ish counter with TTL (used for the daily Tavily cap).
export async function incrBy(key, n, ttlSeconds) {
  if (redisConfig()) {
    const v = await redis(['INCRBY', key, String(n)]);
    if (ttlSeconds) await redis(['EXPIRE', key, String(ttlSeconds)]);
    return Number(v);
  }
  const v = (Number(mem().get(key)) || 0) + n;
  mem().set(key, v);
  return v;
}
