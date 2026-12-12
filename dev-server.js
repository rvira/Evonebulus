// Tiny local runner: serves public/ with clean URLs and routes /api/* through api/router.js (same as Vercel). No deps.
// Usage: node --env-file=.env dev-server.js
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.PORT) || 3000;
// The 3D app (frontend/, Vite) is the main screen. Opening the backend's home or dashboard sends
// the browser there. Set FRONTEND_URL to change where; the old 2D dashboard stays at /dashboard-2d.
const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
const ROOT = process.cwd();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

async function exists(p) { try { return (await stat(p)).isFile(); } catch { return false; } }

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (pathname.startsWith('/api/')) {
      const { default: router } = await import(pathToFileURL(join(ROOT, 'api', 'router.js')).href);
      return await router(req, res);
    }
    if (pathname === '/') { res.writeHead(307, { Location: '/turf/' }); return res.end(); }
    if (pathname === '/dashboard') {
      res.statusCode = 302;
      res.setHeader('Location', `${FRONTEND_URL}/turf/`);
      return res.end();
    }
    if (pathname === '/login') { res.writeHead(308, { Location: '/admin' }); return res.end(); }
    let rel = pathname === '/dashboard-2d' ? '/dashboard.html' : pathname === '/turf' || pathname === '/turf/' ? '/turf/index.html' : pathname;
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
