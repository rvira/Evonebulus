// Honesty note required by the spec's "say what we can't know" rule: only events that state
// an address have a real position; the rest are placed schematically.
export default function MapKey({ mapMode }) {
  return (
    <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 max-lg:hidden">
      <div className="flex items-center gap-4 whitespace-nowrap rounded-lg border border-white/[0.08] bg-ink-900/80 px-3 py-1.5 font-mono text-[11px] text-ink-400 backdrop-blur">
        <span className="flex items-center gap-1.5"><i className="size-1.5 rounded-full bg-threat" />Threat</span>
        <span className="flex items-center gap-1.5"><i className="size-1.5 rounded-full bg-opp" />Opportunity</span>
        {mapMode ? (
          <>
            <span>Size and glow = relevance score (0 to 1)</span>
            <span>Events with an address sit at it, others are illustrative</span>
          </>
        ) : (
          <>
            <span>Taller, closer = higher priority</span>
            <span>Schematic, not street positions</span>
          </>
        )}
      </div>
    </div>
  );
}
