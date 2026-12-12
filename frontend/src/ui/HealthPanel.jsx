import { useTurfStore } from '../state/useTurfStore.js';
import { STATUS_COLORS, STATUS_LABELS } from '../lib/palette.js';
import { timeAgo } from '../lib/api.js';
import Cite from './Cite.jsx';

export default function HealthPanel() {
  const health = useTurfStore((s) => s.health);
  const business = useTurfStore((s) => s.me?.business);
  const count = useTurfStore((s) => s.changes.length);
  const refresh = useTurfStore((s) => s.refresh);
  const runRefresh = useTurfStore((s) => s.runRefresh);
  const select = useTurfStore((s) => s.select);
  const spotlight = useTurfStore((s) => s.demoFocus === 'health');

  if (!health && count === 0) {
    return (
      <section className="panel p-5">
        <h2 className="text-[13px] text-ink-400">Business health</h2>
        <p className="mt-2 text-ink-300">We'll scan news, Reddit, reviews and city sources for {business?.name} in about a minute.</p>
        <button onClick={() => runRefresh('full')} disabled={refresh.running}
          className="mt-4 h-10 w-full rounded-lg bg-ink-50 font-medium text-ink-950 transition-colors hover:bg-white disabled:opacity-60">
          Generate my intel
        </button>
        {refresh.line && <p className="mt-3 font-mono text-[12px] text-ink-400">{refresh.line}</p>}
      </section>
    );
  }

  const st = health?.status || 'stable';
  const c = health?.counts || {};
  return (
    <section className={`panel p-5 transition-shadow duration-700 ${spotlight ? 'shadow-[0_0_0_2px_#5ab4d6,0_0_32px_rgba(90,180,214,0.45)]' : ''}`}>
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full" style={{ background: STATUS_COLORS[st] }} />
        <h2 className="text-[16px] font-medium">
          {STATUS_LABELS[st]}{health?.qualifier && <span className="text-ink-300">, {health.qualifier}</span>}
        </h2>
        <span className="ml-auto font-mono text-[11px] text-ink-400">{timeAgo(health?.updated_at)}</span>
      </div>
      {health?.summary && <p className="mt-3 text-ink-300"><Cite text={health.summary} sources={health.sources} /></p>}
      {health?.top_action?.text && (
        <button onClick={() => health.top_action.change_id && select(health.top_action.change_id)}
          className="mt-4 w-full rounded-lg border border-amber/30 bg-amber/[0.06] px-3 py-2 text-left transition-colors hover:bg-amber/[0.12]">
          <span className="text-[12px] text-amber">Do this first</span>
          <span className="block text-ink-50">{health.top_action.text}</span>
        </button>
      )}
      <div className="mt-3 font-mono text-[12px] tabular-nums text-ink-400">
        {plural(c.high_threats ?? 0, 'high threat')} · {plural(c.high_opps ?? 0, 'high opportunity', 'high opportunities')} · {c.total ?? count} tracked
      </div>
      {refresh.running && refresh.mode === 'full' && refresh.line && <p className="mt-2 font-mono text-[12px] text-ink-400">{refresh.line}</p>}
    </section>
  );
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
