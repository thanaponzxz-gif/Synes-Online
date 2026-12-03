// Builds the class skill icons (owner 2026-12-03, HUD style A "Prismatic") from CC0 packs:
//   node tools/art/skill-icons/build.mjs --kenney <Kenney Particle Pack "PNG (Transparent)" dir> --kaykit <KayKit Adventurers Assets/gltf dir>
//        [--out public/assets/ui/skill] [--only knight_s1,mage_ult] [--sheet <png>] [--probe]
// Playwright (installed globally, resolved through NODE_PATH like tools/qa/pw.mjs) + Edge render the recipes of recipes.mjs with
// render.js in a page served from this process: /three -> node_modules/three, /kenney -> the sprites, /kk -> the KayKit models,
// /ui -> public/assets/ui. Output: <out>/ui_skill_<id>_v01.webp (256 px, a disc) and a contact sheet.
// --probe renders every model of the recipes in a few turns to choose rotations.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
import { chromium } from '../../qa/pw.mjs';
import { RECIPES } from './recipes.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const kenney = path.resolve(opt('kenney', 'C:/SYNES_ASSETS/_work/kenney_particle/PNG (Transparent)'));
const kaykit = path.resolve(opt('kaykit', 'C:/SYNES_ASSETS/_work/kaykit_adventurers/Assets/gltf'));
const out = path.resolve(opt('out', path.join(root, 'public/assets/ui/skill')));
const only = opt('only', '') ? opt('only').split(',') : null;
const sheet = opt('sheet', path.join(out, '_sheet.png'));
for (const [n, d] of [['kenney', kenney], ['kaykit', kaykit]]) if (!fs.existsSync(d)) { console.error(`--${n} folder not found: ${d}`); process.exit(2); }

const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.html': 'text/html' };
const mounts = { '/three/': path.join(root, 'node_modules/three/'), '/kenney/': kenney + '/', '/kk/': kaykit + '/', '/ui/': path.join(root, 'public/assets/ui/'), '/tool/': here + '/' };
const PAGE = `<!doctype html><html><head><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script></head><body style="margin:0;background:#222"><script type="module" src="/tool/render.js"></script></body></html>`;
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PAGE); }
  for (const [m, dir] of Object.entries(mounts)) if (p.startsWith(m)) {
    const f = path.resolve(dir, '.' + p.slice(m.length - 1));
    if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f)) break;
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); return res.end(fs.readFileSync(f));
  }
  res.writeHead(404); res.end('404 ' + p);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('console', m.text()); });
await page.goto(base);
await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });

fs.mkdirSync(out, { recursive: true });
const list = (args.includes('--probe')
  ? [...new Set(RECIPES.flatMap((r) => r.layers.filter((l) => l.t === 'model').map((l) => l.m)))].flatMap((m) => [[0, 0, 0], [0, 90, 0], [0, 0, 90], [90, 0, 0]].map((rot, i) => ({ id: `probe_${path.basename(m, '.gltf')}_${i}`, bg: ['#333', '#222'], smoke: false, layers: [{ t: 'model', m, rot, s: 0.9 }] })))
  : RECIPES.filter((r) => !only || only.includes(r.id)));
const made = [];
for (const r of list) {
  const url = await page.evaluate((R) => window.renderIcon(R), r);
  const f = path.join(out, `ui_skill_${r.id}_v01.webp`);
  fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  made.push({ id: r.id, file: f, bytes: fs.statSync(f).size, title: r.title ?? '' });
  console.log(r.id, fs.statSync(f).size);
}
// contact sheet: each icon at 128 px and at 56 px (a skill button on a phone), with its name
const cells = made.map((m) => `<div style="display:inline-block;width:200px;margin:6px;font:12px sans-serif;color:#eee;vertical-align:top"><img src="data:image/webp;base64,${fs.readFileSync(m.file).toString('base64')}" style="width:128px;height:128px;border-radius:50%;box-shadow:0 0 0 4px #c9a45a"> <img src="data:image/webp;base64,${fs.readFileSync(m.file).toString('base64')}" style="width:56px;height:56px;border-radius:50%;box-shadow:0 0 0 3px #c9a45a"><br>${m.id} ${m.title}</div>`).join('');
const sp = await browser.newPage({ viewport: { width: 1280, height: 400 } });
await sp.setContent(`<body style="margin:6px;background:linear-gradient(#3d6b34,#2a4a26)">${cells}</body>`); await sp.waitForTimeout(300);
await sp.screenshot({ path: sheet, fullPage: true });
console.log('sheet', sheet, made.length, 'icons');
await browser.close(); srv.close();
