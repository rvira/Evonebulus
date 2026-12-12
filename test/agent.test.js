import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAgent, createSources, trim } from '../lib/agent.js';

const finalTool = { name: 'submit', description: 'd', input_schema: { type: 'object', properties: {} } };
const echoTool = {
  name: 'search', description: 'd', input_schema: { type: 'object', properties: {} },
  async handler(input, ctx) { const n = ctx.sources.add(`https://x.com/${input.q}`, input.q); return { data: [{ n }], summary: '1 result' }; },
};

test('createSources numbers URLs once', () => {
  const s = createSources();
  assert.equal(s.add('u1'), 1);
  assert.equal(s.add('u2'), 2);
  assert.equal(s.add('u1'), 1);
  assert.equal(s.add(''), null);
  assert.equal(s.list.length, 2);
});

test('trim caps long strings', () => {
  assert.equal(trim('abc', 10), 'abc');
  assert.ok(trim('x'.repeat(50), 10).startsWith('x'.repeat(10)));
  assert.equal(trim(null), '');
});

test('runAgent runs tools in parallel then returns the final tool input', async () => {
  const events = [];
  let turn = 0;
  const call = async ({ tool_choice }) => {
    turn++;
    if (turn === 1) {
      assert.equal(tool_choice.type, 'any');
      return { content: [{ type: 'text', text: 'thinking' }, { type: 'tool_use', id: 't1', name: 'search', input: { q: 'a' } }, { type: 'tool_use', id: 't2', name: 'search', input: { q: 'b' } }] };
    }
    return { content: [{ type: 'tool_use', id: 't3', name: 'submit', input: { ok: true } }] };
  };
  const r = await runAgent({ system: 's', userMsg: 'u', tools: [echoTool], finalTool, call, onEvent: (e) => events.push(e) });
  assert.deepEqual(r.result, { ok: true });
  assert.equal(r.sources.length, 2);
  assert.equal(r.calls, 2);
  assert.equal(events.filter((e) => e.type === 'tool_call').length, 2);
  assert.ok(events.some((e) => e.type === 'thought'));
});

test('runAgent forces the final tool once the call budget is used', async () => {
  const choices = [];
  const call = async ({ tool_choice }) => {
    choices.push(tool_choice);
    if (tool_choice.type === 'tool') return { content: [{ type: 'tool_use', id: 'f', name: 'submit', input: { forced: true } }] };
    return { content: [{ type: 'tool_use', id: `t${choices.length}`, name: 'search', input: { q: String(choices.length) } }] };
  };
  const r = await runAgent({ system: 's', userMsg: 'u', tools: [echoTool], finalTool, call, maxCalls: 2 });
  assert.deepEqual(r.result, { forced: true });
  assert.deepEqual(choices.at(-1), { type: 'tool', name: 'submit' });
});

test('runAgent turns tool errors and unknown tools into error results', async () => {
  const bad = { ...echoTool, name: 'bad', async handler() { throw new Error('boom'); } };
  let turn = 0;
  let seen;
  const call = async ({ messages }) => {
    turn++;
    if (turn === 1) return { content: [{ type: 'tool_use', id: 'a', name: 'bad', input: {} }, { type: 'tool_use', id: 'b', name: 'nope', input: {} }] };
    seen = messages.at(-1).content;
    return { content: [{ type: 'tool_use', id: 'f', name: 'submit', input: {} }] };
  };
  await runAgent({ system: 's', userMsg: 'u', tools: [bad], finalTool, call });
  assert.ok(seen[0].is_error && seen[0].content.includes('boom'));
  assert.ok(seen[1].is_error && seen[1].content.includes('Unknown tool'));
});

test('runAgent propagates model API failures', async () => {
  await assert.rejects(runAgent({ system: 's', userMsg: 'u', tools: [], finalTool, call: async () => { throw new Error('API down'); } }), /API down/);
});

test('callClaude turns a 401 into a clear ConfigError', async () => {
  const { callClaude } = await import('../lib/claude.js');
  const realFetch = globalThis.fetch;
  process.env.ANTHROPIC_API_KEY = 'bad';
  globalThis.fetch = async () => new Response('{"error":{"message":"invalid x-api-key"}}', { status: 401 });
  try {
    await assert.rejects(callClaude({ messages: [] }), (e) => e.name === 'ConfigError' && /401/.test(e.message));
  } finally { globalThis.fetch = realFetch; delete process.env.ANTHROPIC_API_KEY; }
});
