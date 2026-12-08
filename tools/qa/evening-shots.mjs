// DES-046 §7 items 1, 2 and 4: before (no flag) / after (`?evening=1`) at the same seed, ticks, player spot, camera and DPR, on the three
// stages (meadow 1, frost 2, windleaf), Low + Medium, landscape 844x390 + portrait 390x844. Per page, in order:
//   camp    : the stage start (20 ticks)                       edge  : the camp -> field crossing (the player put 6 m south of the camp)
//   field   : Auto on 3 s                                      boss  : at the boss trigger, the first warning 2.5 s into the fight
//   boss-3d / boss-3d-norings : the same frame, 3D only (HUD hidden), rings shown / hidden: the ring contrast pair (DES-046 §3)
//   edge    : the same warning frame with the arena weight held at 0.5 (View.qaAtmosW: the arena edge's blend), + its no-ring pair
//   (team A review 2026-12-08: the ring numbers at the arena edge too; lights / post pass per frame; `cams=wide` for the wide camera)
// Numbers in summary.json: draw calls / triangles of each frame (Low must not change), fog far, and the ring contrast of the warning frame:
// pixels of the composite near a reserved warning colour (within 70) that changed by >= 40 when the rings were hidden = the ring's core
// line; per colour min / p05 / median of dRGB(with, without) and of the luminance contrast (L1 + .05) / (L2 + .05), linear sRGB.
//   node tools/qa/evening-shots.mjs <build dir> <out dir> [stages=1,2,windleaf] [tiers=low,medium] [orients=land,port] [cams=default|wide]
// Deterministic: offline, ?qafreeze, seed 3, the sim stepped by __synesQA.stepTicks. Edge + SwiftShader: sizes and layout match a phone,
// colours roughly, fps not. Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out, stagesArg = '1,2,windleaf', tiersArg = 'low,medium', orientArg = 'land,port', camsArg = 'default'] = process.argv.slice(2);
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
/** team A review 2026-12-09 B1: the ring pairs are measured on the 3D picture alone. The HTML HUD on top (hint banners, skill buttons that
 *  go see-through over a warning) changes on wall-clock timers, so it differed between runs and its pixels were counted as "ring" pixels.
 *  Hidden: every element above the canvas. The hidden-ring frame is drawn by the game's own loop with dt 0 (frozen), so the effects' clock
 *  (View.time: the ring pulse, particles, grass) is the same in the pair and in before / evening (ringState in summary.json shows it). */
const hud = (page, on) => page.evaluate((show) => { let s = document.getElementById('qa-nohud'); if (show) { s?.remove(); return; } if (!s) { s = document.createElement('style'); s.id = 'qa-nohud'; s.textContent = 'body > :not(#game) { visibility: hidden !important; }'; document.head.append(s); } }, on);
const teles = (page, on) => page.evaluate((show) => { for (const t of window.__synes.view.teles.values()) t.m.visible = show; }, on);
/** the ring animation's inputs (time, progress, colour) and the hero's screen spot (body centre, 1 m up), for the lock check and the crops */
const ringState = (page) => page.evaluate(() => { const v = window.__synes.view, W = window.__synes.world, pv = v.actors.get(W.player.id);
  let hero = null; if (pv) { const p = pv.root.position.clone(); p.y += 1; p.project(v.camera); hero = [Math.round((p.x + 1) / 2 * innerWidth), Math.round((1 - p.y) / 2 * innerHeight)]; }
  return { time: +v.time.toFixed(4), tick: W.tick, hero, rings: [...v.teles.values()].map((t) => ({ id: t.t.id, atk: t.t.atk.id, uTime: +t.mat.uniforms.uTime.value.toFixed(4), uProg: +t.mat.uniforms.uProg.value.toFixed(4), color: t.mat.uniforms.uColor.value.getHexString() })) }; });

