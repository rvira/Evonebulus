import { useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { useTurfStore } from '../state/useTurfStore.js';

// ?demo only: caption / title card driven by the demo script, plus the Demo play/pause pill.
export default function DemoCaption() {
  const caption = useTurfStore((s) => s.demoCaption);
  const paused = useTurfStore((s) => s.demoPaused);
  const detailOpen = useTurfStore((s) => !!s.selectedId);
  const last = useRef(null);
  if (caption) last.current = caption;
  const shown = caption || last.current;
  const card = shown?.card;

  return (
    <>
      <button
        data-demo-pill
        onClick={(e) => { useTurfStore.setState((s) => ({ demoPaused: !s.demoPaused })); e.currentTarget.blur(); }}
        className="pointer-events-auto absolute left-1/2 top-3.5 inline-flex h-7 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/[0.08] bg-ink-900/90 px-3 font-mono text-[11px] text-ink-300 backdrop-blur transition-colors hover:text-ink-50"
      >
        {paused ? <Pause size={12} strokeWidth={1.5} className="text-amber" /> : <Play size={12} strokeWidth={1.5} className="text-[#5ab4d6]" />}
        <span className="font-medium text-ink-50">Demo</span>
        <span>{paused ? 'Paused · press Space to resume' : 'Playing · Space to pause'}</span>
      </button>

      {shown && card && (
        <div className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-700 ${caption ? 'opacity-100' : 'opacity-0'}`}>
          <div className="max-w-[780px] rounded-2xl border border-white/[0.08] bg-ink-950/70 px-10 py-8 text-center backdrop-blur-md">
            <div className="text-[34px] font-medium leading-tight text-ink-50">{shown.title}</div>
            <div className="mt-3 text-[16px] leading-relaxed text-ink-300">{shown.text}</div>
            <div className="mx-auto mt-5 h-px w-16 bg-[#5ab4d6]" />
          </div>
        </div>
      )}

      {shown && !card && (
        <div className={`pointer-events-none absolute bottom-16 left-[396px] flex justify-center transition-opacity duration-500 max-lg:left-4 ${detailOpen ? 'right-[416px] max-lg:right-4' : 'right-4'} ${caption ? 'opacity-100' : 'opacity-0'}`}>
          <div className="max-w-[560px] rounded-xl border border-white/[0.08] border-l-[#5ab4d6] bg-ink-900/90 px-5 py-3 text-center text-[15px] leading-snug text-ink-50 backdrop-blur">
            {shown.text}
          </div>
        </div>
      )}
    </>
  );
}
