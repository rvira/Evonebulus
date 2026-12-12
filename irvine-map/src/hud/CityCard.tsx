import { useEffect, useState } from 'react';
import type { Landmark } from '../data/types';
import { CATEGORY_LABEL } from './CityList';
import { Ticker } from './Ticker';

const formatPercent = (v: number) => `${Math.round(v)}%`;

function useLocalTime(timezone: string) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
}

function Sparkline({ values }: { values: number[] }) {
  const w = 248;
  const h = 44;
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / 100) * h).toFixed(1)}`).join(' ');
  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Activity over the last 24 hours">
      <polyline points={`0,${h} ${pts} ${w},${h}`} className="sparkline__area" />
      <polyline points={pts} className="sparkline__line" />
    </svg>
  );
}

interface LandmarkCardProps {
  landmark: Landmark;
  status: 'approach' | 'station';
}

export function LandmarkCard({ landmark, status }: LandmarkCardProps) {
  const time = useLocalTime(landmark.timezone);
  const m = landmark.metrics;
  const [lng, lat] = landmark.coordinates;
  return (
    <aside className="panel city-card" aria-live="polite">
      <div className="city-card__status" data-status={status}>
        {status === 'approach' ? 'Moving in' : 'On station'}
      </div>
      <h2 className="city-card__name">{landmark.name}</h2>
      <p className="city-card__place">
        {CATEGORY_LABEL[landmark.category]}, Irvine CA
        <span className="city-card__time">{time} local</span>
      </p>
      <p className="city-card__coords">
        {Math.abs(lat).toFixed(4)}° {lat >= 0 ? 'N' : 'S'}&nbsp;&nbsp;{Math.abs(lng).toFixed(4)}° {lng >= 0 ? 'E' : 'W'}
      </p>
      <div className="city-card__hero">
        <span className="city-card__hero-value">
          <Ticker value={m.activityIndex} />
        </span>
        <span className="city-card__hero-label">Activity index</span>
      </div>
      <dl className="city-card__grid">
        <div>
          <dt>Active trips nearby</dt>
          <dd>
            <Ticker value={m.activeTrips} />
          </dd>
        </div>
        <div>
          <dt>Avg speed (mph)</dt>
          <dd>
            <Ticker value={m.avgSpeedMph} />
          </dd>
        </div>
        <div>
          <dt>Visitors per hour</dt>
          <dd>
            <Ticker value={m.visitorsPerHour} />
          </dd>
        </div>
        <div>
          <dt>Congestion</dt>
          <dd className={m.congestion > 50 ? 'is-down' : 'is-up'}>
            <Ticker value={m.congestion} format={formatPercent} />
          </dd>
        </div>
      </dl>
      <div className="city-card__trend">
        <span className="city-card__trend-label">Last 24 hours</span>
        <Sparkline values={m.trend} />
      </div>
    </aside>
  );
}
