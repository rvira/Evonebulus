import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('home, admin, and legacy map and login routes serve the intended pages', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'home-turf-routes-'));
  await mkdir(join(root, 'public', 'turf'), { recursive: true });
  await writeFile(join(root, 'public', 'index.html'), 'map home');
  await writeFile(join(root, 'public', 'admin.html'), 'admin login');
  await writeFile(join(root, 'public', 'turf', 'index.html'), 'map home');
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolveClose) => socket.close(resolveClose));
  const child = spawn(process.execPath, [resolve('dev-server.js')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(async () => { child.kill(); await rm(root, { recursive: true, force: true }); });
  await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(([code]) => { throw new Error(`Server exited: ${code}`); }),
  ]);
  const rootRedirect = await fetch(`http://127.0.0.1:${port}/`, { redirect: 'manual' });
  assert.equal(rootRedirect.status, 307);
  assert.equal(rootRedirect.headers.get('location'), '/turf/');
  for (const [path, expected] of [['/', 'map home'], ['/turf/', 'map home'], ['/admin', 'admin login'], ['/login', 'admin login']]) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`);
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), expected, path);
  }
});
