// Serves the field sandbox page, the shared hero logic, the VFX bridge (bundled with esbuild at start) and the hero set folder.
//   node reborn/sandbox/field/serve.mjs [--data <hero set folder>] [--port 8100]
// Listens on 127.0.0.1 ONLY. There is deliberately no --lan flag in this tool.
import { existsSync, statSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const heroDir = resolve(here, '..', 'hero');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };
const PAGE_FILES = { 'index.html': join(here, 'index.html'), 'page.js': join(here, 'page.js'), 'logic.js': join(here, 'logic.js'), 'config.js': join(here, 'config.js'), 'fireBolt.defs.json': join(here, 'fireBolt.defs.json'), 'hero/logic.js': join(heroDir, 'logic.js') };

/** Resolve a request path to a file (or the bundle marker), or null. Only the listed page files and files inside the data folder. */
export function route(urlPath, dataRoot) {
  let p;
  try { p = decodeURIComponent(urlPath.split('?')[0]); } catch { return null; }
  if (p === '/' || p === '') p = '/index.html';
  if (p.includes('\0')) return null;
  if (p === '/vfxbridge.js') return 'bundle';
  if (p.startsWith('/data/')) {
    const f = resolve(dataRoot, '.' + p.slice(5));
    if (f !== dataRoot && !f.startsWith(dataRoot + sep)) return null;
    return TYPES[extname(f)] ? f : null;
  }
  return PAGE_FILES[p.slice(1)] || null;
}

export function bundleBridge() {
  const r = buildSync({ entryPoints: [join(here, 'vfxBridge.ts')], bundle: true, format: 'esm', write: false, target: 'es2020', logLevel: 'silent' });
  return r.outputFiles[0].text;
}

export function startServer({ data, port = 8100 } = {}) {
  const dataRoot = resolve(data || process.env.REBORN_SANDBOX_DIR || resolve(here, '..', '..', '..', '..', 'reborn-sandbox'));
  const bundle = bundleBridge();
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const f = route(req.url || '/', dataRoot);
    const headers = (type) => ({ 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    if (f === 'bundle') { res.writeHead(200, headers(TYPES['.js'])); res.end(req.method === 'HEAD' ? undefined : bundle); return; }
    // no art folder: answer an empty set list so the page uses the flat placeholder hero (and logs no 404)
    if (f && f === join(dataRoot, 'sets.json') && !existsSync(f)) { res.writeHead(200, headers(TYPES['.json'])); res.end('{"sets":[]}'); return; }
    if (!f || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
    res.writeHead(200, headers(TYPES[extname(f)] || 'application/octet-stream'));
    res.end(req.method === 'HEAD' ? undefined : readFileSync(f));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ server, port: server.address().port, dataRoot })));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const o = { data: undefined, port: 8100 };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--data') o.data = argv[++i];
    else if (k === '--port') o.port = +argv[++i];
    else { console.error(`unknown flag ${k} (this tool serves 127.0.0.1 only)`); process.exit(2); }
  }
  const { port, dataRoot } = await startServer(o);
  if (!existsSync(join(dataRoot, 'sets.json'))) console.warn('note: no sets.json in the data folder: the page will use the flat placeholder hero');
  console.log(`serving http://127.0.0.1:${port}/ (this PC only)`);
}
