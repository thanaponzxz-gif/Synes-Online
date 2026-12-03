// Pause menu fullscreen switch + home-screen manifest (owner 2026-12-04): at 844x390, desktop and touch, the row is shown, the
// manifest is served, and the switch really turns fullscreen on and off.   node tools/qa/fullscreen-check.mjs <static build dir> <outDir>
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';
const [dir, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
const res = {};
for (const [name, opt] of [['desktop', {}], ['touch', { isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, ...opt }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${base}?offline&q=low&autostart&qafreeze&seed=3`); await p.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  const manifest = await p.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); const r = await fetch(l.href); return { status: r.status, display: (await r.json()).display }; });
  // the top-right HUD button (owner mockup 2026-12-04): shown, toggles, icon follows the state
  const hudBtn = async () => p.evaluate(() => { const b = document.querySelector('#btn-fullscreen'), r = b.getBoundingClientRect(); return { hidden: b.hidden, w: Math.round(r.width), x: Math.round(r.left), pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label'), fs: !!document.fullscreenElement }; });
  const hud0 = await hudBtn(); await p.screenshot({ path: path.join(out, `hud-button-${name}-a.png`), clip: { x: 560, y: 0, width: 284, height: 70 } });
  await p.click('#btn-fullscreen'); await p.waitForTimeout(600); const hud1 = await hudBtn(); await p.screenshot({ path: path.join(out, `hud-button-${name}-b.png`), clip: { x: 560, y: 0, width: 284, height: 70 } });
  await p.click('#btn-fullscreen'); await p.waitForTimeout(600); const hud2 = await hudBtn();
  await p.evaluate(() => document.querySelector('#btn-pause').click()); await p.waitForTimeout(400);
  const row = await p.evaluate(() => { const r = document.querySelector('#row-fullscreen'), b = r.getBoundingClientRect(), card = document.querySelector('#paused .card').getBoundingClientRect(); return { hidden: r.hidden, top: Math.round(b.top), bottom: Math.round(b.bottom), cardBottom: Math.round(card.bottom), scrollable: document.querySelector('#paused .card').scrollHeight > document.querySelector('#paused .card').clientHeight }; });
  await p.screenshot({ path: path.join(out, `pause-fullscreen-${name}.png`) });
  await p.click('#chk-fullscreen'); await p.waitForTimeout(600);
  const on = await p.evaluate(() => ({ fs: !!document.fullscreenElement, checked: document.querySelector('#chk-fullscreen').checked }));
  await p.click('#chk-fullscreen'); await p.waitForTimeout(600);
  const off = await p.evaluate(() => ({ fs: !!document.fullscreenElement, checked: document.querySelector('#chk-fullscreen').checked }));
  res[name] = { manifest, hud: [hud0, hud1, hud2], row, on, off, errs }; await ctx.close();
}
console.log(JSON.stringify(res, null, 1)); await browser.close(); srv.close();
