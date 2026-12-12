import { useState } from 'react';
import { RefreshCw, ChevronDown } from 'lucide-react';
import { useTurfStore } from '../state/useTurfStore.js';
import { timeAgo } from '../lib/api.js';

export default function TopBar() {
  const business = useTurfStore((s) => s.me?.business);
  const lastRefreshAt = useTurfStore((s) => s.lastRefreshAt);
  const refresh = useTurfStore((s) => s.refresh);
  const autoPaused = useTurfStore((s) => s.autoPaused);
  const runRefresh = useTurfStore((s) => s.runRefresh);
  const [open, setOpen] = useState(false);

  return (
    <header className="pointer-events-auto flex h-14 items-center gap-4 border-b border-white/[0.08] bg-ink-950/80 px-4 backdrop-blur">
      <a href="/turf/" className="text-[15px] font-medium text-ink-50">Home Turf</a>
      {business && <span className="text-ink-300">{business.name}, {business.city}</span>}
      <div className="flex-1" />
      {refresh.running && refresh.mode === 'auto' && <span className="font-mono text-[12px] text-ink-400">Checking for updates…</span>}
      {autoPaused && <span className="text-[12px] text-amber">Auto-refresh paused for today</span>}
      {lastRefreshAt && !refresh.running && <span className="font-mono text-[12px] text-ink-400">Refreshed {timeAgo(lastRefreshAt)}</span>}
      <button
        onClick={() => runRefresh('full')}
        disabled={refresh.running}
        className="inline-flex h-8 items-center gap-2 rounded-lg bg-ink-50 px-3 text-[13px] font-medium text-ink-950 transition-colors hover:bg-white disabled:opacity-60"
      >
        <RefreshCw size={16} strokeWidth={1.5} className={refresh.running && refresh.mode === 'full' ? 'animate-spin' : ''} aria-hidden />
        Refresh my intel
      </button>
      <div className="relative">
        <button onClick={() => setOpen((v) => !v)} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[13px] text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-50">
          More <ChevronDown size={16} strokeWidth={1.5} aria-hidden />
        </button>
        {open && (
          <nav className="absolute right-0 top-10 z-50 flex w-48 flex-col rounded-xl border border-white/[0.08] bg-ink-850 p-1 text-[13px]">
            {[['/plan', 'Battle plan'], ['/scorecard', 'Market scorecard'], ['/sources', 'Data sources'], ['/dashboard-2d', '2D dashboard'], ['/setup', 'Edit business']].map(([href, label]) => (
              <a key={href} href={href} className="rounded-lg px-3 py-2 text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-50">{label}</a>
            ))}
            <button onClick={async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/login'; }}
              className="rounded-lg px-3 py-2 text-left text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-50">Log out</button>
          </nav>
        )}
      </div>
    </header>
  );
}
