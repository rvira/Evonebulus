import { useEffect, useRef } from 'react';
import { telemetry } from './telemetry';

const FIELDS = [
  { key: 'lat', label: 'Lat' },
  { key: 'lng', label: 'Lon' },
  { key: 'zoom', label: 'Zoom' },
] as const;

type Key = (typeof FIELDS)[number]['key'];

export function StatusBar({ offline }: { offline: boolean }) {
  const refs = useRef<Partial<Record<Key, HTMLSpanElement | null>>>({});
  useEffect(() => {
    const set = (k: Key, v: string) => {
      const el = refs.current[k];
      if (el && el.textContent !== v) el.textContent = v;
    };
    return telemetry.subscribe((s) => {
      set('lat', `${Math.abs(s.lat).toFixed(4)}° ${s.lat >= 0 ? 'N' : 'S'}`);
      const lng = ((((s.lng + 180) % 360) + 360) % 360) - 180;
      set('lng', `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`);
      set('zoom', s.zoom.toFixed(1));
    });
  }, []);

  return (
    <footer className="statusbar hud-reveal" aria-label="Map position">
      {FIELDS.map((f) => (
        <div className="statusbar__cell" key={f.key}>
          <span>{f.label}</span>
          <span className="statusbar__value" ref={(el) => void (refs.current[f.key] = el)}>
            --
          </span>
        </div>
      ))}
      <div className="statusbar__cell statusbar__cell--source">
        <span className={`statusbar__dot${offline ? ' is-offline' : ''}`} aria-hidden />
        <span>{offline ? 'Basemap offline' : 'Simulated data'}</span>
      </div>
    </footer>
  );
}
