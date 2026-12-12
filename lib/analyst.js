// A1 Analyst (SPEC 2c): one forced-tool Claude call that classifies new items, writes
// actions, and rewrites the Business health panel.
import { createHash } from 'node:crypto';
import { callForcedTool, MODEL } from './claude.js';
import { countHealth } from './sort.js';

const S = { type: 'string' };
const LEVEL = { type: 'string', enum: ['low', 'med', 'high'] };
export const CHANGE_TYPES = ['competitor_opening', 'competitor_closing', 'chain_move', 'local_event', 'program', 'regulation', 'local_buzz', 'review_shift'];
export const STATUSES = ['strong', 'stable', 'under_pressure', 'at_risk'];

export const submitAssessment = {
  name: 'submit_assessment',
  description: 'Submit classified changes (only relevant items) and the updated Business health panel.',
  input_schema: {
    type: 'object',
    properties: {
      changes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'integer', description: 'The [n] number of the new item this change is based on' },
            type: { type: 'string', enum: CHANGE_TYPES },
            headline: { type: 'string', description: 'Max ~70 chars' },
            summary: S,
            published: { type: 'string', description: 'YYYY-MM-DD if known' },
            direction: { type: 'string', enum: ['opportunity', 'threat'] },
            magnitude: { type: 'string', enum: ['high', 'medium', 'low'] },
            confidence: LEVEL,
            rationale: { type: 'string', description: 'Why it matters to this business; name the other side if mixed' },
            what_happened: { type: 'string', description: '2-3 sentences citing [1] (the item itself)' },
            actions: {
              type: 'array', minItems: 2, maxItems: 3,
              items: { type: 'object', properties: { text: S, effort: LEVEL, impact: LEVEL, deadline: S }, required: ['text', 'effort', 'impact'] },
            },
            outcome: { type: 'string', description: 'Expected upside (opportunity) or damage limited (threat), one line' },
          },
          required: ['item', 'type', 'headline', 'direction', 'magnitude', 'confidence', 'rationale', 'what_happened', 'actions', 'outcome'],
        },
      },
      health: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: STATUSES },
          qualifier: S,
          summary: { type: 'string', description: '2-3 sentences: biggest threat, biggest opportunity, comparison with nearby chains. Cite with [n] = numbers from the health source list.' },
          top_action: { type: 'object', properties: { text: S, ref: { type: 'string', description: 'Either "item:<n>" for a new item or an existing change id' } }, required: ['text'] },
          source_refs: { type: 'array', items: S, description: 'Ordered refs for the summary citations: "item:<n>" or existing change ids. [1] = first ref.' },
        },
        required: ['status', 'summary', 'top_action'],
      },
    },
    required: ['changes', 'health'],
  },
};

export const RUBRIC = `Classify each item on two axes.
Direction: opportunity (estimated positive impact) or threat (estimated negative). Pick the dominant one; if mixed, name the other side in the rationale.
Magnitude: high = directly hits this business's core customers or revenue soon (same-category rival within ~1 mile, a rule that changes costs/operations, a large event next door). medium = real but indirect, further away or further off. low = worth knowing, little expected effect.
Confidence: high = official source or several sources; med = one solid news source; low = one Reddit thread or rumour.
Drop items that are irrelevant to this business, outside Orange County (unless statewide rules), or duplicates of existing events.
Write 2-3 concrete actions per change ("Capitalize on it" for opportunities, maximizing profit; "Mitigate the damage" for threats, limiting loss), each with effort, impact and a deadline when relevant.
Health status rubric: any unanswered HIGH threat means at best "stable" with an "under pressure" qualifier; two or more HIGH threats means "under_pressure" or worse. You may adjust, but explain why in the summary.
Use only the evidence given. Never invent events, dates or dollar amounts.`;

export function changeId(url) {
  return 'chg_' + createHash('sha1').update(String(url)).digest('hex').slice(0, 12);
}

function fmtItems(items) {
  return items.map((it, i) => `[${i + 1}] (${it.topic || 'web'}) ${it.title}\nURL: ${it.url}\n${it.published_date ? `Published: ${it.published_date}\n` : ''}${String(it.content || '').slice(0, 700)}`).join('\n\n');
}

function fmtExisting(changes) {
  return changes.slice(0, 25).map((c) => `${c.id}: ${c.direction}/${c.magnitude} ${c.headline} (${c.published || c.created_at?.slice(0, 10) || ''})`).join('\n') || '(none)';
}

/** Pure mapping from the Claude tool output to stored change + health objects. */
export function buildResult({ out, items, existing, username, now = new Date() }) {
  const created_at = now.toISOString();
  const existingIds = new Set(existing.map((c) => c.id));
  const newChanges = [];
  const itemToId = {};
  for (const c of out.changes || []) {
    const it = items[(c.item || 0) - 1];
    if (!it) continue;
    const id = changeId(it.url);
    if (existingIds.has(id) || itemToId[c.item]) continue;
    itemToId[c.item] = id;
    newChanges.push({
      id, username,
      type: CHANGE_TYPES.includes(c.type) ? c.type : 'local_buzz',
      headline: c.headline, summary: c.summary || '', url: it.url,
      published: c.published || (it.published_date ? String(it.published_date).slice(0, 10) : created_at.slice(0, 10)),
      direction: c.direction === 'opportunity' ? 'opportunity' : 'threat',
      magnitude: ['high', 'medium', 'low'].includes(c.magnitude) ? c.magnitude : 'low',
      confidence: c.confidence || 'low',
      rationale: c.rationale, what_happened: c.what_happened,
      actions: (c.actions || []).slice(0, 3), outcome: c.outcome || '',
      sources: [{ n: 1, title: it.title || it.url, url: it.url }],
      created_at,
    });
  }
  const all = [...newChanges, ...existing];
  const byId = new Map(all.map((c) => [c.id, c]));
  const resolve = (ref) => {
    if (!ref) return null;
    const m = /^item:(\d+)$/.exec(String(ref));
    return m ? itemToId[Number(m[1])] || null : (byId.has(ref) ? ref : null);
  };
  const h = out.health || {};
  const sources = [];
  for (const ref of h.source_refs || []) {
    const id = resolve(ref);
    const c = id && byId.get(id);
    if (c) sources.push({ n: sources.length + 1, title: c.headline, url: c.url });
  }
  const health = {
    status: STATUSES.includes(h.status) ? h.status : 'stable',
    qualifier: h.qualifier || '',
    summary: h.summary || '',
    top_action: { text: h.top_action?.text || '', change_id: resolve(h.top_action?.ref) },
    counts: countHealth(all),
    sources,
    updated_at: created_at,
  };
  return { newChanges, health };
}

export async function assess({ profile, items, existing = [], kbEntries = [], username, call, now }) {
  const system = `You are the Analyst for Home Turf, which helps independent Orange County retail stores and restaurants compete with national chains. ${RUBRIC}`;
  const user = `BUSINESS: ${JSON.stringify(profile)}

EXISTING EVENTS (id: label):
${fmtExisting(existing)}

KNOWLEDGE BASE CONTEXT:
${kbEntries.slice(0, 10).map((e) => `- (${e.topic}) ${e.title}: ${String(e.summary || '').slice(0, 200)}`).join('\n') || '(none)'}

NEW ITEMS:
${fmtItems(items)}

Classify the relevant new items and update the Business health panel (consider both new and existing events). Call submit_assessment.`;
  const out = await callForcedTool({ model: MODEL(), system, user, tool: submitAssessment, max_tokens: 12000, call });
  return buildResult({ out, items, existing, username, now });
}
