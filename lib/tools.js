// Tool registry (SPEC 2c): schema + handler for each tool the agents may call.
import * as tavily from './tavily.js';
import * as store from './store.js';
import { trim } from './agent.js';

const S = { type: 'string' };
const NUMS = { type: 'array', items: { type: 'integer' }, description: 'Source numbers [n] backing this item' };
const LEVEL = { type: 'string', enum: ['low', 'med', 'high'] };

export const tavilySearch = {
  name: 'tavily_search',
  description: 'Search the public web with Tavily. Returns numbered sources with snippets. Use topic "news" for recent news. Use include_domains ["reddit.com"] for local buzz.',
  input_schema: {
    type: 'object',
    properties: {
      query: S,
      topic: { type: 'string', enum: ['general', 'news'] },
      time_range: { type: 'string', enum: ['day', 'week', 'month', 'year'] },
      max_results: { type: 'integer', minimum: 1, maximum: 8 },
      include_domains: { type: 'array', items: S },
    },
    required: ['query'],
  },
  label: (i) => `Searching: ${i.query}`,
  async handler(input, ctx) {
    if (!input.query || typeof input.query !== 'string') return { error: 'query is required' };
    const results = await tavily.search({ ...input, max_results: Math.min(input.max_results || 5, 8) });
    const data = results.map((r) => ({ n: ctx.sources.add(r.url, r.title), title: r.title, url: r.url, published: r.published_date, snippet: trim(r.content, 600) }));
    return { data, summary: `${data.length} results` };
  },
};

export const tavilyExtract = {
  name: 'tavily_extract',
  description: 'Read the full text of up to 3 pages. Only URLs that appeared in earlier results are allowed.',
  input_schema: { type: 'object', properties: { urls: { type: 'array', items: S, maxItems: 3 } }, required: ['urls'] },
  label: (i) => `Reading: ${(i.urls || []).join(', ')}`,
  async handler(input, ctx) {
    const urls = Array.isArray(input.urls) ? input.urls.filter((u) => typeof u === 'string') : [];
    if (!urls.length) return { error: 'urls is required' };
    const allowed = urls.filter((u) => ctx.sources.has(u)).slice(0, 3);
    if (!allowed.length) return { error: 'Only URLs from earlier search results can be extracted.' };
    const { results, failed } = await tavily.extract(allowed);
    const data = results.map((r) => ({ n: ctx.sources.add(r.url), url: r.url, text: trim(r.raw_content, 3000) }));
    for (const f of failed) data.push({ url: f.url, error: f.error || 'extract failed (site may block it); use the search snippet instead' });
    return { data, summary: `read ${results.length} page(s)${failed.length ? `, ${failed.length} failed` : ''}` };
  },
};

export const kbLookup = {
  name: 'kb_lookup',
  description: 'Look up the shared daily knowledge base (chain moves, local events, programs, competitor openings/closings, local buzz, regulations, demographics) for an industry. Check this before live searches.',
  input_schema: {
    type: 'object',
    properties: {
      industry: { type: 'string', enum: ['restaurant', 'retail'] },
      city: S,
      topics: { type: 'array', items: S },
    },
    required: ['industry'],
  },
  label: (i) => `Checking knowledge base: ${i.industry}${i.city ? `, ${i.city}` : ''}`,
  async handler(input, ctx) {
    const kb = (await store.get(`kb:${input.industry}`)) || { entries: [] };
    let entries = kb.entries || [];
    if (Array.isArray(input.topics) && input.topics.length) entries = entries.filter((e) => input.topics.includes(e.topic));
    if (input.city) {
      const c = input.city.toLowerCase();
      entries = [...entries].sort((a, b) => ((b.city || '').toLowerCase() === c) - ((a.city || '').toLowerCase() === c));
    }
    const data = entries.slice(0, 15).map((e) => ({ n: ctx.sources.add(e.url, e.title), topic: e.topic, city: e.city, title: e.title, summary: trim(e.summary, 400), published: e.published }));
    return { data, summary: `${data.length} KB entries` };
  },
};

