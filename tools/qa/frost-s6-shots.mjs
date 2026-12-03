// DES-023 S6 "คุกน้ำแข็ง" + the frost lake's monsters (2026-12-04): shots from the REAL in-game camera of a static build, and a
// pixel check that other stages did not change.
//   node tools/qa/frost-s6-shots.mjs shots <build dir> <outDir> [tiers=low,medium]     (ONLY=monsters: the monster frames only)
//   node tools/qa/frost-s6-shots.mjs same <build dir A> <build dir B> <outDir> [tiers=low,medium]
// The build must be a Seyrin offline build (SYNES_SEYRIN_PUBLIC=1): ?stage=2 opens the frost lake. The sim is frozen (?qafreeze)
// and only advances through window.__synesQA.stepTicks, so the same ticks give the same picture; the QA moves the player / boss by
// writing the world (like stage2-frost-shots.mjs) and forces S6 with world.bossNext (the sim's own "forced next move" field).
// `same`: stage 1 (no ?stage) and ?stage=windleaf at fixed spots and ticks in both builds, the 3D canvas compared pixel by pixel
// (the HUD is DOM with real-time CSS fades, so it is left out; the renderer's Math.random is seeded the same in both).
// LIMITS: Edge / Chromium + SwiftShader (software GPU) on a PC: not a phone; draw calls / triangles transfer, frame time does not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'x') : import.meta.url)('playwright')); }
const [mode, ...rest] = process.argv.slice(2);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
async function serve(dir) {
  const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { srv, base: `http://127.0.0.1:${srv.address().port}/` };
}
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let browser;
try { browser = await chromium.launch({ args: ARGS }); } catch { browser = await chromium.launch({ args: ARGS, executablePath: edge }); }
const errors = [];

