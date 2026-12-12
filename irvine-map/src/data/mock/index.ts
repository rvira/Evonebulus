import type { CityOverview, DataSource, Landmark, LngLat, Trip, TripKind } from '../types';
import { LANDMARK_SEEDS } from './landmarks';
import { createRandom, hashSeed } from '../../lib/random';

const IRVINE_CENTER: LngLat = [-117.8, 33.67];
const FALLBACK_TRIPS = 300;
/** 模拟轨迹的出发时间分布在 [0, TRIP_DEPARTURE_WINDOW) 秒内 */
const TRIP_DEPARTURE_WINDOW = 600;

function buildLandmarks(): Landmark[] {
  return LANDMARK_SEEDS.map((seed) => {
    const rng = createRandom(hashSeed(`evonebulus/landmark/${seed.id}`));
    // 相关度分数：固定种子，范围 0.30–0.98，保证每次刷新相同
    const score = Math.round(createRandom(hashSeed(`evonebulus/score/a/${seed.id}`)).range(0.3, 0.98) * 100) / 100;
    const activityIndex = Math.round(Math.min(99, Math.max(30, seed.base + rng.range(-5, 5))));
    let level = activityIndex + rng.range(-12, 6);
    const trend = Array.from({ length: 24 }, () => {
      level = Math.min(100, Math.max(5, level + rng.gauss() * 5));
      return Math.round(level);
    });
    return {
      id: seed.id,
      name: seed.name,
      category: seed.category,
      coordinates: seed.coordinates,
      timezone: 'America/Los_Angeles',
      score,
      metrics: {
        activityIndex,
        activeTrips: Math.round(activityIndex * rng.range(3, 6.5)),
        avgSpeedMph: Math.round(rng.range(18, 38)),
        visitorsPerHour: Math.round(activityIndex * rng.range(18, 42)),
        congestion: Math.round(rng.range(12, 68)),
        trend,
      },
    };
  });
}

/** 以中心为原点，把米制偏移换成经纬度 */
function offsetMeters([lng, lat]: LngLat, dx: number, dy: number): LngLat {
  return [lng + dx / (111320 * Math.cos((lat * Math.PI) / 180)), lat + dy / 111320];
}

/**
 * 兜底轨迹：Irvine 的路网大致是旋转约 40° 的方格，这里在方格上随机游走。
 * 只在地图瓦片里取不到真实道路时使用。
 */
function buildFallbackTrips(): Trip[] {
  const rng = createRandom(hashSeed('evonebulus/trips/irvine'));
  const rot = (40 * Math.PI) / 180;
  const cell = 800;
  const xy = (i: number, j: number): [number, number] => {
    const x = i * cell;
    const y = j * cell;
    return [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
  };
  const kinds: { kind: TripKind; speed: number }[] = [
    { kind: 'vehicle', speed: 13 },
    { kind: 'transit', speed: 19 },
    { kind: 'courier', speed: 9 },
  ];
  const trips: Trip[] = [];
  for (let n = 0; n < FALLBACK_TRIPS; n++) {
    const roll = rng.next();
    const { kind, speed } = roll < 0.6 ? kinds[0] : roll < 0.75 ? kinds[1] : kinds[2];
    let i = rng.int(-8, 8);
    let j = rng.int(-6, 6);
    let horizontal = rng.next() < 0.5;
    const sign = rng.next() < 0.5 ? -1 : 1;
    const pts: [number, number][] = [xy(i, j)];
    const steps = rng.int(4, 10);
    for (let s = 0; s < steps; s++) {
      if (rng.next() < 0.3) horizontal = !horizontal;
      if (horizontal) i += sign;
      else j += sign;
      pts.push(xy(i, j));
    }
    const depart = rng.next() * TRIP_DEPARTURE_WINDOW;
    const timestamps = [depart];
    for (let k = 1; k < pts.length; k++) {
      timestamps.push(timestamps[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) / speed);
    }
    trips.push({ id: `irvine-${n}`, kind, path: pts.map(([x, y]) => offsetMeters(IRVINE_CENTER, x, y)), timestamps });
  }
  return trips;
}

const landmarks = buildLandmarks();
const overview: CityOverview = { name: 'Irvine, CA', center: IRVINE_CENTER, activeTrips: 18420, avgSpeedMph: 31 };
let tripCache: Trip[] | null = null;

export const mockDataSource: DataSource = {
  async getOverview() {
    return overview;
  },
  async getLandmarks() {
    return landmarks;
  },
  async getTrips() {
    return (tripCache ??= buildFallbackTrips());
  },
  async searchLandmarks(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const score = (l: Landmark) => {
      const name = l.name.toLowerCase();
      if (name.startsWith(q)) return 0;
      if (name.includes(q)) return 1;
      if (l.category.includes(q)) return 2;
      return -1;
    };
    return landmarks
      .map((l) => ({ l, s: score(l) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => a.s - b.s || b.l.score - a.l.score)
      .map((x) => x.l);
  },
};
