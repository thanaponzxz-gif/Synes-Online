// forest-ref-A evidence (docs/design/REVIEW-teamA-2026-12-09-art-gap-vs-reference.md par.4): B0 (no flag) / A1 / A2 / A3 / A4 (= ?forestref=1..4)
// at the same seed, ticks, camera and DPR, Low + Medium, portrait 390x844 (HUD-02, the picture team A looked at) and landscape 844x390.
// Frames per page, in this order (the sim is frozen and stepped, so every level sees the same world at the same tick):
//   idle      the stage start + 20 ticks, nothing cast
//   ring      Auto off, skill 2 only, 40 ticks later                                  (one own ring)
//   stack30 / stack60 / stack90   Auto on (the pause-menu switch in HUD-02), 30 / 60 / 90 ticks later (all own skills stacked, as team A's picture)
//   warn-o    a synthetic orange (#FF7A1A) warning in front of the hero, on the stack90 frame
//   warn-r    the same with a red (#FF3355) one
//   warn-ult  the red warning + the ult fired (meter filled), 12 ticks later
//   boss      the boss trigger, the first real warning 2.5 s into the fight (arena centre, arena weight 1)
//   blend     the player held at z -57 (arena weight about .5) with and without a synthetic warning ("blend in / out")
// Per frame: PNG (full), PNG with the 3D only (HUD hidden; the Low vignette overlay stays), draw calls / triangles / lights / passes /
// exposure / light + fog values (summary.json). Warning frames also get the pair "rings hidden" at the same effects time (View.time),
// the input of tools/qa/forestref-rings.mjs (ring contrast on the same pixels, B0 vs level).
//   node tools/qa/forestref-shots.mjs <build dir> <out dir> [levels=0,1,2,3,4] [tiers=low,medium] [orients=port,land] [dsf=1] [scenes=all]
// Edge + SwiftShader (not a phone: sizes and layout match a phone, colours roughly, fps not). Run it through
// C:/SYNES_ASSETS/_locks/heavylock.mjs and set NODE_PATH to the Codex runtime's node_modules (L-027).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out, levelsArg = '0,1,2,3,4', tiersArg = 'low,medium', orientArg = 'port,land', dsfArg = '1', scenesArg = 'all'] = process.argv.slice(2);
if (!build || !out || !fs.existsSync(build)) { console.error('usage: forestref-shots.mjs <build dir> <out dir> [levels] [tiers] [orients] [dsf] [scenes]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const ORIENT = { land: [844, 390], port: [390, 844] };
const DSF = Number(dsfArg) || 1;
const wantScene = (n) => scenesArg === 'all' || scenesArg.split(',').includes(n);
const report = []; const t0 = Date.now();
const LEVEL_NAME = ['B0', 'A1', 'A2', 'A3', 'A4'];

/** HUD hidden = every element above the canvas except the forest-ref vignette overlay (it is part of the 3D picture's grade) */
const hud = (page, show) => page.evaluate((s) => { let st = document.getElementById('qa-nohud'); if (s) { st?.remove(); return; } if (!st) { st = document.createElement('style'); st.id = 'qa-nohud'; st.textContent = 'body > :not(#game):not(#forestref-vignette) { visibility: hidden !important; }'; document.head.append(st); } }, show);
const teles = (page, on) => page.evaluate((show) => { for (const t of window.__synes.view.teles.values()) t.m.visible = show; }, on);
/** one frame drawn by the game's own loop without sim time, and what the renderer drew */
const frame = (page) => page.evaluate(() => { for (let i = 0; i < 6; i++) window.__synesQA.stepTicks(0); const v = window.__synes.view, info = v.renderer.info.render, W = window.__synes.world;
  let lights = 0; v.scene.traverse((o) => { if (o.isLight && o.visible) lights++; });
  const passes = v.post ? v.post.composer.passes.filter((p) => p.enabled).length : 1;
  const fi = v.frInfo ? v.frInfo() : null, ov = document.getElementById('forestref-vignette');
  return { calls: info.calls, tris: info.triangles, lights, passes, post: !!v.post, shadows: v.renderer.shadowMap.enabled, atmosW: +v.atmosW.toFixed(3), fogNear: +v.scene.fog.near.toFixed(2), fogFar: +v.scene.fog.far.toFixed(2), fogColor: v.scene.fog.color.getHexString(),
    exposure: +v.renderer.toneMappingExposure.toFixed(4), hemiI: +v.hemi.intensity.toFixed(3), hemiSky: v.hemi.color.getHexString(), hemiGround: v.hemi.groundColor.getHexString(), sunI: +v.sun.intensity.toFixed(3), sun: v.sun.color.getHexString(),
    sunDir: [+v.sun.position.x.toFixed(2), +v.sun.position.y.toFixed(2), +v.sun.position.z.toFixed(2)], sunTarget: [+v.sun.target.position.x.toFixed(2), +v.sun.target.position.y.toFixed(2), +v.sun.target.position.z.toFixed(2)],
    toneId: v.tone.id, grass: [v.tone.grassA, v.tone.grassB], path: [v.tone.path, v.tone.pathEdge], tick: W.tick, at: [+W.player.x.toFixed(2), +W.player.z.toFixed(2)], tele: W.tele.length,
    fr: fi, overlay: ov ? { opacity: ov.style.opacity, parent: ov.parentElement?.tagName, prev: ov.previousElementSibling?.id, next: ov.nextElementSibling?.id } : null,
    layered: window.__layeredFx?.snapshot?.().tris ?? null, knightSprites: window.__knightSprites?.count?.() ?? null,
    fxMeshes: (() => { const out = []; const vis = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; v.scene.traverse((o) => { if (o.isMesh && o.renderOrder > 0 && o.material && o.material.transparent && vis(o)) { const g = o.geometry, n = g.drawRange.count !== Infinity ? g.drawRange.count : (g.index ? g.index.count : g.attributes.position.count); if (n > 0 && !o.isInstancedMesh) out.push(`${o.name || o.type}#${o.renderOrder}:${n}`); } }); return out; })() }; });
async function snap(page, file) { await page.waitForTimeout(150); return page.screenshot({ path: path.join(out, file) }); }
/** the hero's screen spot (body centre, 1 m up) and where each live warning's centre lands, for the crops and the pairs */
const spots = (page) => page.evaluate(() => { const v = window.__synes.view, W = window.__synes.world, pv = v.actors.get(W.player.id); let hero = null;
  const pj = (x, y, z) => { const p = pv.root.position.clone().set(x, y, z).project(v.camera); return [Math.round((p.x + 1) / 2 * innerWidth), Math.round((1 - p.y) / 2 * innerHeight)]; };
  if (pv) hero = pj(pv.root.position.x, pv.root.position.y + 1, pv.root.position.z);
  return { time: +v.time.toFixed(4), tick: W.tick, hero, warn: W.tele.map((t) => ({ id: t.id, atk: t.atk.id, at: pj(t.x, 0, t.z), r: t.r })) }; });

/** ring core pixels and their contrast against the same pixel with the rings hidden (runs in a blank page: PNG -> canvas -> pixels) */
async function ringContrast(pg, withPng, withoutPng) {
  return pg.evaluate(async ([a, b]) => {
    const load = async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const A = await load(a), B = await load(b), W = { orange: [255, 122, 26], red: [255, 51, 85] };
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = (r, g, bb) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bb);
    const acc = { orange: { d: [], c: [] }, red: { d: [], c: [] } };
    for (let i = 0; i < A.length; i += 4) {
      const r = A[i], g = A[i + 1], bl = A[i + 2], diff = Math.hypot(r - B[i], g - B[i + 1], bl - B[i + 2]);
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

/** a synthetic warning (QA only: pushed into the world's list like the sim's, the sim itself is frozen and never reads it back) */
const addWarn = (page, kind, dz = -2.6) => page.evaluate(([kind, dz]) => { const W = window.__synes.world, p = W.player;
  W.tele.length = 0; // only ours
  W.tele.push({ id: 9000 + (kind === 'heavy' ? 1 : 0), owner: -1, atk: { id: kind === 'heavy' ? 'slam' : 'swipe', heavy: kind === 'heavy' }, enemyTh: 'QA', shape: 'circle', x: p.x + 0.6, z: p.z + dz, dx: 0, dz: -1, r: 2.6, w: 2.6, cos: 0.5, t: 16, total: 30, area: true }); }, [kind, dz]);
const clearWarn = (page) => page.evaluate(() => { window.__synes.world.tele.length = 0; });
const press = (page, id) => page.evaluate((i) => { const el = document.getElementById(i); el?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch' })); el?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch' })); return !!el; }, id);

const blank = await browser.newPage();
for (const tier of tiersArg.split(',')) for (const o of orientArg.split(',')) for (const L of levelsArg.split(',').map(Number)) {
  const [w, h] = ORIENT[o], tag = `${tier}-${o}-${LEVEL_NAME[L]}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); localStorage.removeItem('synes.hudskin'); localStorage.removeItem('synes.hud02.rail'); } catch {} });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const url = `${base}?offline&q=${tier}&autostart&qafreeze&seed=3&fps=60${o === 'port' ? '&hud=02' : ''}${L ? `&forestref=${L}` : ''}`;
  const row = { tag, tier, orient: o, level: LEVEL_NAME[L], url: url.replace(base, '/'), viewport: [w, h], dsf: DSF, errors, frames: {}, state: {}, rings: {} };
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
    row.ruleset = await page.evaluate(() => window.__synes.world.ruleset);
    row.dpr = await page.evaluate(() => ({ devicePixelRatio: devicePixelRatio, drawingBuffer: [innerWidth, innerHeight].map((x) => x * Math.min(devicePixelRatio, window.__synes.view.q.maxPixelRatio)), pixelRatio: window.__synes.view.pixelRatio }));
    const grab = async (name, withPair = false) => {
      if (!wantScene(name)) return;
      row.frames[name] = await frame(page); row.state[name] = await spots(page);
      await snap(page, `${tag}-${name}.png`);
      await hud(page, false); const a = await snap(page, `${tag}-${name}-3d.png`);
      if (withPair) { await teles(page, false); const b = await snap(page, `${tag}-${name}-3d-norings.png`); row.state[name].pairTime = (await spots(page)).time; await teles(page, true); row.rings[name] = await ringContrast(blank, a, b); }
      await hud(page, true);
    };
    await page.evaluate(() => window.__synesQA.stepTicks(20));
    await grab('idle');
    await press(page, 'btn-skill2'); await page.evaluate(() => window.__synesQA.stepTicks(40));
    await grab('ring');
    await page.evaluate(() => { const c = document.querySelector('#h2-chk-auto'); if (c) { c.checked = true; c.dispatchEvent(new Event('change')); } else document.querySelector('#btn-auto')?.click(); });
    await page.evaluate(() => window.__synesQA.stepTicks(30)); await grab('stack30');
    await page.evaluate(() => window.__synesQA.stepTicks(30)); await grab('stack60');
    await page.evaluate(() => window.__synesQA.stepTicks(30)); await grab('stack90');
    await addWarn(page, 'normal'); await grab('warn-o', true);
    await addWarn(page, 'heavy'); await grab('warn-r', true);
    await page.evaluate(() => { const W = window.__synes.world; if (W.ns) W.ns.meter = 100; });
    await press(page, 'btn-ult'); await page.keyboard.press('Digit4'); await page.evaluate(() => window.__synesQA.stepTicks(12));
    await addWarn(page, 'heavy'); await grab('warn-ult', true);
    await clearWarn(page); await page.evaluate(() => window.__synesQA.stepTicks(1));
    // the blend: the arena weight about .5 (the player held at z -57; the stage-1 arena is at z -76, ramp -52 .. -62)
    await page.evaluate(() => { const W = window.__synes.world; W.player.x = 0; W.player.z = -57; window.__synesQA.stepTicks(24); });
    await grab('blend'); await addWarn(page, 'normal'); await grab('blend-warn', true); await clearWarn(page);
    // the boss arena centre: the boss trigger, the first real warning 2.5 s into the fight
    await page.evaluate(() => { const W = window.__synes.world, bt = W.level.boss?.trigger; if (bt) { W.player.x = bt.x; W.player.z = bt.z; }
      let s = -1; for (let i = 0; i < 200; i++) { window.__synesQA.stepTicks(3, false); if (W.bossStarted && s < 0) s = W.tick; if (s >= 0 && W.tick - s >= 75 && W.tele.length) break; } window.__synesQA.stepTicks(1); });
    await grab('boss', true);
  } catch (e) { errors.push(String(e.message ?? e)); }
  await ctx.close();
  report.push(row);
  const f = row.frames, r = (n, k) => row.rings[n]?.[k]?.contrast?.p05 ?? '-';
  console.log(`${tag}: calls idle ${f.idle?.calls} stack90 ${f.stack90?.calls} boss ${f.boss?.calls} | tris ${f.idle?.tris}/${f.stack90?.tris} | lights ${f.idle?.lights} passes ${f.idle?.passes} | warn-o ${r('warn-o', 'orange')} warn-r ${r('warn-r', 'red')} boss o ${r('boss', 'orange')} r ${r('boss', 'red')} | errors ${errors.length} (${((Date.now() - t0) / 1000) | 0}s)`);
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ tool: 'tools/qa/forestref-shots.mjs', note: 'Edge + SwiftShader, not a phone; colours approximate, fps not measured', report }, null, 1));
}
await browser.close(); srv.close();
