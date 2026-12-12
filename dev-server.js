// Tiny local runner: serves public/ with clean URLs and mounts api/* handlers. No deps.
// Usage: node --env-file=.env dev-server.js
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.PORT) || 3000;
const ROOT = process.cwd();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

async function exists(p) { try { return (await stat(p)).isFile(); } catch { return false; } }

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (pathname.startsWith('/api/')) {
      const rel = normalize(pathname.slice(1)).replace(/\\/g, '/');
      if (rel.includes('..')) { res.statusCode = 400; return res.end('bad path'); }
      const file = join(ROOT, rel + '.js');
      if (!(await exists(file))) { res.statusCode = 404; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"Not found"}'); }
      const mod = await import(pathToFileURL(file).href);
      return await mod.default(req, res);
    }
    let rel = pathname === '/' || pathname === '/login' ? '/index.html' : pathname;
    if (!extname(rel)) rel += '.html';
    const file = join(ROOT, 'public', normalize(rel).replace(/^([/\\])+/, ''));
    if (!file.startsWith(join(ROOT, 'public')) || !(await exists(file))) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch (e) {
    console.error(e);
    if (!res.headersSent) { res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: e.message })); }
    else res.end();
  }
});

server.listen(PORT, () => console.log(`Home Turf dev server on http://localhost:${PORT}`));
