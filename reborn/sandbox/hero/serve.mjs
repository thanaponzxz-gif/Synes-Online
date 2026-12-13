// Serves the hero walk page and the exported set folder.
//   node reborn/sandbox/hero/serve.mjs [--data <export folder>] [--port 8099] [--lan]
// Default: 127.0.0.1 only. --lan listens on all interfaces so a phone on the same Wi-Fi can open it
// (owner's choice; this script never prints the LAN address: read it from the PC network settings).
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const o = { data: process.env.REBORN_SANDBOX_DIR || resolve(here, '..', '..', '..', '..', 'reborn-sandbox'), port: 8099, lan: false };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const k = argv[i];
  if (k === '--data') o.data = argv[++i];
  else if (k === '--port') o.port = +argv[++i];
  else if (k === '--lan') o.lan = true;
  else { console.error(`unknown flag ${k}`); process.exit(2); }
}
const dataRoot = resolve(o.data);
const PAGE_FILES = new Set(['index.html', 'page.js', 'logic.js']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };

/** Resolve a request path to a file, or null. Only page files and files inside the data folder. */
export function route(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath.split('?')[0]); } catch { return null; }
  if (p === '/' || p === '') p = '/index.html';
  if (p.includes('\0')) return null;
  if (p.startsWith('/data/')) {
    const f = resolve(dataRoot, '.' + p.slice(5));
    if (f !== dataRoot && !f.startsWith(dataRoot + sep)) return null;
    return TYPES[extname(f)] ? f : null;
  }
  const name = p.slice(1);
  return PAGE_FILES.has(name) ? join(here, name) : null;
}

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  const f = route(req.url || '/');
  if (!f || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(f).pipe(res);
});

const host = o.lan ? '0.0.0.0' : '127.0.0.1';
server.listen(o.port, host, () => {
  if (!existsSync(join(dataRoot, 'sets.json'))) console.warn('warning: sets.json not found in the data folder: run export.mjs first');
  console.log(o.lan
    ? `serving on port ${o.port} for this PC and the local network (open http://<this PC's LAN address>:${o.port}/ on the phone)`
    : `serving http://127.0.0.1:${o.port}/ (this PC only)`);
});
