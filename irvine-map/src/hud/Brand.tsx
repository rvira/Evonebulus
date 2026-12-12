import { forwardRef } from 'react';
import { Ticker } from './Ticker';

const formatMph = (v: number) => `${Math.round(v)} mph`;

interface BrandProps {
  landmarks: number;
  activeTrips: number;
  avgSpeed: number;
}

export const Brand = forwardRef<HTMLElement, BrandProps>(function Brand({ landmarks, activeTrips, avgSpeed }, ref) {
  return (
    <header className="brand hud-reveal" ref={ref}>
      <h1 className="brand__title">Evonebulus</h1>
      <p className="brand__subtitle">Irvine, California</p>
      <dl className="brand__stats">
        <div>
          <dt>Landmarks</dt>
          <dd>
            <Ticker value={landmarks} />
          </dd>
        </div>
        <div>
          <dt>Active trips</dt>
          <dd>
            <Ticker value={activeTrips} duration={1.8} />
          </dd>
        </div>
        <div>
          <dt>Avg speed</dt>
          <dd>
            <Ticker value={avgSpeed} format={formatMph} />
          </dd>
        </div>
      </dl>
    </header>
  );
});
