import { useEffect, useMemo, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { ScatterplotLayer, TextLayer } from '@deck.gl/layers';
import { useTurfStore } from '../state/useTurfStore.js';
import { layoutPins } from '../lib/layout.js';
import { PALETTE } from '../lib/palette.js';
import { loadMapStyle } from './style.ts';

const CENTER = [-117.84, 33.683];
const METERS_PER_UNIT = 90; // schematic scene unit -> meters
const M_PER_DEG = 111320;
const LEFT = 396;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hash = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
};

export default function MapStage() {
  const el = useRef(null);
  const mapRef = useRef(null);
  const overlayRef = useRef(null);
  const changes = useTurfStore((s) => s.changes);
  const hoveredId = useTurfStore((s) => s.hoveredId);
  const selectedId = useTurfStore((s) => s.selectedId);
  const select = useTurfStore((s) => s.select);
  const hover = useTurfStore((s) => s.hover);

  const points = useMemo(() => layoutPins(changes).map((p) => {
    const dx = p.position[0] * METERS_PER_UNIT, dy = -p.position[2] * METERS_PER_UNIT; // z+ is south
    const lng = CENTER[0] + dx / (M_PER_DEG * Math.cos((CENTER[1] * Math.PI) / 180));
    const lat = CENTER[1] + dy / M_PER_DEG;
    return { id: p.id, position: [lng, lat], score: 0.3 + 0.69 * hash(`score:${p.id}`), color: hex(p.direction === 'threat' ? PALETTE.threat : PALETTE.opportunity) };
  }), [changes]);

  useEffect(() => {
    const map = new maplibregl.Map({ container: el.current, center: CENTER, zoom: 14.1, pitch: 60, bearing: -35, style: { version: 8, sources: {}, layers: [] }, attributionControl: { compact: true } });
    mapRef.current = map;
    const overlay = new MapLibreOverlay({ interleaved: false, layers: [] });
    overlayRef.current = overlay;
    map.addControl(overlay);
    const shop = document.createElement('div');
    shop.textContent = 'Your shop';
    shop.style.cssText = 'padding:2px 8px;border-radius:9px;background:#e8a33d;color:#111;font:600 11px sans-serif;box-shadow:0 0 14px #e8a33d';
    new maplibregl.Marker({ element: shop }).setLngLat(CENTER).addTo(map);
    const ac = new AbortController();
    loadMapStyle(ac.signal).then(({ style }) => map.setStyle(style)).catch(() => {});
    const pad = () => ({ left: window.innerWidth >= 768 ? LEFT : 0, top: 0, right: 0, bottom: 0 });
    map.jumpTo({ padding: pad() });
    return () => { ac.abort(); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    overlayRef.current?.setProps({
      getCursor: ({ isHovering }) => (isHovering ? 'pointer' : 'grab'),
      layers: [
        new ScatterplotLayer({
          id: 'events', data: points, pickable: true, radiusUnits: 'meters',
          getPosition: (d) => d.position,
          getRadius: (d) => (30 + 150 * d.score) * (d.id === selectedId || d.id === hoveredId ? 1.35 : 1),
          getFillColor: (d) => [...d.color.map((c) => Math.round(c * (0.45 + 0.55 * d.score))), Math.round(120 + 135 * d.score)],
          stroked: true, lineWidthUnits: 'pixels',
          getLineWidth: (d) => (d.id === selectedId ? 4 : d.id === hoveredId ? 3 : 1),
          getLineColor: (d) => (d.id === selectedId || d.id === hoveredId ? [255, 255, 255, 255] : [...d.color, 200]),
          updateTriggers: { getRadius: [selectedId, hoveredId], getLineWidth: [selectedId, hoveredId], getLineColor: [selectedId, hoveredId] },
          onHover: (i) => hover(i.object ? i.object.id : null),
          onClick: (i) => i.object && select(i.object.id),
        }),
        new TextLayer({
          id: 'scores', data: points, getPosition: (d) => d.position, getText: (d) => d.score.toFixed(2),
          getSize: 14, getColor: [255, 255, 255, 255], getPixelOffset: [0, -22], fontWeight: 700,
          outlineWidth: 3, outlineColor: [0, 0, 0, 220], fontSettings: { sdf: true },
        }),
      ],
    });
  }, [points, hoveredId, selectedId, select, hover]);

  useEffect(() => {
    const p = points.find((x) => x.id === selectedId);
    if (p && mapRef.current) mapRef.current.easeTo({ center: p.position, duration: 900 });
  }, [selectedId, points]);

  return <div ref={el} style={{ position: 'absolute', inset: 0 }} />;
}