async function open(base, tier, q, seeded = false) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  // `same`: the renderer's own Math.random (particles) is seeded so two runs draw the same; the sim never uses it (ADR-002)
  // and the game's own frame loop is stopped once it plays (it keeps drawing while the sim is frozen, as often as real time allows,
  // and some drawing takes random numbers per frame): only the QA steps draw, the same number of times in both builds
  if (seeded) await ctx.addInitScript(() => {
    let a = 12345; window.__qaSeed = (s) => { a = s | 0; };
    Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const raf = window.requestAnimationFrame.bind(window); window.__qaBlockRaf = false;
    window.requestAnimationFrame = (f) => (window.__qaBlockRaf ? 0 : raf(f));
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${tier} ${q}: ${e.message}`));
  await page.goto(`${base}?offline&seed=1&q=${tier}&autostart&qafreeze&party=0${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world, null, { timeout: 180000 });
  if (seeded) { await page.waitForTimeout(1500); await page.evaluate(() => { window.__qaBlockRaf = true; }); await page.waitForTimeout(200); await page.evaluate(() => window.__qaSeed(777)); }
  await page.evaluate(() => window.__synesQA.stepTicks(0));
  return { ctx, page };
}
const step = (page, n, draw = true) => page.evaluate(([k, d]) => window.__synesQA.stepTicks(k, d), [n, draw]);
const tp = (page, x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => { const w = window.__synes.world, p = w.player; p.x = x; p.z = z; p.fx = 0; p.fz = -1; window.__synes.view.camYaw = yaw; }, [x, z, yaw]);
async function info(page) {
  return page.evaluate(() => {
    const v = window.__synes.view, w = window.__synes.world;
    v.renderer.info.reset(); v.renderer.info.autoReset = false;
    v.render(w, 1, 0); const i = v.renderer.info.render, out = { calls: i.calls, tris: i.triangles };
    v.renderer.info.autoReset = true;
    const looks = {}; for (const [, a] of v.actors ?? []) if (a.lib) { const k = `${a.a.group}/${a.a.kind}`; looks[k] = a.lib.species; }
    return { ...out, tick: w.tick, ruleset: w.ruleset, boss: w.bossStarted ? { state: w.boss.state, atk: w.boss.atk, phase: w.phase } : null,
      tele: w.tele.map((t) => `${t.atk.id}:${t.shape}:${(1 - t.t / t.total).toFixed(2)}`), prison: !!w.hy?.prison, chunks: w.hy?.shards?.length ?? 0, looks, fx: window.__hymarFx?.last?.() ?? null };
  });
}

// ---------------------------------------------------------------- shots: S6 + monsters
async function shots(build, out, tiers) {
  fs.mkdirSync(out, { recursive: true });
  const { srv, base } = await serve(build), report = { build: path.basename(build), size: '844x390', seed: 1, note: 'Edge/Chromium + SwiftShader on a PC, not a phone', shots: [] };
  const shoot = async (page, name, extra = {}) => {
    await page.waitForTimeout(200);
    const i = await info(page);
    await page.screenshot({ path: path.join(out, name + '.png') });
    report.shots.push({ name, ...i, ...extra }); console.log(name, i.calls, i.tris, i.tele.join(' '), JSON.stringify(i.looks));
  };
  // until a warning of `id` is `fill` full (or the boss is in `state`), the QA player never falls
  const until = (page, pred, max = 30 * 25) => page.evaluate(([src, max]) => {
    const w = window.__synes.world, f = new Function('w', `return (${src})(w)`);
    for (let n = 0; n < max; n++) { if (f(w)) { window.__synesQA.stepTicks(0); return n; } w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); }
    window.__synesQA.stepTicks(0); return -1;
  }, [pred.toString(), max]);
  for (const tier of tiers) {
    // monsters of the lake (picture only): one look per group + kind, from the frost species
    for (const [scene, x, z, yaw] of [['m1-trail', 3, -6.5, 0], ['m2-trail-thorn', 1, -18.5, 0], ['m3-clearing', 1.5, -32.5, 0], ['m4-hollow', -14, -40, 2.214], ['m5-clearing-thorn', 6, -40.5, 0]]) {
      const { ctx, page } = await open(base, tier, '&stage=2');
      await tp(page, x, z, yaw); await step(page, 3); await step(page, 20);
      await shoot(page, `${scene}-${tier}`);
      await ctx.close();
    }
    if (process.env.ONLY === 'monsters') continue; // (a build without S6: the monster frames only, for before / after numbers)
    // the boss fight, phase 2
    const { ctx, page } = await open(base, tier, '&stage=2&start=boss');
    await tp(page, 2, -79); await step(page, 2);
    await page.evaluate(() => { const w = window.__synes.world; for (let n = 0; n < 75; n++) window.__synesQA.stepTicks(1, false); w.boss.hp = Math.floor(w.boss.maxHp * 0.45); });
    await until(page, (w) => w.phase === 2 && w.boss.state === 'approach', 900);
    // S6 close: the leap back, then the walls
    await page.evaluate(() => { const w = window.__synes.world, b = w.boss; w.player.x = 2; w.player.z = -81; b.x = 2; b.z = -84.6; b.state = 'approach'; b.st = 0.01; w.bossNext = 'ice_prison'; w.p2Moves = 0; });
    await until(page, (w) => w.boss.state === 'prison_leap' && w.boss.st < 0.2, 60);
    await shoot(page, `s6a-leap-${tier}`);
    await until(page, (w) => w.tele.some((t) => t.atk.id === 'ice_prison' && 1 - t.t / t.total >= 0.12), 60);
    await shoot(page, `s6b-walls-${tier}`);
    await until(page, (w) => w.tele.some((t) => t.atk.id === 'ice_prison' && 1 - t.t / t.total >= 0.7), 60);
    await shoot(page, `s6c-warning-${tier}`);
    await until(page, (w) => !w.hy.prison, 60); await step(page, 3);
    await shoot(page, `s6d-burst-${tier}`);
    // the chunks against S2: the player stands right behind one as the boss sees it
    await page.evaluate(() => { const w = window.__synes.world, b = w.boss, s = w.hy.shards[0]; if (!s) return; const l = Math.hypot(s.x - b.x, s.z - b.z), ux = (s.x - b.x) / l, uz = (s.z - b.z) / l; w.player.x = s.x + ux * (s.r + w.player.r + 0.25); w.player.z = s.z + uz * (s.r + w.player.r + 0.25); });
    await until(page, (w) => w.tele.some((t) => t.atk.id === 'ice_lances' && 1 - t.t / t.total >= 0.6), 120);
    await shoot(page, `s6e-cover-${tier}`);
    await until(page, (w) => !w.tele.some((t) => t.atk.id === 'ice_lances'), 60); await step(page, 3);
    await shoot(page, `s6f-lance-blocked-${tier}`);
    // S6 far: the walls rise at once; the QA player stands in an exit gap (out of the red)
    await page.evaluate(() => { const w = window.__synes.world, b = w.boss; for (let n = 0; n < 200 && (w.tele.length || w.boss.state !== 'approach'); n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } w.player.x = 2; w.player.z = -82; b.x = 2; b.z = -90; b.state = 'approach'; b.st = 0.01; w.bossNext = 'ice_prison'; });
    await until(page, (w) => w.tele.some((t) => t.atk.id === 'ice_prison' && 1 - t.t / t.total >= 0.45), 60);
    await page.evaluate(() => { const w = window.__synes.world, t = w.tele.find((x) => x.atk.id === 'ice_prison'); if (t?.exits?.length) { w.player.x = t.exits[0].x; w.player.z = t.exits[0].z; } });
    await step(page, 1);
    await shoot(page, `s6g-exit-${tier}`);
    await ctx.close();
  }
  report.errors = errors;
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  console.log('errors', errors.length, errors.slice(0, 5));
  srv.close();
}

