// Collector (SPEC 2c): query planner + parallel Tavily searches + URL dedupe. Used by P2/P3/P4.
import * as tavily from './tavily.js';
import { industry } from './industries.js';

export const TOPICS = ['competitors', 'chains', 'buzz', 'reviews', 'events', 'programs'];

export function planQueries(profile, { now = new Date() } = {}) {
  const city = profile.city || 'Orange County';
  const cat = profile.category || (profile.type === 'retail' ? 'shop' : 'restaurant');
  const ind = industry(profile.type);
  const chains = (profile.chains?.length ? profile.chains : ind.chains).slice(0, 3).join(' OR ');
  const month = now.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'America/Los_Angeles' });
  const cityShort = city.replace(/,.*$/, '');
  return {
    competitors: { label: `Searching new ${cat} openings and closings in ${cityShort}…`, query: `${cityShort} CA new ${cat} opening OR closing`, topic: 'news' },
    chains: { label: `Checking chain news (${chains})…`, query: `${chains} ${cityShort} Orange County`, topic: 'news' },
    buzz: { label: `Reading Reddit buzz for ${cityShort}…`, query: `${cityShort} ${cat} recommendations`, include_domains: ['reddit.com'] },
    reviews: { label: `Checking reviews of ${profile.name}…`, query: `"${profile.name}" ${cityShort} reviews` },
    events: { label: `Looking for local events in ${cityShort}…`, query: `${cityShort} Orange County events farmers market festival ${month}` },
    programs: { label: 'Checking programs, grants and regulations…', query: `Orange County California small business ${profile.type === 'retail' ? 'retail' : 'restaurant'} grant OR new law ${now.getFullYear()}`, topic: 'news' },
  };
}

// Pick topics for this run. Light mode rotates 2 topics per run so all 6 are covered every 3 runs.
export function pickTopics(mode, rotation = 0) {
  if (mode !== 'auto') return [...TOPICS];
  const i = (rotation * 2) % TOPICS.length;
  return [TOPICS[i], TOPICS[(i + 1) % TOPICS.length]];
}

export function dedupe(items, seenUrls = new Set()) {
  const seen = new Set(seenUrls);
  const out = [];
  for (const it of items) {
    if (!it?.url || seen.has(it.url)) continue;
    seen.add(it.url);
    out.push(it);
  }
  return out;
}

/**
 * collect(profile, { mode: 'auto'|'full', rotation, firstRun, seenUrls, onEvent, search })
 * Returns { items, searches, errors }.
 */
export async function collect(profile, { mode = 'full', rotation = 0, firstRun = false, seenUrls = new Set(), onEvent = () => {}, search = tavily.search, now } = {}) {
  const plan = planQueries(profile, { now });
  const topics = pickTopics(mode, rotation);
  const light = mode === 'auto';
  const errors = [];
  const batches = await Promise.all(topics.map(async (t) => {
    const q = plan[t];
    onEvent({ type: 'step', text: q.label });
    try {
      const res = await search({
        query: q.query, topic: q.topic, include_domains: q.include_domains,
        search_depth: light ? 'basic' : 'advanced',
        time_range: light ? 'day' : (firstRun ? 'month' : 'week'),
        max_results: light ? 4 : 5,
      });
      return res.map((r) => ({ ...r, topic: t }));
    } catch (e) {
      if (e.name === 'ConfigError') throw e; // missing key: one clear error, not six
      errors.push(`${t}: ${e.message}`);
      onEvent({ type: 'error', message: `Search failed (${t}): ${e.message}` });
      return [];
    }
  }));
  return { items: dedupe(batches.flat(), seenUrls), searches: topics.length, errors };
}
