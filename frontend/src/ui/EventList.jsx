import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useTurfStore } from '../state/useTurfStore.js';
import { MAG_LABELS } from '../lib/palette.js';
import { fmtDate } from '../lib/api.js';

// Same order as the API (impact first). Hovering a row lights its pin; clicking flies to it.
export default function EventList() {
  const changes = useTurfStore((s) => s.changes);
  const selectedId = useTurfStore((s) => s.selectedId);
  const hoveredId = useTurfStore((s) => s.hoveredId);
  const { select, hover } = useTurfStore.getState();
  if (!changes.length) return null;

  return (
    <section className="panel flex min-h-0 flex-1 flex-col">
      <h2 className="px-5 pb-2 pt-4 text-[13px] text-ink-400">What's happening <span className="text-ink-400/80">· highest priority first</span></h2>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {changes.map((c) => {
          const threat = c.direction === 'threat';
          const Arrow = threat ? ArrowDownRight : ArrowUpRight;
          const active = c.id === selectedId;
          return (
            <li key={c.id}>
              <button
                onClick={() => select(c.id)}
                onMouseEnter={() => hover(c.id)}
                onMouseLeave={() => hover(null)}
                className={`grid h-11 w-full grid-cols-[16px_40px_1fr_auto] items-center gap-2 rounded-lg px-3 text-left transition-colors ${
                  active ? 'bg-ink-800 ring-1 ring-white/10' : hoveredId === c.id ? 'bg-ink-800/60' : 'hover:bg-ink-800/60'
                }`}
              >
                <Arrow size={16} strokeWidth={1.5} className={threat ? 'text-threat' : 'text-opp'} aria-label={threat ? 'Threat' : 'Opportunity'} />
                <MagBadge mag={c.magnitude} threat={threat} />
                <span className={`truncate ${c.magnitude === 'low' ? 'text-ink-300' : 'text-ink-50'}`}>{c.headline}</span>
                <span className="flex items-center gap-2 font-mono text-[11px] text-ink-400">
                  {c.is_new && <span className="text-amber">New</span>}
                  {fmtDate(c.published || c.created_at)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Spec: High solid, Medium tinted, Low outline.
export function MagBadge({ mag, threat }) {
  const tone = threat ? 'threat' : 'opp';
  const cls = {
    high: threat ? 'bg-threat text-ink-950' : 'bg-opp text-ink-950',
    medium: threat ? 'bg-threat/15 text-threat' : 'bg-opp/15 text-opp',
    low: threat ? 'border border-threat/40 text-threat/80' : 'border border-opp/40 text-opp/80',
  }[mag] || '';
  return <span data-tone={tone} className={`inline-flex h-5 items-center justify-center rounded px-1.5 font-mono text-[10px] font-medium ${cls}`}>{MAG_LABELS[mag]}</span>;
}
