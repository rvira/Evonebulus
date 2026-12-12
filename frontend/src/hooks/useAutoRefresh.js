import { useEffect } from 'react';
import { useTurfStore } from '../state/useTurfStore.js';

const AUTO_MS = 5 * 60 * 1000;

// SPEC 2b: light refresh every 5 minutes, only while the tab is visible.
// The server dedupes across tabs (4.5 min) and enforces the daily cap.
export function useAutoRefresh(enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    let timer = null;
    const tick = () => {
      const { lastRefreshAt, autoPaused, runRefresh } = useTurfStore.getState();
      if (autoPaused || document.hidden) return;
      const since = lastRefreshAt ? Date.now() - Date.parse(lastRefreshAt) : Infinity;
      if (since >= AUTO_MS) runRefresh('auto');
    };
    const start = () => { clearInterval(timer); timer = setInterval(tick, AUTO_MS); };
    const onVis = () => { if (!document.hidden) { tick(); start(); } else clearInterval(timer); };
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [enabled]);
}
