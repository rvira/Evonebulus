import { useEffect, useMemo, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { TextLayer } from '@deck.gl/layers';
// The geo-layers entry also pulls in @deck.gl/mesh-layers, which is not installed; TripsLayer alone does not need it.
import TripsLayer from '../../node_modules/@deck.gl/geo-layers/dist/trips-layer/trips-layer.js';
import { useTurfStore } from '../state/useTurfStore.js';
import { useReducedMotion } from '../hooks/useReducedMotion.js';
import { layoutPins } from '../lib/layout.js';
import { assignScores, spreadPoints } from '../lib/mapGeo.js';
import { PALETTE } from '../lib/palette.js';
import { BUILDING_LAYER_ID, loadMapStyle } from './style.ts';
import { SHOP, EVENT_PLACES } from './places.js';
import { buildRoadTrips, loopTrips, whenMapIdle } from './roadTrips.js';

const CENTER = SHOP;
const METERS_PER_UNIT = 95;  // schematic scene unit -> meters
const MIN_GAP_M = 450;       // events never closer than this
const SHOP_GAP_M = 280;      // and never closer than this to the shop
const M_PER_DEG = 111320;
const SRC = 'turf-events';
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const TRIP_TIME_SCALE = 30;
const ADDITIVE = {
  blend: true, blendColorOperation: 'add', blendColorSrcFactor: 'src-alpha', blendColorDstFactor: 'one',
  blendAlphaOperation: 'add', blendAlphaSrcFactor: 'one', blendAlphaDstFactor: 'one-minus-src-alpha', depthWriteEnabled: false,
};

// circle-radius is in pixels; convert meters with an exponential zoom ramp so regions keep their ground size.
const PX_PER_M_Z0 = 1 / (156543.03392 * Math.cos((CENTER[1] * Math.PI) / 180));
const radius = (k) => ['interpolate', ['exponential', 2], ['zoom'],
  10, ['*', ['get', 'r'], k * PX_PER_M_Z0 * 2 ** 10],
  20, ['*', ['get', 'r'], k * PX_PER_M_Z0 * 2 ** 20]];
const byScore = (lo, span) => ['+', lo, ['*', span, ['get', 'score']]];
const NONE = 'rgba(0,0,0,0)';

const regionLayers = (beforeId) => [
  // soft outer haze
  { id: 'evt-halo', paint: { 'circle-radius': radius(2), 'circle-color': ['get', 'color'], 'circle-blur': 1, 'circle-opacity': byScore(0.24, 0.2) } },
  // bright center fading outward
  { id: 'evt-core', paint: { 'circle-radius': radius(1), 'circle-color': ['get', 'color'], 'circle-blur': 0.9, 'circle-opacity': byScore(0.55, 0.4) } },
  // thin outline ring
  { id: 'evt-ring', paint: { 'circle-radius': radius(1), 'circle-color': NONE, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 1.2, 'circle-stroke-opacity': byScore(0.5, 0.4) } },
  // expanding ripple, animated from the render loop
  { id: 'evt-pulse', paint: { 'circle-radius': radius(1), 'circle-color': NONE, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 1, 'circle-stroke-opacity': 0 } },
  // hover / selected
  { id: 'evt-hi', filter: ['in', ['get', 'id'], ['literal', []]], paint: { 'circle-radius': radius(1.08), 'circle-color': 'rgba(255,255,255,0.10)', 'circle-blur': 0.3, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.2, 'circle-stroke-opacity': 0.95 } },
].map((l) => ({ type: 'circle', source: SRC, layout: {}, ...l, paint: { 'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map', ...l.paint }, beforeId }));

function addRegions(map, data) {
  if (map.getSource(SRC)) return;
  map.addSource(SRC, { type: 'geojson', data });
  const beforeId = map.getLayer(BUILDING_LAYER_ID) ? BUILDING_LAYER_ID : undefined; // buildings stand above the regions
  for (const { beforeId: b, ...l } of regionLayers(beforeId)) map.addLayer(l, b);
}

// focus area clear of the UI panels, measured from the real DOM
function measurePadding() {
  const rect = (name) => document.querySelector(`[data-panel="${name}"]`)?.getBoundingClientRect();
  const l = rect('left'), r = rect('right');
  const w = window.innerWidth, h = window.innerHeight;
  return {
    left: w >= 768 && l ? Math.round(l.right + 8) : 0,
    right: w >= 1024 && r ? Math.round(w - r.left + 8) : 0,
    top: 0,
    bottom: w < 1024 && r ? Math.round(h - r.top + 8) : 0,
  };
}

export default function MapStage() {
  const el = useRef(null);
  const mapRef = useRef(null);
  const live = useRef({ points: [], hoveredId: null, selectedId: null, reduced: false });
  const changes = useTurfStore((s) => s.changes);
  const hoveredId = useTurfStore((s) => s.hoveredId);
  const selectedId = useTurfStore((s) => s.selectedId);
  const viewResetAt = useTurfStore((s) => s.viewResetAt);
  const reduced = useReducedMotion();

  const points = useMemo(() => {
    const pins = layoutPins(changes);
    const scores = assignScores(changes);
    const cosLat = Math.cos((CENTER[1] * Math.PI) / 180);
    const real = pins.map((p) => EVENT_PLACES[p.id]);
    const meters = spreadPoints(
      pins.map((p, i) => (real[i]
        ? [(real[i][0] - CENTER[0]) * M_PER_DEG * cosLat, (real[i][1] - CENTER[1]) * M_PER_DEG]
        : [p.position[0] * METERS_PER_UNIT, -p.position[2] * METERS_PER_UNIT])), // z+ is south
      MIN_GAP_M, SHOP_GAP_M, real.map(Boolean));
    return pins.map((p, i) => {
      const score = scores.get(p.id);
      return {
        id: p.id, score, r: 110 + 80 * score,
        color: p.direction === 'threat' ? PALETTE.threat : PALETTE.opportunity,
        position: real[i] || [CENTER[0] + meters[i][0] / (M_PER_DEG * cosLat), CENTER[1] + meters[i][1] / M_PER_DEG],
      };
    });
  }, [changes]);

  live.current.points = points;
  live.current.hoveredId = hoveredId;
  live.current.selectedId = selectedId;
  live.current.reduced = reduced;

  const collection = (pts) => ({
    type: 'FeatureCollection',
    features: pts.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: p.position }, properties: { id: p.id, color: p.color, score: p.score, r: p.r } })),
  });

  useEffect(() => {
    const map = new maplibregl.Map({ container: el.current, center: CENTER, zoom: 14.2, pitch: 60, bearing: -35, style: { version: 8, sources: {}, layers: [] }, attributionControl: { compact: true } });
    mapRef.current = map;
    const state = live.current;
    const scene = { sets: [], reveal: 0, nextId: 0, token: 0, time: 0 };
    let overlay = null, raf = 0, last = 0, labelKey = '', labelData = [], timer = 0, alive = true;
    const { select, hover } = useTurfStore.getState();

    const shop = document.createElement('div');
    shop.textContent = 'Your shop';
    shop.style.cssText = `padding:2px 8px;border-radius:9px;background:#e8a33d;color:#111;font:600 11px ${FONT};box-shadow:0 0 14px #e8a33d`;
    new maplibregl.Marker({ element: shop }).setLngLat(CENTER).addTo(map);

    // Road light trails: rebuilt for the current view, old and new sets cross-fade.
    const refreshTraffic = async (attempt = 0) => {
      const token = ++scene.token;
      await whenMapIdle(map, scene.sets.length ? 3000 : 6000);
      if (!alive || token !== scene.token || map.isMoving()) return;
      const road = buildRoadTrips(map);
      if (!road) { if (attempt < 10) timer = window.setTimeout(() => refreshTraffic(attempt + 1), 2000); return; }
      for (const s of scene.sets) s.target = 0;
      scene.sets.push({ id: scene.nextId++, trips: loopTrips(road), alpha: 0, target: 1 });
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // ~30 fps
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!overlay) return;
      scene.time += dt;
      scene.reveal = Math.min(1, scene.reveal + dt / 2.4);
      for (const s of scene.sets) s.alpha += Math.sign(s.target - s.alpha) * Math.min(Math.abs(s.target - s.alpha), dt / 0.9);
      scene.sets = scene.sets.filter((s) => s.target > 0 || s.alpha > 0);

      // ripple
      if (map.getLayer('evt-pulse')) {
        const p = state.reduced ? 0 : (now / 3200) % 1;
        const grow = 1 + 0.9 * (1 - (1 - p) ** 2);
        map.setPaintProperty('evt-pulse', 'circle-radius', radius(grow));
        map.setPaintProperty('evt-pulse', 'circle-stroke-opacity', ['*', state.reduced ? 0 : 0.55 * (1 - p), ['get', 'score']]);
      }

      // labels: highlighted ones last so they draw on top
      const key = `${state.hoveredId}|${state.selectedId}|${state.points.map((q) => q.id + q.score).join()}`;
      if (key !== labelKey) {
        labelKey = key;
        const hot = (d) => d.id === state.selectedId || d.id === state.hoveredId;
        labelData = state.points.map((d) => ({ ...d, hot: hot(d) })).sort((a, b) => a.hot - b.hot);
      }
      const before = map.getLayer(BUILDING_LAYER_ID) ? BUILDING_LAYER_ID : undefined;
      overlay.setProps({
        layers: [
          ...scene.sets.map((s) => new TripsLayer({
            id: `traffic-${s.id}`, data: s.trips.data, beforeId: before,
            getPath: (d) => d.path, getTimestamps: (d) => d.timestamps,
            getColor: [92, 158, 190, 150], widthUnits: 'meters', getWidth: 10, widthMinPixels: 1.4, widthMaxPixels: 4,
            capRounded: true, jointRounded: true, trailLength: 140,
            currentTime: s.trips.loop + ((scene.time * TRIP_TIME_SCALE) % s.trips.loop),
            opacity: 0.55 * scene.reveal * s.alpha, parameters: ADDITIVE,
          })),
          new TextLayer({
            id: 'scores', data: labelData, getPosition: (d) => d.position, getText: (d) => d.score.toFixed(2),
            characterSet: '0123456789.', fontFamily: FONT, fontWeight: 600,
            getSize: (d) => (d.hot ? 16 : 12), getColor: (d) => (d.hot ? [14, 18, 28, 255] : [255, 255, 255, 255]),
            background: true, getBackgroundColor: (d) => (d.hot ? [255, 255, 255, 250] : [8, 12, 20, 215]),
            backgroundPadding: [6, 3, 6, 3], getBorderColor: [255, 255, 255, 60], getBorderWidth: (d) => (d.hot ? 0 : 1),
            getTextAnchor: 'middle', getAlignmentBaseline: 'center', pickable: false,
            parameters: { depthCompare: 'always' },
            updateTriggers: { getSize: [labelKey], getColor: [labelKey], getBackgroundColor: [labelKey], getBorderWidth: [labelKey] },
          }),
        ],
      });
    };

    map.on('style.load', () => {
      if (!alive || !map.getStyle().layers.length) return; // skip the empty placeholder style
      if (overlay) return;
      addRegions(map, collection(state.points));
      overlay = new MapLibreOverlay({ interleaved: true, layers: [] });
      map.addControl(overlay);
      map.on('mousemove', 'evt-core', (e) => { map.getCanvas().style.cursor = 'pointer'; hover(e.features[0]?.properties.id ?? null); });
      map.on('mouseleave', 'evt-core', () => { map.getCanvas().style.cursor = ''; hover(null); });
      map.on('click', 'evt-core', (e) => { const id = e.features[0]?.properties.id; if (id) select(id); });
      map.on('movestart', () => { window.clearTimeout(timer); scene.token++; });
      map.on('moveend', () => { window.clearTimeout(timer); timer = window.setTimeout(() => refreshTraffic(), 450); });
      refreshTraffic();
      raf = requestAnimationFrame(frame);
    });
    const ac = new AbortController();
    loadMapStyle(ac.signal).then(({ style }) => map.setStyle(style)).catch(() => {});

    return () => { alive = false; ac.abort(); cancelAnimationFrame(raf); window.clearTimeout(timer); map.remove(); mapRef.current = null; };
  }, []);

  // events -> map source
  useEffect(() => { mapRef.current?.getSource(SRC)?.setData(collection(points)); }, [points]);

  // hover / selection -> highlight ring
  useEffect(() => {
    const map = mapRef.current;
    if (map?.getLayer('evt-hi')) map.setFilter('evt-hi', ['in', ['get', 'id'], ['literal', [hoveredId, selectedId].filter(Boolean)]]);
  }, [hoveredId, selectedId, points]);

  // keep the focus area clear of the UI panels, measured from the real DOM
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const apply = () => {
      if (map.isMoving()) { map.once('moveend', apply); return; }
      map.easeTo({ padding: measurePadding(), duration: 200 });
    };
    let ro;
    const id = requestAnimationFrame(() => {
      apply();
      ro = new ResizeObserver(apply);
      document.querySelectorAll('[data-panel]').forEach((n) => ro.observe(n));
      ro.observe(document.documentElement);
    });
    return () => { cancelAnimationFrame(id); ro?.disconnect(); };
  }, [selectedId]);

  useEffect(() => {
    const p = points.find((x) => x.id === selectedId);
    const map = mapRef.current;
    if (p && map) map.easeTo({ center: p.position, zoom: Math.max(map.getZoom(), 14.1), padding: measurePadding(), duration: 1600 });
  }, [selectedId, points]);

  // ?demo: fly back to the default view
  useEffect(() => {
    const map = mapRef.current;
    if (viewResetAt && map) map.easeTo({ center: CENTER, zoom: 14.2, pitch: 60, bearing: -35, padding: measurePadding(), duration: 2200 });
  }, [viewResetAt]);

  return <div ref={el} style={{ position: 'absolute', inset: 0 }} />;
}
