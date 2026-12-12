// P1 Lookup: 1 Tavily search + Claude Haiku extraction of the business card.
import * as tavily from './tavily.js';
import { callForcedTool, FAST_MODEL } from './claude.js';

export const submitBusiness = {
  name: 'submit_business',
  description: 'Submit the business that best matches the owner input.',
  input_schema: {
    type: 'object',
    properties: {
      found: { type: 'boolean' },
      name: { type: 'string' }, type: { type: 'string', enum: ['retail', 'restaurant', 'other'] },
      category: { type: 'string', description: 'e.g. coffee, bakery, books, hardware' },
      address: { type: 'string' }, rating: { type: 'string', description: 'e.g. "4.6 (320 reviews, Yelp)" or ""' },
      source_url: { type: 'string' }, summary: { type: 'string', description: 'One line describing the business' },
      chains_nearby: { type: 'array', items: { type: 'string' }, description: 'National chains it likely competes with' },
    },
    required: ['found', 'name', 'type', 'category'],
  },
};

export async function lookupBusiness({ name, city, url }, { search = tavily.search, call } = {}) {
  const query = `"${name}" ${city} CA ${url ? url : ''} address reviews`.trim();
  const results = await search({ query, max_results: 6, search_depth: 'basic' });
  const out = await callForcedTool({
    model: FAST_MODEL(), tool: submitBusiness, call, max_tokens: 1024,
    system: 'Extract the business the owner described from search results. Use only the evidence. type is "restaurant" for restaurants, cafes, food and drink; "retail" for shops; otherwise "other".',
    user: `OWNER INPUT: name=${name}; city=${city}; link=${url || 'none'}\n\nRESULTS:\n${results.map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${String(r.content).slice(0, 500)}`).join('\n\n')}`,
  });
  return {
    candidate: {
      name: out.name || name, type: out.type || 'other', category: out.category || '', address: out.address || '',
      rating: out.rating || '', source_url: out.source_url || results[0]?.url || '', summary: out.summary || '',
      chains_nearby: out.chains_nearby || [], in_scope: out.type === 'retail' || out.type === 'restaurant', found: !!out.found,
    },
  };
}
