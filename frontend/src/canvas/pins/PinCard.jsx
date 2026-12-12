import { Html } from '@react-three/drei';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { MAG_LABELS } from '../../lib/palette.js';
import { fmtDate } from '../../lib/api.js';

// A 2D React label pinned into 3D space with drei <Html>. At most two exist at once
// (hovered + selected), so DOM cost stays flat no matter how many events there are.
export default function PinCard({ pin, change, selected = false }) {
  if (!change) return null;
  const threat = change.direction === 'threat';
  const Arrow = threat ? ArrowDownRight : ArrowUpRight;
  return (
    <Html
      position={[pin.position[0], pin.height + 0.45, pin.position[2]]}
      center
      zIndexRange={selected ? [30, 20] : [20, 10]}
      style={{ pointerEvents: 'none' }}
    >
      <div
        className={`w-max max-w-[240px] rounded-xl border bg-ink-900/90 px-3 py-2 backdrop-blur transition-opacity duration-150 ${
          selected ? 'border-white/20' : 'border-white/10'
        }`}
      >
        <div className={`flex items-center gap-1.5 font-mono text-[11px] ${threat ? 'text-threat' : 'text-opp'}`}>
          <Arrow size={14} strokeWidth={1.5} aria-hidden />
          <span>{threat ? 'Threat' : 'Opportunity'} · {MAG_LABELS[change.magnitude]}</span>
          <span className="ml-auto pl-2 text-ink-400">{fmtDate(change.published || change.created_at)}</span>
        </div>
        <div className="mt-1 text-[13px] leading-snug text-ink-50">{change.headline}</div>
      </div>
    </Html>
  );
}
