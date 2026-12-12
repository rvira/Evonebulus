/** 状态栏读数。动画循环每 ~120ms 推送一次，直接写 DOM，不走 React 渲染 */
export interface TelemetrySample {
  lng: number;
  lat: number;
  zoom: number;
}

type Listener = (s: TelemetrySample) => void;
const listeners = new Set<Listener>();

export const telemetry = {
  emit(sample: TelemetrySample) {
    listeners.forEach((l) => l(sample));
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
