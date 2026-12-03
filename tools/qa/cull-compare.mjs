// Perf set A (docs/qa/perf-stage1/README.md): proves the picture is unchanged and measures what was saved.
//   node tools/qa/cull-compare.mjs <static build dir | url> <outDir> [tiers=low,medium]
// 1. the same frozen frame (seed 3, qafreeze) at camp / meadow / clearing / arena, drawn with `?cull=0` (everything, as before) and
//    with culling on: screenshot both, count pixels that differ, and the renderer's draw calls + triangles of each; `noise` = two
//    loads both without culling (what differs between any two loads, e.g. a clock), so only differences above it are culling's
// 2. pause: how many frames the renderer drew in 2 s while paused (was ~120 at 60 fps), and that a resize draws the still frame again
// Edge + SwiftShader at 844x390: the picture comparison is exact; calls / triangles transfer to a phone, the time numbers do not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out = 'docs/qa/perf-stage1/cull', tiersArg = 'low,medium'] = process.argv.slice(2);
const remote = /^https?:\/\//.test(build ?? '');
if (!build || (!remote && !fs.existsSync(build))) { console.error('usage: cull-compare.mjs <build dir | url> <outDir> [tiers]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
if (!remote) await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = remote ? build.replace(/\/?$/, '/') : `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const SPOTS = [['camp', 0, 1.5], ['meadow', 1.5, -15], ['clearing', 3, -33.5], ['arena', -2, -66]];
const extra = process.env.PERF_Q ?? '';
const report = { build: remote ? build : path.basename(build), note: 'Edge + SwiftShader 844x390 DPR1; diff = pixels with any channel off by more than 8', tiers: {} };

async function shots(tier, cull) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  await page.goto(`${base}?offline&q=${tier}&autostart&qafreeze&seed=3${cull ? '' : '&cull=0'}${extra}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  const res = {};
  for (const [name, x, z] of SPOTS) {
    const info = await page.evaluate(([x, z]) => { const s = window.__synes, w = s.world; w.player.x = x; w.player.z = z; window.__synesQA.stepTicks(20); return null; }, [x, z]);
    void info; await page.waitForTimeout(400);
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))); // (the HUD portrait shot draws everything once; two frames later culling is back)
    const r = await page.evaluate(() => { const i = window.__synes.view.renderer.info.render; return { calls: i.calls, tris: i.triangles }; });
    res[name] = { ...r, png: await page.screenshot() };
  }
  await page.close();
  return res;
}
async function diff(a, b, file) {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const r = await page.evaluate(async ({ a, b }) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
    const [A, B] = await Promise.all([load(a), load(b)]), w = A.width, h = A.height, c = document.createElement('canvas'); c.width = w; c.height = h * 3; const g = c.getContext('2d');
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, w, h); g.drawImage(B, 0, h); const db = g.getImageData(0, h, w, h);
    const dm = g.createImageData(w, h); let n = 0;
    for (let i = 0; i < da.data.length; i += 4) { const off = Math.max(Math.abs(da.data[i] - db.data[i]), Math.abs(da.data[i + 1] - db.data[i + 1]), Math.abs(da.data[i + 2] - db.data[i + 2])); if (off > 8) { n++; dm.data[i] = 255; dm.data[i + 3] = 255; } else { dm.data[i] = dm.data[i + 1] = dm.data[i + 2] = da.data[i] * 0.25; dm.data[i + 3] = 255; } }
    g.putImageData(dm, 0, h * 2);
    return { changed: n, share: +(n / (w * h)).toFixed(5), png: c.toDataURL('image/png') };
  }, { a: 'data:image/png;base64,' + a.toString('base64'), b: 'data:image/png;base64,' + b.toString('base64') });
  fs.writeFileSync(file, Buffer.from(r.png.split(',')[1], 'base64'));
  await page.close();
  return { changed: r.changed, share: r.share };
}
async function pauseCheck(tier) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  await page.goto(`${base}?offline&q=${tier}&bot=1&seed=3${extra}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  // whole frames the view drew (renderer.info.render.frame counts render passes: ~16 per frame with Medium's bloom chain)
  await page.evaluate(() => { const v = window.__synes.view, f = v.render.bind(v); window.__viewFrames = 0; v.render = (...a) => { window.__viewFrames++; return f(...a); }; });
  const frames = () => page.evaluate(() => window.__viewFrames);
  const f0 = await frames(); await page.waitForTimeout(2000); const playing = (await frames()) - f0;
  await page.evaluate(() => document.querySelector('#btn-pause').click());
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => window.__synes.state);
  const p0 = await frames(); await page.waitForTimeout(2000); const paused = (await frames()) - p0;
  const r0 = await frames(); await page.setViewportSize({ width: 820, height: 380 }); await page.waitForTimeout(1000); const afterResize = (await frames()) - r0;
  await page.close();
  return { state: st, framesIn2sPlaying: playing, framesIn2sPaused: paused, framesIn1sAfterResize: afterResize };
}

for (const tier of tiersArg.split(',')) {
  const before = await shots(tier, false), before2 = await shots(tier, false), after = await shots(tier, true), t = { spots: {} };
  for (const [name] of SPOTS) {
    const d = await diff(before[name].png, after[name].png, path.join(out, `cull-${tier}-${name}.png`));
    const noise = await diff(before[name].png, before2[name].png, path.join(out, `noise-${tier}-${name}.png`));
    t.spots[name] = { before: { calls: before[name].calls, tris: before[name].tris }, after: { calls: after[name].calls, tris: after[name].tris }, pixelsChanged: d.changed, share: d.share, noisePixels: noise.changed };
    console.log(tier, name, JSON.stringify(t.spots[name]));
  }
  t.pause = await pauseCheck(tier); console.log(tier, 'pause', JSON.stringify(t.pause));
  report.tiers[tier] = t;
}
fs.writeFileSync(path.join(out, 'cull-compare.json'), JSON.stringify(report, null, 2));
await browser.close(); if (!remote) srv.close();
