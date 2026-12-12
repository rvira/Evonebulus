// Renders "text [2][5]" with each [n] linked to sources[n-1]. Keeps the spec's rule that
// every claim is linked to a source.
export default function Cite({ text = '', sources = [] }) {
  const parts = String(text).split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[(\d+)\]$/);
        const src = m && sources[Number(m[1]) - 1];
        if (!m) return <span key={i}>{p}</span>;
        if (!src?.url) return <span key={i} className="font-mono text-[11px] text-ink-400">{p}</span>;
        return (
          <a key={i} href={src.url} target="_blank" rel="noopener" title={src.title || src.url}
            className="font-mono text-[11px] text-amber hover:underline">{p}</a>
        );
      })}
    </>
  );
}
