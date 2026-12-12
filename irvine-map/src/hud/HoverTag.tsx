import { useEffect, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Landmark } from '../data/types';

interface Props {
  map: MapLibreMap;
  landmarks: Landmark[];
  activeId: string | null;
  visible: boolean;
  onSelect: (landmark: Landmark) => void;
}

/** 地标的 HUD 风格标签：细十字准星 + 名称，每次地图渲染时按投影位置更新（直接写 DOM，不触发 React 渲染） */
export function LandmarkMarkers({ map, landmarks, activeId, visible, onSelect }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const update = () => {
      const { clientWidth: w, clientHeight: h } = map.getContainer();
      landmarks.forEach((l, i) => {
        const el = refs.current[i];
        if (!el) return;
        const p = map.project(l.coordinates);
        const off = p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20;
        el.style.display = off ? 'none' : '';
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      });
    };
    update();
    map.on('render', update);
    return () => void map.off('render', update);
  }, [map, landmarks]);

  return (
    <div className={`markers${visible ? '' : ' is-hidden'}`}>
      {landmarks.map((l, i) => (
        <button
          key={l.id}
          type="button"
          ref={(el) => void (refs.current[i] = el)}
          className={`marker${l.id === activeId ? ' is-active' : ''}`}
          onClick={() => onSelect(l)}
          aria-label={`Fly to ${l.name}`}
        >
          <i className="marker__cross" aria-hidden />
          <span className="marker__label">
            <strong>{l.name}</strong>
            <em>Activity {l.metrics.activityIndex}</em>
          </span>
        </button>
      ))}
    </div>
  );
}