export const getProfile = {
  name: 'get_profile',
  description: 'Get the confirmed business profile (name, city, type, category, address, rating).',
  input_schema: { type: 'object', properties: {} },
  label: () => 'Reading business profile',
  async handler(_i, ctx) { return { data: ctx.profile || null, summary: ctx.profile?.name || 'no profile' }; },
};

export const getEvent = {
  name: 'get_event',
  description: 'Get the full details of one change/event from the owner\'s feed.',
  input_schema: { type: 'object', properties: { change_id: S }, required: ['change_id'] },
  label: (i) => `Reading event ${i.change_id}`,
  async handler(input, ctx) {
    const changes = (await store.get(`changes:${ctx.username}`)) || [];
    const c = changes.find((x) => x.id === input.change_id);
    if (!c) return { error: 'event not found' };
    const n = ctx.sources.add(c.url, c.headline);
    return { data: { ...c, source_n: n }, summary: c.headline };
  },
};

export const submitBattlePlan = {
  name: 'submit_battle_plan',
  description: 'Submit the final battle plan. Every item must cite source numbers. Say "not available" rather than guessing.',
  input_schema: {
    type: 'object',
    properties: {
      headline: { type: 'string', description: "The owner's single best angle against the chains, with [n] citations" },
      scorecard: {
        type: 'array', description: 'MVP metrics: demographics, population movement, competitor activity, chain proximity, local buzz & trends, review momentum, foot-traffic drivers',
        items: { type: 'object', properties: { metric: S, value: S, trend: { type: 'string', enum: ['up', 'flat', 'down', 'unknown'] }, confidence: LEVEL, available: { type: 'boolean' }, sources: NUMS }, required: ['metric', 'value', 'available', 'sources'] },
      },
      chains: { type: 'array', items: { type: 'object', properties: { name: S, location: S, positioning: S, sources: NUMS }, required: ['name', 'sources'] } },
      weaknesses: { type: 'array', items: { type: 'object', properties: { theme: S, detail: S, sources: NUMS }, required: ['theme', 'detail', 'sources'] } },
      edge: { type: 'array', items: { type: 'object', properties: { strength: S, detail: S, sources: NUMS }, required: ['strength', 'detail', 'sources'] } },
      moves: { type: 'array', items: { type: 'object', properties: { action: S, why: S, effort: LEVEL, deadline: S, sources: NUMS }, required: ['action', 'why', 'effort', 'sources'] } },
      programs: { type: 'array', items: { type: 'object', properties: { name: S, contact: S, detail: S, sources: NUMS }, required: ['name', 'detail', 'sources'] } },
      social_posts: { type: 'array', items: S },
      evidence_note: { type: 'string', description: 'Where evidence was thin or unreachable' },
    },
    required: ['headline', 'scorecard', 'chains', 'weaknesses', 'edge', 'moves', 'programs'],
  },
};

export const submitReactionBrief = {
  name: 'submit_reaction_brief',
  description: 'Submit the final reaction brief for this event. Cite source numbers for every fact.',
  input_schema: {
    type: 'object',
    properties: {
      what_changed: { type: 'string', description: 'What changed and how sure we are, with [n]' },
      confidence: LEVEL,
      impact: { type: 'string', description: 'Likely impact on this business; confirm or correct the label, with [n]' },
      direction: { type: 'string', enum: ['opportunity', 'threat'] },
      magnitude: { type: 'string', enum: ['high', 'medium', 'low'] },
      actions: {
        type: 'array', minItems: 3, maxItems: 5,
        items: { type: 'object', properties: { text: S, effort: LEVEL, impact: LEVEL, deadline: S, contact: S, sources: NUMS }, required: ['text', 'effort', 'impact', 'sources'] },
      },
      outcome: { type: 'string', description: 'Expected upside (opportunity) or damage limited (threat)' },
      social_post: S,
    },
    required: ['what_changed', 'confidence', 'impact', 'direction', 'magnitude', 'actions', 'outcome'],
  },
};

export const RESEARCH_TOOLS = [tavilySearch, tavilyExtract, kbLookup, getProfile];
export const REACT_TOOLS = [getEvent, kbLookup, tavilySearch, tavilyExtract];
