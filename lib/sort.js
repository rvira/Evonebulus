// Impact sort (SPEC 2b): High > Medium > Low; Threat before Opportunity; then newest.
const MAG = { high: 0, medium: 1, low: 2 };
const DIR = { threat: 0, opportunity: 1 };

function dateOf(c) {
  const t = Date.parse(c.published || c.created_at || '');
  return Number.isNaN(t) ? 0 : t;
}

export function compareChanges(a, b) {
  const m = (MAG[a.magnitude] ?? 3) - (MAG[b.magnitude] ?? 3);
  if (m) return m;
  const d = (DIR[a.direction] ?? 2) - (DIR[b.direction] ?? 2);
  if (d) return d;
  return dateOf(b) - dateOf(a);
}

export function sortChanges(changes) {
  return [...(Array.isArray(changes) ? changes : [])].sort(compareChanges);
}

// Drop changes older than maxAgeDays (by created_at), default 90 days.
export function pruneOld(changes, now = Date.now(), maxAgeDays = 90) {
  const cutoff = now - maxAgeDays * 864e5;
  return (changes || []).filter((c) => {
    const t = Date.parse(c.created_at || '');
    return Number.isNaN(t) || t >= cutoff;
  });
}

export function countHealth(changes) {
  const list = changes || [];
  return {
    high_threats: list.filter((c) => c.direction === 'threat' && c.magnitude === 'high').length,
    high_opps: list.filter((c) => c.direction === 'opportunity' && c.magnitude === 'high').length,
    total: list.length,
  };
}
