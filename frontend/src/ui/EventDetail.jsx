import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useTurfStore, selectChange } from '../state/useTurfStore.js';
import { TYPE_LABELS } from '../lib/palette.js';
import { fmtDate, streamNdjson } from '../lib/api.js';
import { MagBadge } from './EventList.jsx';
import Cite from './Cite.jsx';

export default function EventDetail() {
  const c = useTurfStore(selectChange);
  const select = useTurfStore((s) => s.select);
  const sample = useTurfStore((s) => s.sample);
  const [brief, setBrief] = useState(null); // { steps: [], result, sources, error, running }
  const abort = useRef(null);

  useEffect(() => { setBrief(null); abort.current?.abort(); }, [c?.id]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') select(c?.id); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [c?.id, select]);
  if (!c) return null;

  const threat = c.direction === 'threat';
  const research = async (question = '') => {
    abort.current?.abort();
    abort.current = new AbortController();
    setBrief({ steps: [], running: true });
    try {
      await streamNdjson(`/api/react?change_id=${encodeURIComponent(c.id)}&question=${encodeURIComponent(question)}`, (ev) => {
        if (ev.type === 'step' || ev.type === 'tool') setBrief((b) => ({ ...b, steps: [...b.steps, ev.text || ev.query || ev.name] }));
        if (ev.type === 'brief') setBrief((b) => ({ ...b, result: ev.brief, sources: ev.sources }));
        if (ev.type === 'error') setBrief((b) => ({ ...b, error: ev.message }));
      }, { signal: abort.current.signal });
    } catch (e) {
      if (e.name !== 'AbortError') setBrief((b) => ({ ...b, error: e.message }));
    }
    setBrief((b) => ({ ...b, running: false }));
  };

  return (
    <article className="panel flex max-h-full flex-col overflow-hidden">
      <header className="flex items-start gap-3 border-b border-white/[0.08] p-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-mono text-[11px] text-ink-400">
            <span className={threat ? 'text-threat' : 'text-opp'}>{threat ? 'Threat' : 'Opportunity'}</span>
            <MagBadge mag={c.magnitude} threat={threat} />
            <span>confidence {c.confidence || 'n/a'}</span>
            <span>· {fmtDate(c.published || c.created_at)}</span>
          </div>
          <h3 className="mt-2 text-[17px] font-medium leading-snug">{c.headline}</h3>
          <div className="mt-1 text-[12px] text-ink-400">
            {TYPE_LABELS[c.type] || c.type}
            {c.url && <> · <a className="text-ink-300 hover:text-ink-50" href={c.url} target="_blank" rel="noopener">Source</a></>}
          </div>
        </div>
        <button onClick={() => select(c.id)} aria-label="Close" className="rounded-lg p-1 text-ink-400 transition-colors hover:bg-ink-800 hover:text-ink-50">
          <X size={18} strokeWidth={1.5} />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        <p><span className="text-ink-400">What happened </span><Cite text={c.what_happened || c.summary} sources={c.sources} /></p>
        {c.rationale && <p><span className="text-ink-400">Why it matters to you </span><Cite text={c.rationale} sources={c.sources} /></p>}

        {!!c.actions?.length && (
          <section>
            <h4 className={`text-[13px] font-medium ${threat ? 'text-threat' : 'text-opp'}`}>{threat ? 'Mitigate the damage' : 'Capitalize on it'}</h4>
            <ol className="mt-2 space-y-2">
              {c.actions.map((a, i) => (
                <li key={i} className="grid grid-cols-[20px_1fr] gap-2">
                  <span className="font-mono text-[12px] text-ink-400">{i + 1}</span>
                  <div>
                    <div>{a.text}</div>
                    <div className="font-mono text-[11px] text-ink-400">
                      Effort {a.effort || '?'} · Impact {a.impact || '?'}{a.deadline && ` · by ${fmtDate(a.deadline)}`}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            {c.outcome && <p className="mt-3 text-ink-300">{threat ? 'Damage limited' : 'Expected upside'}: <Cite text={c.outcome} sources={c.sources} /></p>}
          </section>
        )}

        {brief && <Brief brief={brief} threat={threat} />}
      </div>

      <footer className="space-y-2 border-t border-white/[0.08] p-4">
        <button disabled={sample || brief?.running} onClick={() => research('')}
          className="h-9 w-full rounded-lg bg-ink-50 text-[13px] font-medium text-ink-950 transition-colors hover:bg-white disabled:opacity-50">
          {brief?.running ? 'Researching…' : 'Dig deeper: research a full plan'}
        </button>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const q = e.currentTarget.q.value.trim(); if (q) research(q); }}>
          <input name="q" placeholder="Ask about this event" disabled={sample}
            className="h-9 min-w-0 flex-1 rounded-lg border border-white/[0.08] bg-ink-800 px-3 text-[13px] placeholder:text-ink-400 focus:border-white/20 focus:outline-none" />
          <button disabled={sample} className="h-9 rounded-lg border border-white/[0.08] px-3 text-[13px] text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-50">Ask</button>
        </form>
      </footer>
    </article>
  );
}

function Brief({ brief, threat }) {
  const r = brief.result;
  return (
    <section className="rounded-xl border border-white/[0.08] bg-ink-900 p-4">
      {!!brief.steps.length && (
        <ul className="space-y-1 font-mono text-[11px] text-ink-400">
          {brief.steps.slice(-6).map((s, i) => <li key={i} className="truncate">{s}</li>)}
        </ul>
      )}
      {brief.error && <p className="mt-2 text-threat">{brief.error}</p>}
      {r && (
        <div className="mt-3 space-y-3">
          <p><span className="text-ink-400">What changed </span><Cite text={r.what_changed} sources={brief.sources} /></p>
          <p><span className="text-ink-400">Likely impact </span><Cite text={r.impact} sources={brief.sources} /></p>
          {!!r.actions?.length && (
            <ol className="space-y-2">
              {r.actions.map((a, i) => (
                <li key={i}>
                  <Cite text={a.text} sources={brief.sources} />
                  <div className="font-mono text-[11px] text-ink-400">Effort {a.effort} · Impact {a.impact}{a.deadline && ` · by ${a.deadline}`}{a.contact && ` · ${a.contact}`}</div>
                </li>
              ))}
            </ol>
          )}
          {r.outcome && <p className="text-ink-300">{threat ? 'Damage limited' : 'Expected upside'}: <Cite text={r.outcome} sources={brief.sources} /></p>}
          {!!brief.sources?.length && (
            <ol className="list-decimal space-y-1 pl-5 text-[12px] text-ink-400">
              {brief.sources.map((s, i) => <li key={i}><a className="hover:text-ink-50" href={s.url} target="_blank" rel="noopener">{s.title || s.url}</a></li>)}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
