// Where the main-thread time of a frame goes during stage 1 (owner 2026-12-04: lag + heat on iPhone, link /seyrin/).
//   node tools/qa/cpu-profile.mjs <static build dir | url> [out.json] [tier=low] [warmSec=20] [windowSec=10]
// Plays with the test bot in real time (offline, seed 3), waits warmSec, then for windowSec times the game's own parts by wrapping
// them on the live objects (names survive minifying): the sim step, the view's render (whole), three.js renderer.render inside it
// (culling + matrices + draw calls), and the monster puppets' animation mixers. Plus DevTools script / task time per frame.
// Edge + SwiftShader: WebGL calls cost more than on a phone GPU and JS runs faster than on an iPhone; the SPLIT is what transfers.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, outFile = '', tier = 'low', warmArg = '20', winArg = '10'] = process.argv.slice(2);
const remote = /^https?:\/\//.test(build ?? '');
if (!build || (!remote && !fs.existsSync(build))) { console.error('usage: cpu-profile.mjs <build dir | url> [out.json] [tier] [warmSec] [windowSec]'); process.exit(2); }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
if (!remote) await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = remote ? build.replace(/\/?$/, '/') : `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch {} window.__frames = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { window.__frames++; f(t); }); });
const page = await ctx.newPage();
await page.goto(`${base}?offline&q=${tier}&bot=1&seed=3${process.env.PERF_Q ?? ''}`);
await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
await page.waitForTimeout(+warmArg * 1000);
const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable');
const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
await page.evaluate(() => {
  const s = window.__synes, v = s.view, r = v.renderer, w = s.world;
  const T = (window.__T = { simStep: 0, viewRender: 0, glRender: 0, mixers: 0, puppets: 0, skinnedDrawn: 0, skinnedOff: 0, frames0: window.__frames, t0: performance.now() });
  const wrap = (obj, name, key) => { const f = obj[name].bind(obj); obj[name] = (...a) => { const t = performance.now(); try { return f(...a); } finally { T[key] += performance.now() - t; } }; };
  wrap(w, 'step', 'simStep'); wrap(v, 'render', 'viewRender'); wrap(r, 'render', 'glRender');
  for (const av of v.actors.values()) if (av.lib) { wrap(av.lib, 'update', 'mixers'); T.puppets++; }
});
const m0 = await metric();
await page.waitForTimeout(+winArg * 1000);
const m1 = await metric();
const t = await page.evaluate(() => { const T = window.__T; return { ...T, frames: window.__frames - T.frames0, wallMs: performance.now() - T.t0, calls: window.__synes.view.renderer.info.render.calls, tris: window.__synes.view.renderer.info.render.triangles }; });
const f = Math.max(1, t.frames), ms = (x) => +(x / f).toFixed(2);
const report = { build: remote ? build : path.basename(build), tier, windowSec: +winArg, fps: +((t.frames * 1000) / t.wallMs).toFixed(1), puppetsWithMixers: t.puppets, lastFrame: { calls: t.calls, tris: t.tris },
  msPerFrame: { devtoolsScript: ms((m1.ScriptDuration - m0.ScriptDuration) * 1000), devtoolsTask: ms((m1.TaskDuration - m0.TaskDuration) * 1000),
    sim: ms(t.simStep), viewRenderAll: ms(t.viewRender), threeRendererRender: ms(t.glRender), viewOwnJs: ms(t.viewRender - t.glRender), monsterMixers: ms(t.mixers) },
  note: 'Edge + SwiftShader (software GL: renderer.render includes slow software WebGL calls); per-frame averages over the window' };
console.log(JSON.stringify(report, null, 1));
if (outFile) fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
await browser.close(); if (!remote) srv.close();
