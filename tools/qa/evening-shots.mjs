// DES-046 §7 items 1, 2 and 4: before (no flag) / after (`?evening=1`) at the same seed, ticks, player spot, camera and DPR, on the three
// stages (meadow 1, frost 2, windleaf), Low + Medium, landscape 844x390 + portrait 390x844. Per page, in order:
//   camp    : the stage start (20 ticks)                       edge  : the camp -> field crossing (the player put 6 m south of the camp)
//   field   : Auto on 3 s                                      boss  : at the boss trigger, the first warning 2.5 s into the fight
//   boss-nr : the same frame with every warning hidden (the ring contrast pair, DES-046 §3)
// Numbers in summary.json: draw calls / triangles of each frame (Low must not change), fog far, and the ring contrast of the warning frame:
// pixels of the composite near a reserved warning colour (within 70) that changed by >= 40 when the rings were hidden = the ring's core
// line; per colour min / p05 / median of dRGB(with, without) and of the luminance contrast (L1 + .05) / (L2 + .05), linear sRGB.
//   node tools/qa/evening-shots.mjs <build dir> <out dir> [stages=1,2,windleaf] [tiers=low,medium] [orients=land,port]
// Deterministic: offline, ?qafreeze, seed 3, the sim stepped by __synesQA.stepTicks. Edge + SwiftShader: sizes and layout match a phone,
// colours roughly, fps not. Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out, stagesArg = '1,2,windleaf', tiersArg = 'low,medium', orientArg = 'land,port'] = process.argv.slice(2);
if (!build || !out || !fs.existsSync(build)) { console.error('usage: evening-shots.mjs <build dir> <out dir> [stages] [tiers] [orients]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const ORIENT = { land: [844, 390], port: [390, 844] };
const report = []; const t0 = Date.now();

/** draw one frame without sim time (the camera's smoothing already had the stepped time) and read what the renderer drew */
const frame = (page) => page.evaluate(() => { for (let i = 0; i < 6; i++) window.__synesQA.stepTicks(0); const v = window.__synes.view, i = v.renderer.info.render, W = window.__synes.world;
  return { calls: i.calls, tris: i.triangles, fogFar: +v.scene.fog.far.toFixed(2), fogNear: +v.scene.fog.near.toFixed(2), tick: W.tick, at: [+W.player.x.toFixed(2), +W.player.z.toFixed(2)], tele: W.tele.length, exposure: +v.renderer.toneMappingExposure.toFixed(3) }; });
async function snap(page, file) { await page.waitForTimeout(150); const buf = await page.screenshot({ path: path.join(out, file) }); return buf; }

/** ring core pixels and their contrast against the same pixel with the rings hidden (runs in a blank page: PNG -> canvas -> pixels) */
async function ringContrast(pg, withPng, withoutPng) {
  return pg.evaluate(async ([a, b]) => {
    const load = async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const A = await load(a), B = await load(b), W = { orange: [255, 122, 26], red: [255, 51, 85] };
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = (r, g, bb) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bb);
    const acc = { orange: { d: [], c: [] }, red: { d: [], c: [] } };
    for (let i = 0; i < A.length; i += 4) {
      const r = A[i], g = A[i + 1], bl = A[i + 2], dr = r - B[i], dg = g - B[i + 1], db = bl - B[i + 2], diff = Math.hypot(dr, dg, db);
      if (diff < 40) continue;
      const dO = Math.hypot(r - W.orange[0], g - W.orange[1], bl - W.orange[2]), dR = Math.hypot(r - W.red[0], g - W.red[1], bl - W.red[2]);
      if (Math.min(dO, dR) > 70) continue;
      const k = dO <= dR ? 'orange' : 'red', la = L(r, g, bl), lb = L(B[i], B[i + 1], B[i + 2]);
      acc[k].d.push(diff); acc[k].c.push((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05));
    }
    const st = (xs) => { if (!xs.length) return null; const s = [...xs].sort((x, y) => x - y), q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: s.length, min: +s[0].toFixed(2), p05: +q(0.05).toFixed(2), median: +q(0.5).toFixed(2) }; };
    return { orange: { dRGB: st(acc.orange.d), contrast: st(acc.orange.c) }, red: { dRGB: st(acc.red.d), contrast: st(acc.red.c) } };
  }, [withPng.toString('base64'), withoutPng.toString('base64')]);
}

const blank = await browser.newPage();
for (const stage of stagesArg.split(',')) for (const q of tiersArg.split(',')) for (const o of orientArg.split(',')) for (const ev of [0, 1]) {
  const [w, h] = ORIENT[o], tag = `s${stage}-${q}-${o}-${ev ? 'evening' : 'before'}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch {} });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const row = { stage, tier: q, orient: o, evening: !!ev, errors, frames: {} };
  try {
    await page.goto(`${base}?offline&q=${q}&autostart&qafreeze&seed=3&fps=60${stage === '1' ? '' : `&stage=${stage}`}${ev ? '&evening=1' : ''}`);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
    row.ruleset = await page.evaluate(() => window.__synes.world.ruleset);
    await page.evaluate(() => window.__synesQA.stepTicks(20));
    row.frames.camp = await frame(page); await snap(page, `${tag}-camp.png`);
    await page.evaluate(() => { const W = window.__synes.world; W.player.x = 0; W.player.z = -6; window.__synesQA.stepTicks(10); });
    row.frames.edge = await frame(page); await snap(page, `${tag}-edge.png`);
    await page.evaluate(() => { document.querySelector('#btn-auto')?.click(); window.__synesQA.stepTicks(90); });
    row.frames.field = await frame(page); await snap(page, `${tag}-field.png`);
    await page.evaluate(() => {
      const W = window.__synes.world, bt = W.level.boss?.trigger; if (bt) { W.player.x = bt.x; W.player.z = bt.z; }
      let s = -1; for (let i = 0; i < 200; i++) { window.__synesQA.stepTicks(3, false); if (W.bossStarted && s < 0) s = W.tick; if (s >= 0 && W.tick - s >= 75 && W.tele.length) break; } window.__synesQA.stepTicks(1); });
    row.frames.boss = await frame(page); const withRings = await snap(page, `${tag}-boss.png`);
    const hidden = await page.evaluate(() => { const v = window.__synes.view; let n = 0; for (const t of v.teles.values()) { t.m.visible = false; n++; } return n; });
    await frame(page); const noRings = await snap(page, `${tag}-boss-norings.png`);
    await page.evaluate(() => { for (const t of window.__synes.view.teles.values()) t.m.visible = true; });
    row.rings = { hidden, ...(await ringContrast(blank, withRings, noRings)) };
  } catch (e) { errors.push(String(e.message ?? e)); }
  await ctx.close();
  report.push(row);
  const f = row.frames;
  console.log(`${tag}: ${row.ruleset ?? '?'} calls camp ${f.camp?.calls} field ${f.field?.calls} boss ${f.boss?.calls} | rings ${row.rings?.hidden ?? '-'} orange p05 ${row.rings?.orange?.dRGB?.p05 ?? '-'} red p05 ${row.rings?.red?.dRGB?.p05 ?? '-'} | errors ${errors.length} (${((Date.now() - t0) / 1000) | 0}s)`);
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ tool: 'tools/qa/evening-shots.mjs', note: 'Edge + SwiftShader, not a phone; colours approximate, fps not measured', report }, null, 1));
}
await browser.close(); srv.close();
