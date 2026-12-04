// serve-pages-like.mjs: a PRIVATE static server (127.0.0.1 only) that answers like GitHub Pages does for /seyrin/
// (checked 2026-12-04 with curl: Cache-Control max-age=600, ETag + Last-Modified, gzip on JS/CSS/HTML/GLB), so a "second open"
// can be measured the way a phone sees it. The plain serve.mjs sends no-cache without validators: every reopen downloads everything.
//   node tools/qa/serve-pages-like.mjs <buildFolder> [port]
//   http://127.0.0.1:<port>/          = fresh copy cached for 10 min (a reopen within 10 min reads the browser cache)
//   http://127.0.0.1:<port>/_reval/   = the same files with no-cache (a reopen after 10 min: every file asks again and gets 304)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
const root = path.resolve(process.argv[2] || '.');
const port = Number(process.argv[3] || 8125);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.ktx2': 'image/ktx2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const NO_GZIP = new Set(['.png', '.jpg', '.webp', '.ogg', '.mp3', '.ktx2']);
const cache = new Map(); // file -> { etag, mtime, raw, gz }
function load(file, st) {
  const hit = cache.get(file); if (hit && hit.mtime === st.mtimeMs) return hit;
  const raw = fs.readFileSync(file);
  const e = { mtime: st.mtimeMs, raw, gz: NO_GZIP.has(path.extname(file).toLowerCase()) ? null : zlib.gzipSync(raw, { level: 6 }),
    etag: 'W/"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"', lm: new Date(st.mtimeMs).toUTCString() };
  cache.set(file, e); return e;
}
let hits = { full: 0, notModified: 0, bytes: 0 };
http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const reval = rel.startsWith('/_reval/'); if (reval) rel = rel.slice('/_reval'.length);
  if (rel === '/__stats') { res.writeHead(200, { 'Content-Type': 'application/json' }); const s = JSON.stringify(hits); hits = { full: 0, notModified: 0, bytes: 0 }; return res.end(s); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(root, '.' + rel);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end('forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    const e = load(file, st);
    const h = { 'Cache-Control': reval ? 'no-cache' : 'max-age=600', ETag: e.etag, 'Last-Modified': e.lm, 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === e.etag) { hits.notModified++; res.writeHead(304, h); return res.end(); }
    const gz = e.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const body = gz ? e.gz : e.raw; if (gz) h['Content-Encoding'] = 'gzip';
    h['Content-Length'] = body.length; hits.full++; hits.bytes += body.length;
    res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
  });
}).listen(port, '127.0.0.1', () => console.log(`pages-like private server http://127.0.0.1:${port}/ (+ /_reval/) folder ${root}`));
