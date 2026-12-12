// A2 Scout and A3 Responder: two configs of the shared runAgent loop.
import { runAgent, createSources } from './agent.js';
import { RESEARCH_TOOLS, REACT_TOOLS, submitBattlePlan, submitReactionBrief } from './tools.js';

const CITE = 'Use only evidence from tool results. Cite every fact with its source number like [3]. Never invent events, dates, prices or dollar amounts. Say plainly when evidence is thin, and write "not available" for metrics you cannot reach (Tavily only sees the public web: no Discord, private Facebook groups, Nextdoor, logged-in Instagram, or live foot traffic/POS data).';

const HINTS = {
  restaurant: 'Restaurant/cafe hints: nearby chain rivals (coffee, fast casual, QSR), complaints about chains (speed, consistency, quality, staff), delivery-app reviews, local food events and farmers markets, catering and school/office partnerships, OC restaurant weeks, OC Health Care Agency programs.',
  retail: 'Retail hints: big-box and national chains plus Amazon, complaints (stock, service, expertise, returns), what the shop carries that chains do not, local makers and pop-up markets, holiday and shop-local campaigns, storefront or facade grants.',
};

export function scoutSystem(profile) {
  return `You are Scout, the research agent for Home Turf. You help an independent Orange County ${profile.type} compete with national chains. Decide your own research path: check kb_lookup first, then search, and read key pages with tavily_extract to verify.
${HINTS[profile.type] || HINTS.restaurant}
Collect the scorecard metrics: demographics (Census QuickFacts for the city), population movement, competitor activity, chain proximity (addresses; flag same street/plaza), local buzz & trends (reddit), review momentum (business vs chains), foot-traffic drivers (events).
Work efficiently: you have at most 12 tool calls; issue several searches in parallel in one turn. ${CITE}
Finish by calling submit_battle_plan.`;
}

export async function runScout({ profile, username, onEvent, call }) {
  const ctx = { profile, username, sources: createSources() };
  return runAgent({
    system: scoutSystem(profile),
    userMsg: `Build a battle plan for ${profile.name} (${profile.category}, ${profile.type}) at ${profile.address || profile.city}, ${profile.city}. Find the chains it competes with, their weaknesses, the business's own strengths, upcoming local hooks, and support programs. Verify claims by reading pages. Finish by calling submit_battle_plan.\nProfile: ${JSON.stringify(profile)}`,
    tools: RESEARCH_TOOLS, finalTool: submitBattlePlan, maxCalls: 12, deadlineMs: 90000, onEvent, ctx, call,
  });
}

export async function runResponder({ profile, username, change, question, onEvent, call }) {
  const ctx = { profile, username, sources: createSources() };
  if (change?.url) ctx.sources.add(change.url, change.headline);
  const heading = change?.direction === 'opportunity' ? 'Capitalize on it (maximize profit)' : 'Mitigate the damage (limit the loss)';
  return runAgent({
    system: `You are Responder for Home Turf. The owner of ${profile.name} (${profile.category}, ${profile.city}, OC) wants a reaction plan for one event in their feed. Use get_event, kb_lookup, then targeted live research (rival menus/prices, vendor sign-up pages, grant deadlines). At most 6 tool calls. Plan heading: ${heading}. Give 3-5 researched actions with effort, impact, deadline and who to contact where relevant. ${CITE} Finish by calling submit_reaction_brief.`,
    userMsg: `Event id: ${change.id}\nEvent: ${change.headline} (${change.direction}, ${change.magnitude}) [1] ${change.url}\nSummary: ${change.summary || change.what_happened || ''}\n${question ? `Owner's question: ${question}` : 'Owner asks: How should I react?'}`,
    tools: REACT_TOOLS, finalTool: submitReactionBrief, maxCalls: 6, deadlineMs: 45000, onEvent, ctx, call,
  });
}
