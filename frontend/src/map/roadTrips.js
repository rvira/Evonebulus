// Faint light trails that run along the real roads in view. Roads are read from the vector tiles
// MapLibre has already loaded, so this works offline of any extra API. Ported from irvine-map.
import { VECTOR_SOURCE } from './style.ts';

const ROAD_SPEED = { motorway: 26, trunk: 20, primary: 16, secondary: 13, tertiary: 10, minor: 8 }; // m/s
const MAJOR_CLASSES = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'];
const MINOR_ZOOM = 14; // add small streets from this zoom up
const MAX_TRIPS = 320;
const MIN_ROADS = 12;
const DEPARTURE_WINDOW = 240;
const JOIN_METERS = 12; // road ends closer than this count as one junction
const M_PER_DEG = 111320;
const COS_LAT = Math.cos((33.67 * Math.PI) / 180);
const dist = (p, q) => Math.hypot((q[0] - p[0]) * COS_LAT, q[1] - p[1]) * M_PER_DEG;

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function createRandom(seed) { // mulberry32
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, range: (min, max) => min + (max - min) * next(), pick: (xs) => xs[Math.floor(next() * xs.length)] };
}

/** Resolve when the map has loaded its tiles (or after timeoutMs). */
export function whenMapIdle(map, timeoutMs) {
  return new Promise((resolve) => {
    const done = () => { window.clearTimeout(timer); map.off('idle', done); resolve(); };
    const timer = window.setTimeout(done, timeoutMs);
    map.on('idle', done);
  });
}

/** Build trips from the roads in the current view; null when too few roads are loaded. */
export function buildRoadTrips(map) {
  const classes = map.getZoom() >= MINOR_ZOOM ? [...MAJOR_CLASSES, 'minor'] : MAJOR_CLASSES;
  const b = map.getBounds();
  const padX = (b.getEast() - b.getWest()) * 0.1, padY = (b.getNorth() - b.getSouth()) * 0.1;
  const inView = (c) => c[0] > b.getWest() - padX && c[0] < b.getEast() + padX && c[1] > b.getSouth() - padY && c[1] < b.getNorth() + padY;
  const features = map.querySourceFeatures(VECTOR_SOURCE, {
    sourceLayer: 'transportation',
    filter: ['match', ['get', 'class'], classes, true, false],
  });

  const nodes = [];
  const grid = new Map();
  const cell = JOIN_METERS / M_PER_DEG;
  const nodeAt = (p) => {
    const i = Math.floor(p[0] / cell), j = Math.floor(p[1] / cell);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      for (const n of grid.get(`${i + di},${j + dj}`) ?? []) if (dist(nodes[n], p) < JOIN_METERS) return n;
    }
    nodes.push(p);
    const k = `${i},${j}`;
    grid.set(k, [...(grid.get(k) ?? []), nodes.length - 1]);
    return nodes.length - 1;
  };

  const segments = [];
  const seen = new Set();
  for (const f of features) {
    const cls = String(f.properties?.class);
    const g = f.geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const line of lines) {
      if (line.length < 2 || !line.some(inView)) continue;
      const pts = line.map((c) => [c[0], c[1]]);
      const last = pts[pts.length - 1];
      const key = `${pts[0][0].toFixed(5)},${pts[0][1].toFixed(5)}|${last[0].toFixed(5)},${last[1].toFixed(5)}|${pts.length}`;
      if (seen.has(key)) continue; // same road repeated across tiles
      seen.add(key);
      let length = 0;
      for (let i = 1; i < pts.length; i++) length += dist(pts[i - 1], pts[i]);
      if (length < 20) continue;
      segments.push({ pts, a: nodeAt(pts[0]), b: nodeAt(last), cls, length });
    }
  }
  if (segments.length < MIN_ROADS) return null;

  const at = nodes.map(() => []);
  segments.forEach((s, i) => { at[s.a].push(i); if (s.b !== s.a) at[s.b].push(i); });

  const c = map.getCenter();
  const rng = createRandom(hashSeed(`road-trips/${c.lng.toFixed(3)},${c.lat.toFixed(3)}/${map.getZoom().toFixed(1)}`));
  const weighted = segments.map((s) => (s.cls === 'motorway' ? 2.2 : s.cls === 'primary' ? 1.6 : s.cls === 'tertiary' ? 0.6 : 1) * Math.sqrt(s.length));
  const totalWeight = weighted.reduce((x, y) => x + y, 0);
  const pickStart = () => {
    let r = rng.next() * totalWeight;
    for (let i = 0; i < weighted.length; i++) if ((r -= weighted[i]) <= 0) return i;
    return weighted.length - 1;
  };
  const oriented = (s, from) => (s.a === from ? s.pts : [...s.pts].reverse());
  const heading = (pts, tail) => {
    const p = tail ? pts[pts.length - 2] : pts[0];
    const q = tail ? pts[pts.length - 1] : pts[1];
    const dx = (q[0] - p[0]) * COS_LAT, dy = q[1] - p[1];
    const n = Math.hypot(dx, dy) || 1;
    return [dx / n, dy / n];
  };

  const trips = [];
  for (let attempt = 0; attempt < MAX_TRIPS * 4 && trips.length < MAX_TRIPS; attempt++) {
    const first = segments[pickStart()];
    const used = new Set([first]);
    let node = rng.next() < 0.5 ? first.b : first.a;
    let path = oriented(first, node === first.b ? first.a : first.b);
    const target = rng.range(2500, 7500);
    let total = first.length;
    const legs = [{ cls: first.cls, count: path.length }];
    while (total < target) {
      const options = at[node].map((i) => segments[i]).filter((s) => !used.has(s));
      if (options.length === 0) break;
      const h = heading(path, true);
      const scored = options.map((s) => {
        const o = oriented(s, node);
        const d = heading(o, false);
        return { s, o, cos: h[0] * d[0] + h[1] * d[1] };
      });
      const straight = scored.filter((x) => x.cos > -0.2);
      if (straight.length === 0) break;
      const next = rng.next() < 0.7 ? straight.reduce((x, y) => (y.cos > x.cos ? y : x)) : rng.pick(straight);
      used.add(next.s);
      path = path.concat(next.o.slice(1));
      legs.push({ cls: next.s.cls, count: next.o.length - 1 });
      total += next.s.length;
      node = next.s.a === node ? next.s.b : next.s.a;
    }
    if (total < 500) continue;
    const factor = rng.range(0.85, 1.15);
    const speeds = [];
    for (const leg of legs) for (let i = 0; i < leg.count; i++) speeds.push(ROAD_SPEED[leg.cls] * factor);
    const timestamps = [rng.next() * DEPARTURE_WINDOW];
    for (let i = 1; i < path.length; i++) timestamps.push(timestamps[i - 1] + dist(path[i - 1], path[i]) / speeds[Math.min(i, speeds.length - 1)]);
    trips.push({ path, timestamps });
  }
  return trips.length >= 20 ? trips : null;
}

/** Each trip twice, the copy shifted one loop later, so the playhead can wrap without a seam. */
export function loopTrips(trips) {
  let loop = 1;
  for (const t of trips) loop = Math.max(loop, (t.timestamps[0] ?? 0) + 1);
  const data = [];
  for (const t of trips) {
    data.push({ path: t.path, timestamps: t.timestamps });
    data.push({ path: t.path, timestamps: t.timestamps.map((s) => s + loop) });
  }
  return { data, loop };
}
