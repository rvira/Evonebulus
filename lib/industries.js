import { readFileSync } from 'node:fs';
import { join } from 'node:path';

let cache = null;
export function industries() {
  if (!cache) cache = JSON.parse(readFileSync(join(process.cwd(), 'kb', 'industries.json'), 'utf8'));
  return cache;
}
export function industry(id) {
  return industries().find((i) => i.id === id) || industries()[0];
}