// ---------------------------------------------------------------- same: other stages unchanged, pixel by pixel
async function same(a, b, out, tiers) {
  fs.mkdirSync(out, { recursive: true });
  const A = await serve(a), B = await serve(b), report = { a: path.basename(a), b: path.basename(b), cases: [] };
  const cases = [['stage1-camp', '', 0, -2, 0, 40], ['stage1-clearing', '', 2, -40, 0, 40], ['stage1-boss', '&start=boss', 2, -79, 0, 120], ['windleaf-camp', '&stage=windleaf', 0, 1.5, 0, 40], ['windleaf-lake', '&stage=windleaf', 2, -35.5, 0, 40], ['windleaf-boss', '&stage=windleaf&start=boss', 2, -79, 0, 120]];
  const cmp = await browser.newPage();
  for (const tier of tiers) for (const [name, q, x, z, yaw, ticks] of cases) {
    const pics = [];
    for (const S of [A, B]) {
      const { ctx, page } = await open(S.base, tier, q, true);
      await tp(page, x, z, yaw); await step(page, 2);
      await page.evaluate((n) => { const w = window.__synes.world; for (let i = 0; i < n; i++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } window.__synesQA.stepTicks(0); }, ticks);
      await page.waitForTimeout(200);
      const i = await info(page);
      pics.push({ png: await page.locator('canvas').first().screenshot(), i }); // the 3D scene only: the HUD's CSS fades run on real time
      await ctx.close();
    }
    const diff = await cmp.evaluate(async ([p, q]) => {
      const load = (b64) => new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/png;base64,' + b64; });
      const [x, y] = await Promise.all([load(p), load(q)]);
      const c = document.createElement('canvas'); c.width = x.width; c.height = x.height; const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(x, 0, 0); const dx = g.getImageData(0, 0, c.width, c.height).data; g.clearRect(0, 0, c.width, c.height); g.drawImage(y, 0, 0); const dy = g.getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 0; i < dx.length; i += 4) if (dx[i] !== dy[i] || dx[i + 1] !== dy[i + 1] || dx[i + 2] !== dy[i + 2]) n++;
      return { pixels: c.width * c.height, differ: n };
    }, [pics[0].png.toString('base64'), pics[1].png.toString('base64')]);
    const rec = { name: `${name}-${tier}`, ...diff, a: { calls: pics[0].i.calls, tris: pics[0].i.tris, ruleset: pics[0].i.ruleset }, b: { calls: pics[1].i.calls, tris: pics[1].i.tris, ruleset: pics[1].i.ruleset } };
    report.cases.push(rec); console.log(JSON.stringify(rec));
    if (diff.differ) { fs.writeFileSync(path.join(out, `${rec.name}-a.png`), pics[0].png); fs.writeFileSync(path.join(out, `${rec.name}-b.png`), pics[1].png); }
  }
  report.errors = errors;
  fs.writeFileSync(path.join(out, 'same.json'), JSON.stringify(report, null, 1));
  console.log('errors', errors.length, errors.slice(0, 5));
  A.srv.close(); B.srv.close();
}

if (mode === 'shots') await shots(rest[0], rest[1], (rest[2] ?? 'low,medium').split(','));
else if (mode === 'same') await same(rest[0], rest[1], rest[2], (rest[3] ?? 'low,medium').split(','));
else console.error('usage: frost-s6-shots.mjs shots <build> <out> [tiers] | same <buildA> <buildB> <out> [tiers]');
await browser.close();
