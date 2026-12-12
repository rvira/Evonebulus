import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';

/** OpenFreeMap 暗色底图（OpenMapTiles 格式，无需 key） */
export const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/** 斜上方的光，让 3D 建筑有明暗面 */
const MAP_LIGHT = { anchor: 'viewport', position: [1.5, 210, 35], intensity: 0.45, color: '#e2eef5' } as const;

/** OpenFreeMap 矢量瓦片的 source 名 */
export const VECTOR_SOURCE = 'openmaptiles';

/** 3D 建筑图层的 id */
export const BUILDING_LAYER_ID = 'evo-buildings-3d';

type Paint = Record<string, unknown>;

/**
 * 在 OpenFreeMap dark 样式上做"指挥中心"调色。
 * 图层 id 来自 2026-12 下载的 styles/dark（source 名 openmaptiles）。
 * 找不到的 id 会被跳过，不会报错。
 */
const PAINT_OVERRIDES: Record<string, Paint> = {
  background: { 'background-color': '#06101b' },
  water: { 'fill-color': '#01050b' },
  landcover_ice_shelf: { 'fill-color': '#0a1724' },
  landcover_glacier: { 'fill-color': '#0a1724' },
  landuse_residential: { 'fill-color': '#071320' },
  landcover_wood: { 'fill-color': '#06121c' },
  landuse_park: { 'fill-color': '#061520' },
  waterway: { 'line-color': '#031424' },
  building: { 'fill-color': '#081624', 'fill-outline-color': '#0d2236' },
  highway_minor: { 'line-color': '#0a2030' },
  highway_major_casing: { 'line-color': '#04101a' },
  highway_major_inner: { 'line-color': '#0e3043' },
  highway_major_subtle: { 'line-color': '#0c2a3b' },
  highway_motorway_casing: { 'line-color': '#04101a' },
  highway_motorway_inner: { 'line-color': '#13415a' },
  highway_motorway_subtle: { 'line-color': '#103a51' },
  'boundary_country_z0-4': { 'line-color': 'rgba(84, 226, 255, 0.28)' },
  'boundary_country_z5-': { 'line-color': 'rgba(84, 226, 255, 0.22)' },
  boundary_state: { 'line-color': 'rgba(84, 226, 255, 0.08)' },
};

const LABEL_COLOR = '#4f7589';
const LABEL_HALO = 'rgba(0, 4, 10, 0.85)';

const BUILDINGS_3D: LayerSpecification = {
  id: BUILDING_LAYER_ID,
  type: 'fill-extrusion',
  source: VECTOR_SOURCE,
  'source-layer': 'building',
  minzoom: 13,
  filter: ['!=', ['get', 'hide_3d'], true],
  paint: {
    'fill-extrusion-color': [
      'interpolate',
      ['linear'],
      ['coalesce', ['get', 'render_height'], 0],
      0, '#0e2236',
      8, '#13324d',
      20, '#18496b',
      40, '#24708f',
      70, '#4a9bb5',
      110, '#8cc4d4',
    ],
    'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.5, ['coalesce', ['get', 'render_height'], 0]],
    'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
    'fill-extrusion-opacity': 0.92,
    'fill-extrusion-vertical-gradient': true,
  },
};

export function transformStyle(base: StyleSpecification): StyleSpecification {
  const layers: LayerSpecification[] = [];
  for (const layer of base.layers) {
    const override = PAINT_OVERRIDES[layer.id];
    let next = layer;
    if (override) {
      next = { ...layer, paint: { ...(layer as { paint?: Paint }).paint, ...override } } as LayerSpecification;
    } else if (layer.type === 'symbol') {
      next = {
        ...layer,
        paint: { ...layer.paint, 'text-color': LABEL_COLOR, 'text-halo-color': LABEL_HALO, 'icon-opacity': 0.35 },
      };
    }
    layers.push(next);
    // 3D 建筑放在道路之上、所有文字标注之下
    if (layer.id === 'railway_dashline') layers.push(BUILDINGS_3D);
  }
  if (!layers.some((l) => l.id === BUILDING_LAYER_ID)) {
    const firstSymbol = layers.findIndex((l) => l.type === 'symbol');
    layers.splice(firstSymbol < 0 ? layers.length : firstSymbol, 0, BUILDINGS_3D);
  }

  return {
    ...base,
    layers,
    projection: { type: 'mercator' },
    light: { ...MAP_LIGHT, position: [...MAP_LIGHT.position] },
  };
}

/** 网络不可用时的兜底样式：只有纯色背景 */
export const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#06101b' } }],
};

export async function loadMapStyle(signal?: AbortSignal): Promise<{ style: StyleSpecification; offline: boolean }> {
  try {
    const res = await fetch(BASE_STYLE_URL, { signal });
    if (!res.ok) throw new Error(`style ${res.status}`);
    return { style: transformStyle((await res.json()) as StyleSpecification), offline: false };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return { style: FALLBACK_STYLE, offline: true };
  }
}
