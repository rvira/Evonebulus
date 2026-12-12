// Placement and scoring helpers for the map layer. Pure JS so they can be unit tested.
// Scores stand in for Tavily's per-result score until the backend provides it.

// murmur3 finalizer: neighbouring ids ("s1", "s2") still land far apart in 0..1
export function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

// Higher magnitude averages higher, ranges overlap, the id hash decides the rest.
const SCORE_RANGE = { high: [0.62, 0.98], medium: [0.4, 0.8], low: [0.25, 0.6] };
const SCORE_MIN = 0.25, SCORE_MAX = 0.98;

// Raw per-event draw, then rank-spread over 0.25..0.98 so neighbouring ranks stay distinct.
// Same events in, same scores out (refresh does not reshuffle them).
export function assignScores(changes) {
  const raw = changes.map((c) => {
    const [lo, hi] = SCORE_RANGE[c.magnitude] || SCORE_RANGE.low;
    return { id: c.id, v: lo + (hi - lo) * hash01(`score:${c.id}`) };
  });
  const order = [...raw].sort((a, b) => a.v - b.v || (a.id < b.id ? -1 : 1));
  const out = new Map();
  order.forEach((e, i) => {
    const t = order.length > 1 ? i / (order.length - 1) : 0.7;
    out.set(e.id, Math.round((SCORE_MIN + (SCORE_MAX - SCORE_MIN) * t) * 100) / 100);
  });
  return out;
}

// Push overlapping points apart (and away from the origin, where the shop is).
// Positions are [x, y] in meters; deterministic, input order decides ties.
// `pinned[i]` true keeps point i where it is (a real location); others move around it.
export function spreadPoints(points, minGap, shopGap, pinned = []) {
  const p = points.map((q) => [q[0], q[1]]);
  for (let iter = 0; iter < 80; iter++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) {
      const d0 = Math.hypot(p[i][0], p[i][1]) || 1e-6;
      if (!pinned[i] && d0 < shopGap) { const k = shopGap / d0; p[i][0] *= k; p[i][1] *= k; moved = true; }
      for (let j = i + 1; j < p.length; j++) {
        let dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1];
        let d = Math.hypot(dx, dy);
        if (d >= minGap) continue;
        if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
        if (pinned[i] && pinned[j]) continue;
        const push = (pinned[i] || pinned[j] ? minGap - d : (minGap - d) / 2) + 0.5;
        if (!pinned[i]) { p[i][0] -= (dx / d) * push; p[i][1] -= (dy / d) * push; }
        if (!pinned[j]) { p[j][0] += (dx / d) * push; p[j][1] += (dy / d) * push; }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p;
}
