// Small request/response helpers that work both on Vercel (Node runtime) and in dev-server.js.

export function getQuery(req) {
  const url = new URL(req.url, 'http://localhost');
  return Object.fromEntries(url.searchParams.entries());
}

export async function readBody(req) {
  // On Vercel, req.body is a lazily parsed getter; in dev-server it's undefined.
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
    if (Buffer.isBuffer(req.body)) { try { return JSON.parse(req.body.toString('utf8')); } catch { return {}; } }
    return req.body;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return {}; }
}

export function sendJson(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

// NDJSON streaming. Returns an `emit(event)` function and `end()`.
export function startStream(res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  if (res.flushHeaders) res.flushHeaders();
  let closed = false;
  const emit = (event) => {
    if (closed) return;
    try { res.write(JSON.stringify(event) + '\n'); } catch { closed = true; }
  };
  const end = () => { if (!closed) { emit({ type: 'done' }); closed = true; res.end(); } };
  return { emit, end };
}

export function methodNotAllowed(res, allowed) {
  sendJson(res, 405, { error: `Method not allowed. Use ${allowed.join(', ')}.` }, { Allow: allowed.join(', ') });
}
