// Stage-1 load + growth over a whole run (owner 2026-12-04: "แลค และเล่นจบด่าน1เครื่องร้อน" on a real phone).
//   node tools/qa/perf-stage1.mjs <static build dir> <outDir> [tiers=low,medium] [class=knight] [maxSec=240]
// Plays stage 1 in REAL time with the test bot (offline, dense 0, look A) and samples every 5 s: renderer.info (draw calls, triangles,
// geometries, textures, programs), JS heap, DOM node count, frames drawn, and CPU time per frame from the DevTools protocol
// (ScriptDuration, RecalcStyle, Layout, TaskDuration). LIMITS: Edge + SwiftShader (software GPU): GPU time and FPS are NOT a phone's;
// what transfers is the work per frame (calls, triangles, passes, JS/DOM) and whether anything grows over the run.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out = 'docs/qa/perf-stage1', tiersArg = 'low,medium', cls = 'knight', maxSecArg = '240'] = process.argv.slice(2);
const remote = /^https?:\/\//.test(build ?? ''); // a live URL (e.g. the public /seyrin/ page) instead of a local build folder
if (!build || (!remote && !fs.existsSync(build))) { console.error('usage: perf-stage1.mjs <build dir | url> <outDir> [tiers] [class] [maxSec]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
if (!remote) await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = remote ? build.replace(/\/?$/, '/') : `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
// --autoplay-policy: the game's sound really runs (a headless page otherwise keeps the AudioContext suspended, hiding its cost)
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { build: remote ? build : path.basename(build), class: cls, note: 'Edge + SwiftShader: GPU time / FPS not a phone; calls, triangles, passes, JS/DOM per frame and growth transfer', tiers: {} };

for (const tier of tiersArg.split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  await ctx.addInitScript((c) => {
    try { localStorage.setItem('synes.player', c); } catch {} window.__frames = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { window.__frames++; f(t); });
    // 2026-12-04 (owner: "เล่นไปสักพัก มีกระตุก และเครื่องร้อน"): count every Web Audio node made, and sources still playing
    window.__audioMade = 0; window.__audioLive = 0; const B = (window.BaseAudioContext || window.AudioContext)?.prototype;
    if (B) for (const k of Object.getOwnPropertyNames(B).filter((n) => n.startsWith('create'))) {
      const f = B[k]; if (typeof f !== 'function') continue;
      B[k] = function (...a) { const n = f.apply(this, a); window.__audioMade++; if (n && 'onended' in n && typeof n.start === 'function') { window.__audioLive++; n.addEventListener('ended', () => window.__audioLive--); } return n; };
    }
  }, cls);
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable');
  await page.goto(`${base}?offline&q=${tier}&bot=1&seed=3&skin=A${process.env.PERF_Q ?? ''}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const samples = []; let prev = await metric(), prevFrames = await page.evaluate(() => window.__frames), t0 = Date.now();
  for (;;) {
    await page.waitForTimeout(5000);
    const m = await metric();
    const s = await page.evaluate(() => {
      const v = window.__synes.view, info = v.renderer.info, w = window.__synes.world;
      return { frames: window.__frames, tick: w.tick, victory: w.victory, objective: w.objective?.().id ?? '-', enemies: w.actors.filter((a) => a.kind !== 'player').length, calls: info.render.calls, tris: info.render.triangles,
        geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0,
        heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, dom: document.getElementsByTagName('*').length, px: v.pixelRatio,
        sceneObjs: (() => { let n = 0; v.scene?.traverse?.(() => n++); return n; })(),
        audioMade: window.__audioMade, audioLive: window.__audioLive, lane: window.__soundLane?.report?.().stats ?? null };
    });
    const df = Math.max(1, s.frames - prevFrames), per = (k) => +(((m[k] - prev[k]) * 1000) / df).toFixed(2);
    samples.push({ sec: Math.round((Date.now() - t0) / 1000), ...s, framesInWindow: df, msPerFrame: { script: per('ScriptDuration'), style: per('RecalcStyleDuration'), layout: per('LayoutDuration'), task: per('TaskDuration') } });
    prev = m; prevFrames = s.frames;
    console.log(tier, JSON.stringify(samples.at(-1)));
    if (s.victory || (Date.now() - t0) / 1000 > +maxSecArg) break;
  }
  const first = samples[0], last = samples.at(-1);
  report.tiers[tier] = { errors, samples, growth: { geometries: last.geometries - first.geometries, textures: last.textures - first.textures, programs: last.programs - first.programs, heapMB: +(last.heapMB - first.heapMB).toFixed(1), dom: last.dom - first.dom,
    sceneObjs: last.sceneObjs - first.sceneObjs, audioMade: last.audioMade - first.audioMade, audioLive: last.audioLive - first.audioLive },
    maxCalls: Math.max(...samples.map((x) => x.calls)), maxTris: Math.max(...samples.map((x) => x.tris)) };
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'perf-stage1.json'), JSON.stringify(report, null, 2));
console.log('growth', JSON.stringify(Object.fromEntries(Object.entries(report.tiers).map(([k, v]) => [k, { ...v.growth, maxCalls: v.maxCalls, maxTris: v.maxTris }]))));
await browser.close(); if (!remote) srv.close();
