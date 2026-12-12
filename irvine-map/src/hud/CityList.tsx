import type { Landmark } from '../data/types';

interface LandmarkListProps {
  landmarks: Landmark[];
  activeId: string | null;
  emptyQuery: string | null;
  onSelect: (landmark: Landmark) => void;
}

export function LandmarkList({ landmarks, activeId, emptyQuery, onSelect }: LandmarkListProps) {
  return (
    <nav className="panel city-rail hud-reveal" aria-label="Landmarks">
      <div className="panel__head">
        <h2>Landmarks</h2>
        <span className="panel__meta">by activity</span>
      </div>
      {landmarks.length === 0 && emptyQuery !== null ? (
        <p className="city-rail__empty">No landmark matches “{emptyQuery}”. Try a name or a type, like “park”.</p>
      ) : (
        <ol className="city-rail__list">
          {landmarks.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className={`city-row${l.id === activeId ? ' is-active' : ''}`}
                onClick={() => onSelect(l)}
                aria-current={l.id === activeId ? 'true' : undefined}
              >
                <span className="city-row__name">{l.name}</span>
                <span className="city-row__code">{CATEGORY_LABEL[l.category]}</span>
                <span className="city-row__bar" aria-hidden>
                  <i style={{ transform: `scaleX(${l.metrics.activityIndex / 100})` }} />
                </span>
                <span className="city-row__value">{l.metrics.activityIndex}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </nav>
  );
}

export const CATEGORY_LABEL: Record<Landmark['category'], string> = {
  campus: 'Campus',
  retail: 'Retail',
  park: 'Park',
  airport: 'Airport',
  business: 'Business',
};
