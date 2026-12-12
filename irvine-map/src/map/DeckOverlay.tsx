import { useEffect } from 'react';
import { useControl } from 'react-map-gl/maplibre';
import { MapLibreOverlay } from '@deck.gl/maplibre';

/**
 * deck.gl 叠加层（overlaid 模式：独立画布盖在地图上）。
 * 图层由外部动画循环每帧通过 overlay.setProps 推进来，这个组件只负责创建和交出实例。
 */
export function DeckOverlay({ onReady }: { onReady: (overlay: MapLibreOverlay | null) => void }) {
  const overlay = useControl<MapLibreOverlay>(
    () =>
      new MapLibreOverlay({
        interleaved: false,
        layers: [],
        useDevicePixels: Math.min(window.devicePixelRatio || 1, 1.5),
      }),
  );
  useEffect(() => {
    onReady(overlay);
    return () => onReady(null);
  }, [overlay, onReady]);
  return null;
}
