import type { Landmark } from '../data/types';

/** 巡航进度条：站点是真实的先后顺序，所以用序号 */
export function TourTrack({ stops, step }: { stops: Landmark[]; step: number }) {
  return (
    <div className="tour-track" role="status" aria-label="Tour progress">
      {stops.map((c, i) => (
        <div key={c.id} className={`tour-track__stop${i < step ? ' is-done' : ''}${i === step ? ' is-current' : ''}`}>
          <span className="tour-track__index">{i + 1}</span>
          <span className="tour-track__name">{c.name}</span>
        </div>
      ))}
      <div className={`tour-track__stop${step >= stops.length ? ' is-current' : ''}`}>
        <span className="tour-track__index">↺</span>
        <span className="tour-track__name">Overview</span>
      </div>
    </div>
  );
}
