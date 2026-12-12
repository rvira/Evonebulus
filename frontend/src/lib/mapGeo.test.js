import test from 'node:test';
import assert from 'node:assert/strict';
import { assignScores, spreadPoints } from './mapGeo.js';

const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, magnitude: ['high', 'medium', 'low'][i % 3] }));

test('scores are stable, span 0.25-0.98 and neighbouring ranks differ', () => {
  const a = assignScores(mk(11)), b = assignScores(mk(11));
  assert.deepEqual([...a], [...b]);
  const v = [...a.values()].sort((x, y) => x - y);
  assert.equal(v[0], 0.25);
  assert.equal(v[v.length - 1], 0.98);
  for (let i = 1; i < v.length; i++) assert.ok(v[i] - v[i - 1] >= 0.05);
});

test('higher magnitude averages higher', () => {
  const list = Array.from({ length: 300 }, (_, i) => ({ id: `e${i}`, magnitude: ['high', 'medium', 'low'][i % 3] }));
  const sc = assignScores(list);
  const avg = (m) => { const xs = list.filter((c) => c.magnitude === m).map((c) => sc.get(c.id)); return xs.reduce((p, q) => p + q) / xs.length; };
  assert.ok(avg('high') > avg('medium') && avg('medium') > avg('low'));
});

test('spreadPoints separates overlapping points and clears the shop', () => {
  const out = spreadPoints([[0, 0], [10, 0], [20, 5], [30, 0]], 300, 400);
  for (let i = 0; i < out.length; i++) {
    assert.ok(Math.hypot(out[i][0], out[i][1]) >= 399);
    for (let j = i + 1; j < out.length; j++) assert.ok(Math.hypot(out[i][0] - out[j][0], out[i][1] - out[j][1]) >= 299);
  }
});

test('spreadPoints keeps pinned points and moves the others away from them', () => {
  const out = spreadPoints([[150, 0], [160, 10], [0, 700]], 450, 280, [true, false, false]);
  assert.deepEqual(out[0], [150, 0]);
  assert.ok(Math.hypot(out[1][0] - 150, out[1][1]) >= 449);
  assert.ok(Math.hypot(out[1][0], out[1][1]) >= 279);
});