/** draw one frame without sim time (the camera's smoothing already had the stepped time) and read what the renderer drew */
const frame = (page) => page.evaluate(() => { for (let i = 0; i < 6; i++) window.__synesQA.stepTicks(0); const v = window.__synes.view, i = v.renderer.info.render, W = window.__synes.world;
  let lights = 0; v.scene.traverse((o) => { if (o.isLight && o.visible) lights++; });
  return { calls: i.calls, tris: i.triangles, lights, post: !!v.post, shadows: v.renderer.shadowMap.enabled, atmosW: +v.atmosW.toFixed(3), fogFar: +v.scene.fog.far.toFixed(2), fogNear: +v.scene.fog.near.toFixed(2), tick: W.tick, at: [+W.player.x.toFixed(2), +W.player.z.toFixed(2)], tele: W.tele.length, exposure: +v.renderer.toneMappingExposure.toFixed(3) }; });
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
for (const cam of camsArg.split(',')) for (const stage of stagesArg.split(',')) for (const q of tiersArg.split(',')) for (const o of orientArg.split(',')) for (const ev of [0, 1]) {
  const [w, h] = ORIENT[o], tag = `s${stage}-${q}-${o}${cam === 'default' ? '' : '-' + cam}-${ev ? 'evening' : 'before'}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch {} });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const row = { stage, tier: q, orient: o, cam, evening: !!ev, errors, frames: {} };
  try {
    await page.goto(`${base}?offline&q=${q}&autostart&qafreeze&seed=3&fps=60${stage === '1' ? '' : `&stage=${stage}`}${ev ? '&evening=1' : ''}${cam === 'default' ? '' : `&cam=${cam}`}`);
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
    row.frames.boss = await frame(page); await snap(page, `${tag}-boss.png`); // with the HUD: what the player sees
    // the measured pair: 3D only, rings shown / hidden at the same effects time (see `hud` above)
    const pair = async (name) => { await hud(page, false); const st = await ringState(page); const w = await snap(page, `${tag}-${name}-3d.png`); await teles(page, false); const n = await snap(page, `${tag}-${name}-3d-norings.png`); const st2 = await ringState(page); await teles(page, true); await hud(page, true); return { st: { ...st, pairSameTime: st.time === st2.time }, w, n }; };
    const b = await pair('boss'); row.ringState = { boss: b.st };
    row.rings = { hidden: b.st.rings.length, ...(await ringContrast(blank, b.w, b.n)) };
    // the arena edge: the same warning, the arena weight held at 0.5 (blend of the stage tone and the arena's own)
    await page.evaluate(() => { window.__synes.view.qaAtmosW = 0.5; });
    row.frames.edgeBoss = await frame(page); await snap(page, `${tag}-arenaedge.png`);
    const e = await pair('arenaedge'); row.ringState.arenaedge = e.st;
    await page.evaluate(() => { window.__synes.view.qaAtmosW = null; });
    row.ringsEdge = await ringContrast(blank, e.w, e.n);
  } catch (e) { errors.push(String(e.message ?? e)); }
  await ctx.close();
  report.push(row);
  const f = row.frames;
  console.log(`${tag}: ${row.ruleset ?? '?'} calls camp ${f.camp?.calls} field ${f.field?.calls} boss ${f.boss?.calls} lights ${f.camp?.lights}/${f.boss?.lights} post ${f.camp?.post} | rings ${row.rings?.hidden ?? '-'} orange p05 ${row.rings?.orange?.dRGB?.p05 ?? '-'}/${row.rings?.orange?.contrast?.p05 ?? '-'} red ${row.rings?.red?.dRGB?.p05 ?? '-'}/${row.rings?.red?.contrast?.p05 ?? '-'} | edge orange ${row.ringsEdge?.orange?.contrast?.p05 ?? '-'} red ${row.ringsEdge?.red?.contrast?.p05 ?? '-'} | errors ${errors.length} (${((Date.now() - t0) / 1000) | 0}s)`);
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ tool: 'tools/qa/evening-shots.mjs', note: 'Edge + SwiftShader, not a phone; colours approximate, fps not measured', report }, null, 1));
}
// contact sheet: before | after, Low landscape camp / field / boss per stage (+ the arena edge), for team A
try {
  const pairs = []; for (const stage of stagesArg.split(',')) for (const f of ['camp', 'field', 'boss', 'arenaedge']) {
    const tag = `s${stage}-${tiersArg.split(',')[0]}-${orientArg.split(',')[0]}${camsArg.split(',')[0] === 'default' ? '' : '-' + camsArg.split(',')[0]}`;
    const a = path.join(out, `${tag}-before-${f}.png`), b = path.join(out, `${tag}-evening-${f}.png`);
    if (fs.existsSync(a) && fs.existsSync(b)) pairs.push({ cap: `${tag} · ${f}`, a: fs.readFileSync(a).toString('base64'), b: fs.readFileSync(b).toString('base64') });
  }
  const sheet = await browser.newPage({ viewport: { width: 1720, height: 900 } });
  await sheet.setContent('<html><body style="margin:0;background:#18212b;color:#eee;font:14px sans-serif"><h2 style="margin:8px">DES-046 before | ?evening=1 (team A review 2026-12-08 fixes)</h2><main></main></body></html>');
  await sheet.evaluate((ps) => { const m = document.querySelector('main'); for (const p of ps) { const d = document.createElement('div'); d.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:4px 8px'; d.innerHTML = `<div style="grid-column:1/3">${p.cap}</div><img style="width:100%" src="data:image/png;base64,${p.a}"><img style="width:100%" src="data:image/png;base64,${p.b}">`; m.append(d); } }, pairs);
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await sheet.screenshot({ path: path.join(out, `contact-sheet-${tiersArg.split(',')[0]}-${orientArg.split(',')[0]}-${camsArg.split(',')[0]}.png`), fullPage: true });
} catch (e) { console.log('sheet failed', e.message); }
await browser.close(); srv.close();
