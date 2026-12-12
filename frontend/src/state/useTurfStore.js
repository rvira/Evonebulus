import { create } from 'zustand';
import { api, streamNdjson, ApiError } from '../lib/api.js';
import { SAMPLE } from './sample.js';

// The only bridge between the 2D overlay and the 3D canvas.
// Canvas components read `changes`, `health`, `selectedId`, `hoveredId` and call `select`/`hover`.
// They never fetch, and the overlay never touches three.js objects.

const useSample = typeof location !== 'undefined' && new URLSearchParams(location.search).has('sample');

const demo = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');

export const useTurfStore = create((set, get) => ({
  status: 'loading',          // loading | signed_out | needs_setup | ready | error
  error: null,
  sample: useSample || demo,
  demo,
  demoPaused: false,     // ?demo: script paused (Space or any manual click)
  demoCaption: null,     // { title?, text, card? } shown by ui/DemoCaption
  demoFocus: null,       // 'health' while the script spotlights the health panel
  viewResetAt: 0,        // timestamp; the map flies back to its default view when it changes
  me: null,
  health: null,
  changes: [],
  lastRefreshAt: null,
  autoPaused: false,
  refresh: { running: false, mode: null, line: '' },
  selectedId: null,
  hoveredId: null,

  select: (id) => set((s) => ({ selectedId: s.selectedId === id ? null : id })),
  hover: (id) => set({ hoveredId: id }),
  resetView: () => set({ viewResetAt: Date.now() }),

  async load() {
    if (get().sample) return set({ ...SAMPLE, status: 'ready' });
    try {
      const me = await api('/api/me?visit=1');
      if (!me.business) return set({ me, status: 'needs_setup' });
      const [h, c] = await Promise.all([api('/api/health'), api('/api/changes')]);
      set({
        me, status: 'ready', error: null,
        health: h.health, lastRefreshAt: h.last_refresh?.at || null, autoPaused: !!h.auto_paused,
        changes: c.changes || [],
      });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return set({ status: 'signed_out' });
      set({ status: 'error', error: e.message });
    }
  },

  async demoLogin() {
    await api('/api/login', { method: 'POST', body: { demo: true } });
    await get().load();
  },

  async runRefresh(mode = 'full') {
    if (get().refresh.running || get().sample) return;
    set({ refresh: { running: true, mode, line: mode === 'auto' ? '' : 'Starting…' } });
    let result = null;
    try {
      await streamNdjson(`/api/refresh-business?mode=${mode}`, (ev) => {
        if (ev.type === 'step' && mode === 'full') set((s) => ({ refresh: { ...s.refresh, line: ev.text } }));
        if (ev.type === 'result') result = ev;
        if (ev.type === 'error') set({ error: ev.message });
      });
      const [h, c] = await Promise.all([api('/api/health'), api('/api/changes')]);
      set({ health: h.health, lastRefreshAt: h.last_refresh?.at || null, autoPaused: !!h.auto_paused, changes: c.changes || [] });
    } catch (e) {
      set({ error: e.status === 429 ? `Refresh available again in ${e.data?.retry_after ?? 'a few'} s` : e.message });
    } finally {
      set({ refresh: { running: false, mode: null, line: result?.message || '' } });
    }
  },
}));

export const selectChange = (s) => s.changes.find((c) => c.id === s.selectedId) || null;
