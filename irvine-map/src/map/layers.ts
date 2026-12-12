import type { Color, LayersList, Position } from '@deck.gl/core';
import { TripsLayer } from '@deck.gl/geo-layers';
import type { LngLat, Trip, TripKind } from '../data/types';

type RGB = [number, number, number];
/** 柔和的车流配色：青蓝为主，轨交偏紫，配送偏琥珀 */
const VEHICLE: RGB = [104, 190, 220];
const TRANSIT: RGB = [158, 150, 220];
const COURIER: RGB = [222, 178, 118];

const TRIP_COLOR: Record<TripKind, RGB> = { vehicle: VEHICLE, transit: TRANSIT, courier: COURIER };
const rgba = (c: RGB, a: number): Color => [c[0], c[1], c[2], a];

/** 叠加混合：重叠处越叠越亮，产生霓虹发光感 */
const ADDITIVE = {
  blend: true,
  blendColorOperation: 'add',
  blendColorSrcFactor: 'src-alpha',
  blendColorDstFactor: 'one',
  blendAlphaOperation: 'add',
  blendAlphaSrcFactor: 'one',
  blendAlphaDstFactor: 'one-minus-src-alpha',
  depthWriteEnabled: false,
} as const;

export interface LoopedPath {
  datum: Trip;
  path: LngLat[];
  timestamps: number[];
}

/** 一组循环播放的轨迹：每条复制一份并整体后移一个周期，播放头保持在 [loop, 2·loop)，首尾无缝衔接 */
export interface LoopedTrips {
  data: LoopedPath[];
  loop: number;
}

export function buildTrips(trips: Trip[]): LoopedTrips {
  let loop = 1;
  for (const t of trips) loop = Math.max(loop, (t.timestamps[0] ?? 0) + 1);
  const data: LoopedPath[] = [];
  for (const t of trips) {
    data.push({ datum: t, path: t.path, timestamps: t.timestamps });
    data.push({ datum: t, path: t.path, timestamps: t.timestamps.map((s) => s + loop) });
  }
  return { data, loop };
}

/** 一批轨迹和它的淡入淡出进度（0–1）；视野变化后新旧两批交叉淡化 */
export interface TripSet {
  id: number;
  trips: LoopedTrips;
  alpha: number;
}

export interface Scene {
  sets: TripSet[];
  /** 光轨显现进度 0–1 */
  reveal: number;
}

/** 播放头每秒前进多少"轨迹秒" */
const TIME_SCALE = 30;
const loopPath = (d: LoopedPath): Position[] => d.path;
const loopTimes = (d: LoopedPath) => d.timestamps;
const tripColor = (d: LoopedPath) => rgba(TRIP_COLOR[d.datum.kind], 235);

export function buildLayers(scene: Scene, time: number): LayersList {
  if (scene.reveal < 0.01) return [];
  return scene.sets.map(
    ({ id, trips, alpha }) =>
      new TripsLayer<LoopedPath>({
        id: `traffic-${id}`,
        data: trips.data,
        getPath: loopPath,
        getTimestamps: loopTimes,
        getColor: tripColor,
        // 以米计宽，近景里车道宽度随地图放大；最小 / 最大像素宽度兜住远景和极近景
        widthUnits: 'meters',
        getWidth: 14,
        widthMinPixels: 2.4,
        widthMaxPixels: 8,
        capRounded: true,
        jointRounded: true,
        trailLength: 140,
        currentTime: trips.loop + ((time * TIME_SCALE) % trips.loop),
        opacity: scene.reveal * alpha,
        parameters: ADDITIVE,
      }),
  );
}
