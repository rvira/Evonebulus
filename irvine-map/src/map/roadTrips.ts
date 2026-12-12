import type { Map as MapLibreMap } from 'maplibre-gl';
import type { LngLat, Trip, TripKind } from '../data/types';
import { createRandom, hashSeed } from '../lib/random';
import { VECTOR_SOURCE } from './style';

/** 主干道 class 与模拟车速（米/秒） */
const ROAD_SPEED: Record<string, number> = { motorway: 26, trunk: 20, primary: 16, secondary: 13, tertiary: 10, minor: 8 };
const MAJOR_CLASSES = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'];
/** 放大到这个级别以上，视野里主干道太少，再加上小街 */
const MINOR_ZOOM = 14;

const MAX_TRIPS = 560;
const MIN_ROADS = 12;
const TRIP_DEPARTURE_WINDOW = 240;
/** 两条路的端点相距不到这个距离（米）就当作同一个路口 */
const JOIN_METERS = 12;
const M_PER_DEG = 111320;

interface Segment {
  pts: LngLat[];
  a: number;
  b: number;
  cls: string;
  length: number;
}

const COS_LAT = Math.cos((33.67 * Math.PI) / 180);
const dist = (p: LngLat, q: LngLat) => Math.hypot((q[0] - p[0]) * COS_LAT, q[1] - p[1]) * M_PER_DEG;

/** 等地图空闲（瓦片都加载完）再取路网；超时也继续，由调用方判断数据够不够 */
export function whenMapIdle(map: MapLibreMap, timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      map.off('idle', done);
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    map.on('idle', done);
  });
}

/**
 * 从已加载的矢量瓦片里取当前视野内的道路，拼成路径并生成固定种子的轨迹（种子随视野中心而定，同一视野结果一致）。
 * 路网太少（瓦片没加载好或离线）时返回 null，调用方回退到别的轨迹。
 */
