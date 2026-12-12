import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Dev: `npm run dev` here, and `npm run dev` in the repo root (dev-server.js on :3000).
// This server (5173) is the front door: / goes to the 3D app, and /api plus the 2D pages
// (login, setup, plan, scorecard, sources, old dashboard) are proxied to the backend, so the
// ht_user cookie, NDJSON streams and every More link work from one origin.
const BACKEND = 'http://localhost:3000';
const BACKEND_PATHS = [
  '/api', '/login', '/setup', '/plan', '/scorecard', '/sources', '/dashboard', '/dashboard-2d',
  '/app.js', '/styles.css', '/dashboard.js',
];

// Opening http://localhost:5173/ lands on the app instead of Vite's base-URL notice.
const rootToApp = {
  name: 'root-to-app',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/' || req.url === '/index.html') {
        res.statusCode = 302;
        res.setHeader('Location', '/turf/');
        return res.end();
      }
      next();
    });
  },
};
// Build: writes static files to ../public/turf, which Vercel already serves.
export default defineConfig({
  base: '/turf/',
  plugins: [rootToApp, react(), tailwindcss()],
  resolve: { dedupe: ['@deck.gl/core', '@luma.gl/core'] },
  optimizeDeps: { include: ['@deck.gl/core', '@deck.gl/layers', '@deck.gl/maplibre'] },
  server: {
    port: 5173,
    fs: { allow: ['..'] }, // ?sample imports ../data/seed-*.json from the repo root
    // Exact paths only (the regex keeps /turf/... and Vite's own files here).
    proxy: Object.fromEntries(BACKEND_PATHS.map((p) => [`^${p.replace('.', '\\.')}(/|\\?|$)`, { target: BACKEND, changeOrigin: false }])),
  },
  build: {
    outDir: '../public/turf',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2500, // rapier ships its WASM inlined (~850 kB gz); it loads lazily with the scene
  },
});
