// Pure placement of events on the diorama. No three.js here, so it is unit-testable.
//
// The data has no coordinates, so the map is schematic, and the UI says so:
//   - distance from your shop = priority (high magnitude sits closest, "close to home")
//   - sector around the shop  = event type (rivals north-east, community south, rules west)
// Positions snap to a road centerline so pins never land inside a building.

export const GRID = { cell: 3, half: 6, road: 0.9 }; // 13x13 cells, roads every 3 units
export const PLAZA_RADIUS = 3.2;                   // cleared center around your shop

const SECTOR_DEG = {
  competitor_opening: 35, chain_move: 60, competitor_closing: 85,   // rivals
  review_shift: 130,                                                 // you
  local_event: 200, local_buzz: 235, program: 270,                   // community
  regulation: 320,                                                   // rules
};
const RING = { high: 4.5, medium: 8.5, low: 13 };
export const PIN_HEIGHT = { high: 3.4, medium: 2.3, low: 1.4 }; // taller than the blocks around them
const MIN_GAP = 1.1;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}

function snapToRoad(x, z) {
  const c = GRID.cell;
  const sx = Math.round(x / c) * c;
  const sz = Math.round(z / c) * c;
  // Snap the coordinate that is already nearer its road line; keeps the angle readable.
  return Math.abs(x - sx) < Math.abs(z - sz) ? [sx, z] : [x, sz];
}

export function layoutPins(changes) {
  const placed = [];
  for (const c of changes) {
    const mag = RING[c.magnitude] ? c.magnitude : 'low';
    const base = SECTOR_DEG[c.type] ?? 180;
    const jitter = (hash(c.id || c.headline || '') - 0.5) * 34;
    let r = RING[mag] + (hash(`${c.id}r`) - 0.5) * 1.6;
    let pos;
    for (let attempt = 0; attempt < 12; attempt++) {
      const a = ((base + jitter + attempt * 11) * Math.PI) / 180;
      pos = snapToRoad(Math.cos(a) * r, -Math.sin(a) * r);
      const clear = placed.every((p) => Math.hypot(p.position[0] - pos[0], p.position[2] - pos[1]) >= MIN_GAP);
      if (clear && Math.hypot(pos[0], pos[1]) > PLAZA_RADIUS) break;
      r += 0.35;
    }
    const h = PIN_HEIGHT[mag];
    placed.push({ id: c.id, magnitude: mag, direction: c.direction, height: h, position: [pos[0], h / 2, pos[1]] });
  }
  return placed;
}

// Seeded city blocks around the plaza. Returned as plain numbers for an InstancedMesh.
export function layoutCity(seed = 'home-turf') {
  const out = [];
  const { cell, half, road } = GRID;
  for (let i = -half; i < half; i++) {
    for (let j = -half; j < half; j++) {
      const cx = (i + 0.5) * cell, cz = (j + 0.5) * cell;
      if (Math.hypot(cx, cz) < PLAZA_RADIUS + 1.6) continue; // keep the turf ring in view
      const r = hash(`${seed}${i},${j}`);
      if (r < 0.12) continue; // an empty lot now and then
      const size = cell - road;
      const dist = Math.hypot(cx, cz);
      // Low-rise around your shop so the plaza stays visible; taller toward the edges.
      const h = 0.3 + r * 0.8 + Math.min(1, dist / 20) * 1.3;
      out.push({ position: [cx, h / 2, cz], scale: [size * (0.78 + r * 0.2), h, size * (0.72 + hash(`${i}${j}`) * 0.26)] });
    }
  }
  return out;
}

// Streetlights at road intersections.
export function layoutStreetlights() {
  const out = [];
  const { cell, half } = GRID;
  for (let i = -half; i <= half; i++) {
    for (let j = -half; j <= half; j++) {
      if ((i + j) % 2) continue;
      const x = i * cell + 0.32, z = j * cell + 0.32;
      if (Math.hypot(x, z) < 1.5) continue;
      out.push([x, 0.55, z]);
    }
  }
  return out;
}
