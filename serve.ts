// Rooftop Rumble — a tiny static server for local play-testing only.
// Serves game/ at http://localhost:8080. No build, no network beyond
// localhost. Run: node serve.ts

import { createServer } from 'node:http';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const PORT = 8080;
const ROOT = resolve(import.meta.dirname, 'game');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function safePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  const joined = normalize(join(ROOT, clean === '/' ? 'index.html' : clean));
  if (!joined.startsWith(ROOT + sep) && joined !== ROOT) return null;
  return joined;
}

const server = createServer((req, res) => {
  const path = safePath(req.url || '/');
  if (!path || !existsSync(path) || !lstatSync(path).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found\n');
    return;
  }
  const type = TYPES[extname(path).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  res.end(readFileSync(path));
});

server.listen(PORT, () => {
  console.log(`Rooftop Rumble at http://localhost:${PORT}`);
});
