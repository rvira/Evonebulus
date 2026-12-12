// Thin wrapper over the Claude Messages API (no SDK). Keys only from process.env.
export const MODEL = () => process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
export const FAST_MODEL = () => process.env.CLAUDE_FAST_MODEL || 'claude-haiku-5-5';

export class ConfigError extends Error { constructor(m) { super(m); this.name = 'ConfigError'; } }

export async function callClaude({ model = MODEL(), system, messages, tools, tool_choice, max_tokens = 4096, timeoutMs = 120000 }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new ConfigError('ANTHROPIC_API_KEY is not set. Add it to .env (local) or Vercel env vars.');
  const body = { model, max_tokens, messages };
  if (system) body.system = system;
  if (tools?.length) body.tools = tools;
  if (tool_choice) body.tool_choice = tool_choice;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = null; }
  if (r.status === 401) throw new ConfigError('Claude rejected the API key (401 from api.anthropic.com). Check that ANTHROPIC_API_KEY is a valid, active key for the Claude API.');
  if (!r.ok) throw new Error(`Claude API ${r.status}: ${j?.error?.message || text.slice(0, 200)}`);
  return j;
}

// Single forced-tool call that returns the tool input (structured output).
export async function callForcedTool({ model, system, user, tool, max_tokens = 8192, call = callClaude }) {
  const resp = await call({
    model, system, max_tokens,
    messages: [{ role: 'user', content: user }],
    tools: [tool],
    tool_choice: { type: 'tool', name: tool.name },
  });
  const block = (resp.content || []).find((b) => b.type === 'tool_use' && b.name === tool.name);
  if (!block) throw new Error(`Claude did not call ${tool.name}`);
  return block.input;
}