export function buildRoadTrips(map: MapLibreMap): Trip[] | null {
  const classes = map.getZoom() >= MINOR_ZOOM ? [...MAJOR_CLASSES, 'minor'] : MAJOR_CLASSES;
  // 视野外留 10% 余量，让车流能从屏幕边缘外驶入
  const b = map.getBounds();
  const padX = (b.getEast() - b.getWest()) * 0.1;
  const padY = (b.getNorth() - b.getSouth()) * 0.1;
  const inView = (c: number[]) => c[0] > b.getWest() - padX && c[0] < b.getEast() + padX && c[1] > b.getSouth() - padY && c[1] < b.getNorth() + padY;
  const features = map.querySourceFeatures(VECTOR_SOURCE, {
    sourceLayer: 'transportation',
    filter: ['match', ['get', 'class'], classes, true, false],
  });

  // 端点吸附成路口节点（格子哈希，只查相邻格子）
  const nodes: LngLat[] = [];
  const grid = new Map<string, number[]>();
  const cell = JOIN_METERS / M_PER_DEG;
  const cellKey = (i: number, j: number) => `${i},${j}`;
  const nodeAt = (p: LngLat): number => {
    const i = Math.floor(p[0] / cell);
    const j = Math.floor(p[1] / cell);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (const n of grid.get(cellKey(i + di, j + dj)) ?? []) if (dist(nodes[n], p) < JOIN_METERS) return n;
      }
    }
    nodes.push(p);
    const k = cellKey(i, j);
    grid.set(k, [...(grid.get(k) ?? []), nodes.length - 1]);
    return nodes.length - 1;
  };

  const segments: Segment[] = [];
  const seen = new Set<string>();
  for (const f of features) {
    const cls = String(f.properties?.class);
    const g = f.geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const line of lines) {
      if (line.length < 2 || !line.some(inView)) continue;
      const pts = line.map((c) => [c[0], c[1]] as LngLat);
      // 同一条路会出现在相邻瓦片或不同缩放级别的重复要素里，按首尾点和点数去重
      const key = `${pts[0][0].toFixed(5)},${pts[0][1].toFixed(5)}|${pts.at(-1)![0].toFixed(5)},${pts.at(-1)![1].toFixed(5)}|${pts.length}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let length = 0;
      for (let i = 1; i < pts.length; i++) length += dist(pts[i - 1], pts[i]);
      if (length < 20) continue;
      segments.push({ pts, a: nodeAt(pts[0]), b: nodeAt(pts[pts.length - 1]), cls, length });
    }
  }
  if (segments.length < MIN_ROADS) return null;

  const at: number[][] = nodes.map(() => []);
  segments.forEach((s, i) => {
    at[s.a].push(i);
    if (s.b !== s.a) at[s.b].push(i);
  });

  const rng = createRandom(hashSeed(`evonebulus/road-trips/${map.getCenter().lng.toFixed(3)},${map.getCenter().lat.toFixed(3)}/${map.getZoom().toFixed(1)}`));
  const weighted = segments.map((s) => (s.cls === 'motorway' ? 2.2 : s.cls === 'primary' ? 1.6 : s.cls === 'tertiary' ? 0.6 : 1) * Math.sqrt(s.length));
  const totalWeight = weighted.reduce((a, b) => a + b, 0);
  const pickStart = () => {
    let r = rng.next() * totalWeight;
    for (let i = 0; i < weighted.length; i++) if ((r -= weighted[i]) <= 0) return i;
    return weighted.length - 1;
  };

  /** 沿某条路从 from 节点出发的点序列 */
  const oriented = (s: Segment, from: number) => (s.a === from ? s.pts : [...s.pts].reverse());
  const heading = (pts: LngLat[], tail: boolean) => {
    const p = tail ? pts[pts.length - 2] : pts[0];
    const q = tail ? pts[pts.length - 1] : pts[1];
    const dx = (q[0] - p[0]) * COS_LAT;
    const dy = q[1] - p[1];
    const n = Math.hypot(dx, dy) || 1;
    return [dx / n, dy / n];
  };

  const trips: Trip[] = [];
  for (let attempt = 0; attempt < MAX_TRIPS * 4 && trips.length < MAX_TRIPS; attempt++) {
    const first = segments[pickStart()];
    const used = new Set<Segment>([first]);
    let node = rng.next() < 0.5 ? first.b : first.a;
    let path: LngLat[] = oriented(first, node === first.b ? first.a : first.b);
    const speeds: number[] = [];
    const target = rng.range(2500, 7500);
    let total = first.length;
    const legs: { cls: string; count: number }[] = [{ cls: first.cls, count: path.length }];
    while (total < target) {
      const options = at[node].map((i) => segments[i]).filter((s) => !used.has(s));
      if (options.length === 0) break;
      const h = heading(path, true);
      // 多数时候直行，偶尔拐弯
      const scored = options.map((s) => {
        const o = oriented(s, node);
        const d = heading(o, false);
        return { s, o, cos: h[0] * d[0] + h[1] * d[1] };
      });
      const straight = scored.filter((x) => x.cos > -0.2);
      if (straight.length === 0) break;
      const next = rng.next() < 0.7 ? straight.reduce((a, b) => (b.cos > a.cos ? b : a)) : rng.pick(straight);
      used.add(next.s);
      path = path.concat(next.o.slice(1));
      legs.push({ cls: next.s.cls, count: next.o.length - 1 });
      total += next.s.length;
      node = next.s.a === node ? next.s.b : next.s.a;
    }
    if (total < 500) continue;

    // 按路段 class 分配车速，沿路径累计时间
    const roll = rng.next();
    const kind: TripKind = roll < 0.6 ? 'vehicle' : roll < 0.78 ? 'transit' : 'courier';
    const factor = (kind === 'courier' ? 0.7 : kind === 'transit' ? 1.15 : 1) * rng.range(0.85, 1.15);
    for (const leg of legs) for (let i = 0; i < leg.count; i++) speeds.push(ROAD_SPEED[leg.cls] * factor);
    const depart = rng.next() * TRIP_DEPARTURE_WINDOW;
    const timestamps = [depart];
    for (let i = 1; i < path.length; i++) timestamps.push(timestamps[i - 1] + dist(path[i - 1], path[i]) / speeds[Math.min(i, speeds.length - 1)]);
    trips.push({ id: `road-${trips.length}`, kind, path, timestamps });
  }
  return trips.length >= 20 ? trips : null;
}
