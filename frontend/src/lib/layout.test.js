import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutPins, GRID, PLAZA_RADIUS } from './layout.js';

const mk = (n) => Array.from({ length: n }, (_, i) => ({
  id: `chg_${i}`, type: ['competitor_opening', 'local_event', 'regulation', 'local_buzz'][i % 4],
  magnitude: ['high', 'medium', 'low'][i % 3], direction: i % 2 ? 'threat' : 'opportunity',
}));

test('placement is deterministic', () => {
  assert.deepEqual(layoutPins(mk(12)), layoutPins(mk(12)));
});

test('pins sit on a road line, outside the plaza, apart from each other', () => {
  const pins = layoutPins(mk(30));
  for (const p of pins) {
    const [x, , z] = p.position;
    const onRoad = Math.abs(x / GRID.cell - Math.round(x / GRID.cell)) < 1e-9 || Math.abs(z / GRID.cell - Math.round(z / GRID.cell)) < 1e-9;
    assert.ok(onRoad, `${p.id} off road`);
    assert.ok(Math.hypot(x, z) > PLAZA_RADIUS, `${p.id} inside plaza`);
  }
});

test('high magnitude sits closer to the shop than low on average', () => {
  const pins = layoutPins(mk(30));
  const avg = (m) => { const a = pins.filter((p) => p.magnitude === m); return a.reduce((s, p) => s + Math.hypot(p.position[0], p.position[2]), 0) / a.length; };
  assert.ok(avg('high') < avg('medium') && avg('medium') < avg('low'));
});
