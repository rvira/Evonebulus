import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Dev: `npm run dev` here, and `npm run dev` in the repo root (dev-server.js on :3000).
// Vite proxies /api/* to it, so the ht_user cookie and NDJSON streams work unchanged.
// Build: writes static files to ../public/turf, which Vercel already serves.
export default defineConfig({
  base: '/turf/',
  plugins: [react(), tailwindcss()],
  resolve: { dedupe: ['@deck.gl/core', '@luma.gl/core'] },
  optimizeDeps: { include: ['@deck.gl/core', '@deck.gl/layers', '@deck.gl/maplibre'] },
  server: {
    port: 5173,
    fs: { allow: ['..'] }, // ?sample imports ../data/seed-*.json from the repo root
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: false } },
  },
  build: {
    outDir: '../public/turf',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2500, // rapier ships its WASM inlined (~850 kB gz); it loads lazily with the scene
  },
});
