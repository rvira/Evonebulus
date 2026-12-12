// Shared tool-use loop (SPEC 2c/3). A2 Scout and A3 Responder are configs of runAgent.
import { callClaude } from './claude.js';

export const TRIM = 3000;

export function trim(s, n = TRIM) {
  s = String(s ?? '');
  return s.length > n ? s.slice(0, n) + '…[trimmed]' : s;
}

// Numbered source list shared by all tool calls of one run.
export function createSources() {
  const list = [];
  const byUrl = new Map();
  return {
    list,
    add(url, title = '') {
      if (!url) return null;
      if (byUrl.has(url)) return byUrl.get(url);
      const n = list.length + 1;
      list.push({ n, title: title || url, url });
      byUrl.set(url, n);
      return n;
    },
    has(url) { return byUrl.has(url); },
  };
}

/**
 * runAgent({ system, userMsg, tools, finalTool, maxCalls, deadlineMs, onEvent, ctx, call })
 * tools: [{ name, description, input_schema, handler(input, ctx) -> any, label?(input) }]
 * finalTool: { name, description, input_schema }
 * Returns { result, sources, calls }.
 */
export async function runAgent({ system, userMsg, tools, finalTool, maxCalls = 12, deadlineMs = 90000, onEvent = () => {}, ctx = {}, call = callClaude, model }) {
  const start = Date.now();
  ctx.sources = ctx.sources || createSources();
  const byName = new Map(tools.map((t) => [t.name, t]));
  const toolDefs = [...tools, finalTool].map(({ name, description, input_schema }) => ({ name, description, input_schema }));
  const messages = [{ role: 'user', content: userMsg }];
  let calls = 0;

  for (let turn = 0; turn < maxCalls + 3; turn++) {
    const nearDeadline = Date.now() - start > deadlineMs - 25000;
    const force = calls >= maxCalls || nearDeadline;
    const tool_choice = force ? { type: 'tool', name: finalTool.name } : { type: 'any' };
    if (force) onEvent({ type: 'step', text: 'Writing the final answer…' });

    const resp = await call({ model, system, messages, tools: toolDefs, tool_choice, max_tokens: 8192 });
    const content = resp.content || [];
    for (const b of content) if (b.type === 'text' && b.text.trim()) onEvent({ type: 'thought', text: b.text.trim() });

    const uses = content.filter((b) => b.type === 'tool_use');
    const final = uses.find((b) => b.name === finalTool.name);
    if (final) return { result: final.input, sources: ctx.sources.list, calls };
    if (!uses.length) {
      messages.push({ role: 'assistant', content });
      messages.push({ role: 'user', content: `Continue. Use tools, and finish by calling ${finalTool.name}.` });
      continue;
    }

    messages.push({ role: 'assistant', content });
    const results = await Promise.all(uses.map(async (u) => {
      const tool = byName.get(u.name);
      calls++;
      const label = tool?.label ? tool.label(u.input) : `${u.name}`;
      onEvent({ type: 'tool_call', name: u.name, label, input: u.input });
      let out;
      if (!tool) out = { error: `Unknown tool ${u.name}` };
      else if (calls > maxCalls) out = { error: `Tool budget exhausted. Call ${finalTool.name} now.` };
      else {
        try { out = await tool.handler(u.input || {}, ctx); }
        catch (e) { out = { error: e.message || String(e) }; }
      }
      const summary = out?.error ? `Error: ${out.error}` : (out?.summary || 'done');
      onEvent({ type: 'tool_result', name: u.name, summary });
      const payload = out?.data !== undefined ? out.data : out;
      return { type: 'tool_result', tool_use_id: u.id, content: trim(JSON.stringify(payload), TRIM * 3), is_error: !!out?.error };
    }));
    const remaining = maxCalls - calls;
    results.push({ type: 'text', text: remaining <= 0 ? `Budget used. Call ${finalTool.name} now.` : `${remaining} tool calls left.` });
    messages.push({ role: 'user', content: results });
  }
  throw new Error('Agent did not finish');
}
