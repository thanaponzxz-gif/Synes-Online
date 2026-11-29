// Static server for the VFX research page (REQ-016). Not part of the game build.
//   node tools/exp/vfx-research/serve.mjs [port] [dir with the Kenney Particle Pack "PNG (Transparent)" files]
// Routes: /            -> this folder
//         /three/...   -> node_modules/three (r187, MIT)
//         /tex/...     -> the texture folder given on the command line (CC0 files, kept OUT of the repo)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const port = Number(process.argv[2] || 8791);
const texDir = process.argv[3] ? path.resolve(process.argv[3]) : null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };

function resolve(url) {
  const p = decodeURIComponent(url.split('?')[0]);
  if (p.startsWith('/three/')) return [path.join(root, 'node_modules/three'), p.slice(7)];
  if (p.startsWith('/tex/')) return texDir ? [texDir, p.slice(5)] : null;
  return [here, p === '/' ? 'index.html' : p.slice(1)];
}

http.createServer((req, res) => {
  const r = resolve(req.url || '/');
  if (!r) { res.writeHead(404).end('no texture folder given'); return; }
  const file = path.resolve(r[0], r[1]);
  if (!file.startsWith(path.resolve(r[0]))) { res.writeHead(403).end(); return; }
  if (r[1] === '__list' && texDir) { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(fs.readdirSync(texDir).filter((f) => f.endsWith('.png')))); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(buf);
  });
}).listen(port, '127.0.0.1', () => console.log(`vfx-research on http://127.0.0.1:${port}/  textures: ${texDir || '(none)'}`));
