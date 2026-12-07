// DES-043 pack leader shots + measurements from the REAL in-game camera (dev server, ?leader=1).
//   node tools/qa/pack-leader-shots.mjs <base url of a dev server> <outDir> [--tiers low,medium] [--sizes 844x390,390x844]
// Same seed (1) and tick counts every run: ?ruleset=ninja-roam-1[&stage=2]&leader=1&offline&seed=1&q=<tier>&autostart&qafreeze&placeholder
// &party=0; the sim only advances through window.__synesQA.stepTicks; the player is moved by writing world.player (QA teleport, as
// stage2-frost-shots.mjs). Scenes:
//   s1-crowncap / s2-frostcrown / s3-fangleaf: the player 3 m in front of a pack (stage 1 meadowS, stage 2 trail, wind-leaf ford): the pack
//     wakes; stepped until the leader's skill ring is about half full (the minions keep their own rounds).
//   size: one leader and one minion of the same kind side by side at the middle of the screen, idle (QA teleport of the two actors
//     only, frozen sim): their on-screen height in px from every drawn vertex (skinned: after the bones), projected by the real camera
//     (DES-043 §5: 48 px vs 32 px at 844x390, default camera). A box from geometry.boundingBox is wrong for skinned models (bind pose).
//   budget (Low only, landscape): every leader of the stage put in view + 2 leader rings: draw calls / triangles with and without the
//     leaders' pictures and with and without the rings (DES-043 §8: <= 14 calls / 21,000 tris for the leaders, <= 2 calls / 256 tris
//     for 2 rings). Output: <outDir>/<scene>-<WxH>-<tier>.png + report.json.
// --only size: re-measure the size scenes only (the pack scenes run without their pictures, no budget); merged into report.json.
// LIMITS: Chromium headless + SwiftShader (software GPU) on a PC, not a phone: no frame-time numbers are taken from it.
import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'x') : import.meta.url)('playwright')); }
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const valued = new Set(['--tiers', '--sizes', '--only']);
const pos = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
const base = pos[0] || 'http://127.0.0.1:5197', outDir = pos[1] || 'tools/qa/out/pack-leader';
const tiers = opt('tiers', 'low,medium').split(','), sizes = opt('sizes', '844x390,390x844').split(',').map((s) => s.split('x').map(Number));
const ONLY = opt('only', '');
fs.mkdirSync(outDir, { recursive: true });
const report = { base, seed: 1, generatedAt: new Date().toISOString(), note: 'Chromium headless + SwiftShader on a PC, not a real device', shots: [], size: [], budget: [], errors: [] };
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: process.env.PW_EDGE || (fs.existsSync(EDGE) ? EDGE : undefined), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const STAGE = { 1: ['', 'ninja-roam-3'], 2: ['&stage=2', 'ninja-stage2-3'], windleaf: ['&stage=windleaf', 'ninja-windleaf-2'] };
async function open(W, H, tier, stage) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 1000, hasTouch: W < 1000 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${W}x${H} ${tier}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404 \(Not Found\)/.test(m.text())) report.errors.push(`console ${W}x${H} ${tier}: ${m.text()}`); });
  await page.goto(`${base}/?ruleset=ninja-roam-1${STAGE[stage][0]}&leader=1&offline&seed=1&q=${tier}&autostart&qafreeze&placeholder&party=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world, null, { timeout: 180000 });
  await page.evaluate(() => window.__synesQA.stepTicks(0));
  const rs = await page.evaluate(() => window.__synes.world.ruleset);
  if (rs !== STAGE[stage][1]) throw new Error(`wrong ruleset ${rs}`);
  return { ctx, page };
}
const step = (page, n, draw = true) => page.evaluate(([k, d]) => window.__synesQA.stepTicks(k, d), [n, draw]);
/** draw frames without stepping the sim, so the camera settles on a teleported player (nothing moves, nothing wakes) */
const settle = (page, n = 40) => page.evaluate((n) => { const v = window.__synes.view, w = window.__synes.world; for (let i = 0; i < n; i++) v.render(w, 1, 1 / 30); }, n);
const info = (page) => page.evaluate(() => {
  const v = window.__synes.view, w = window.__synes.world;
  v.renderer.info.reset(); v.renderer.info.autoReset = false; v.render(w, 1, 0);
  const i = v.renderer.info.render, out = { calls: i.calls, tris: i.triangles }; v.renderer.info.autoReset = true;
  return { ...out, tick: w.tick, tele: w.tele.map((t) => `${t.atk.id}:${t.shape}:${(1 - t.t / t.total).toFixed(2)}${t.red !== undefined && t.t <= t.red / 30 + 1e-6 ? ':red' : ''}`) };
});
async function shoot(page, name, extra = {}) {
  await page.waitForTimeout(250);
  const i = await info(page);
  await page.screenshot({ path: path.join(outDir, name + '.png'), timeout: 180000 });
  report.shots.push({ name, ...i, ...extra });
  console.log(name, i.calls, i.tris, i.tele.join(' '));
}

/** the player `d` m in front (+z, toward the camera) of pack `k`'s leader; step until its skill ring is ~half full */
async function packScene(page, k, d, name, picture = true) {
  const r = await page.evaluate(([k, d]) => {
    const w = window.__synes.world, pk = w.packList()[k], L = pk.members.find((m) => m.lead), p = w.player;
    p.x = L.x; p.z = L.z + d; p.fx = 0; p.fz = -1;
    return { lead: L.lead, id: L.id };
  }, [k, d]);
  let half = false;
  for (let i = 0; i < 300 && !half; i++) {
    await step(page, 1, false);
    half = await page.evaluate((id) => { const w = window.__synes.world, R = w.leaderRound(id); if (!R?.skill) return false; const k = w.tick - 1 - R.t0; w.player.hp = w.player.maxHp; return k >= Math.floor(R.hit / 2); }, r.id);
  }
  await step(page, 1); // draw
  if (picture) await shoot(page, name, { lead: r.lead, skillRingHalf: half });
}

/** leader + minion of the same kind side by side at the screen's middle, idle; their height in px */
async function sizeScene(page, W, H, tier, k) {
  const res = await page.evaluate(([k, W, H]) => {
    const w = window.__synes.world, v = window.__synes.view, same = (q) => q.members.some((m) => !m.lead && m.kind === q.members.find((x) => x.lead).kind);
    const pk = same(w.packList()[k]) ? w.packList()[k] : w.packList().find(same), L = pk.members.find((m) => m.lead), M = pk.members.find((m) => !m.lead && m.kind === L.kind);
    const p = w.player; p.x = 0; p.z = 1.5; p.fx = 0; p.fz = -1; // the camp start: open ground ahead, no canopy over the pair
    return { id: L.id, mid: M.id };
  }, [k, W, H]);
  await settle(page);
  const m = await page.evaluate(([id, mid]) => {
    const w = window.__synes.world, v = window.__synes.view, cam = v.camera, p = w.player;
    // the ground point at the middle of the screen (the camera's own ray through the centre), the player stepped 2.5 m aside so she
    // does not stand in front; the two side by side across the view there (same depth, same ground)
    const L = w.actors.find((a) => a.id === id), M = w.actors.find((a) => a.id === mid);
    cam.updateMatrixWorld(); const o = cam.position.clone(), dir = o.clone().set(0, 0, 0.5).unproject(cam).sub(o).normalize();
    const k = -o.y / dir.y, cx = o.x + dir.x * k, cz = o.z + dir.z * k;
    for (const [a, dx] of [[L, -0.9], [M, 0.9]]) { a.x = cx + dx; a.z = cz; a.fx = 0; a.fz = 1; a.state = 'idle'; a.active = false; }
    p.x -= 2.5;
    for (let i = 0; i < 3; i++) v.render(w, 1, 0);
    const box = (a) => {
      // every drawn vertex (getVertexPosition applies the bones of a skinned mesh), world y for the height, projected for the px
      const av = v.actors.get(a.id), o = av.model; o.updateWorldMatrix(true, true);
      const t = new o.position.constructor(); let y0 = Infinity, y1 = -Infinity; const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
      o.traverse((c) => {
        if (!c.isMesh || !c.geometry) return;
        let vis = c.visible; c.traverseAncestors((q) => { if (!q.visible) vis = false; }); if (!vis) return;
        for (let i = 0, n = c.geometry.attributes.position.count; i < n; i++) {
          c.getVertexPosition(i, t); t.applyMatrix4(c.matrixWorld); y0 = Math.min(y0, t.y); y1 = Math.max(y1, t.y);
          t.project(cam); const sx = (t.x + 1) / 2 * innerWidth, sy = (1 - t.y) / 2 * innerHeight;
          lo[0] = Math.min(lo[0], sx); lo[1] = Math.min(lo[1], sy); hi[0] = Math.max(hi[0], sx); hi[1] = Math.max(hi[1], sy);
        }
      });
      return { worldH: +(y1 - y0).toFixed(3), px: +(hi[1] - lo[1]).toFixed(1), x: [Math.round(lo[0]), Math.round(hi[0])], y: [Math.round(lo[1]), Math.round(hi[1])], lib: !!av.lib, rootScale: +av.root.scale.x.toFixed(4) };
    };
    return { leader: box(L), minion: box(M), kind: L.kind, lead: L.lead };
  }, [res.id, res.mid]);
  const name = `size-${m.lead}-${W}x${H}-${tier}`;
  await page.screenshot({ path: path.join(outDir, name + '.png'), timeout: 180000 });
  const row = { name, ...m, ratio: +(m.leader.px / m.minion.px).toFixed(3) };
  report.size.push(row); console.log(name, JSON.stringify(row));
}

/** every leader of the stage in view (a 3 x 2 grid ahead of the player), then 2 leader rings: calls / tris with and without */
async function budget(page, name) {
  const r = await page.evaluate(() => {
    const w = window.__synes.world, v = window.__synes.view, p = w.player;
    p.x = 0; p.z = 1.5; p.fx = 0; p.fz = -1;
    const leads = w.actors.filter((a) => a.lead && a.alive);
    leads.forEach((a, i) => { a.x = -2.4 + (i % 3) * 2.4; a.z = -4 - Math.floor(i / 3) * 2.6; a.fx = 0; a.fz = 1; a.state = 'idle'; a.active = false; });
    for (const a of w.actors) if (a.kind !== 'player' && a.kind !== 'prismback' && !a.lead) { a.x = 30; a.z = 14; } // minions out of view
    return leads.length;
  });
  await settle(page);
  const meas = () => page.evaluate(() => { const v = window.__synes.view, w = window.__synes.world; v.renderer.info.reset(); v.renderer.info.autoReset = false; v.render(w, 1, 0); const i = v.renderer.info.render; const o = { calls: i.calls, tris: i.triangles }; v.renderer.info.autoReset = true; return o; });
  const all = await meas();
  // the leaders' cost = the same frame with every leader moved far out of view (the view hides what is off screen each frame)
  const away = (on) => page.evaluate((on) => { const w = window.__synes.world; for (const a of w.actors) if (a.lead) { if (on) { a.qx = a.x; a.qz = a.z; a.x += 300; } else { a.x = a.qx; a.z = a.qz; } } }, on);
  await away(true); const none = await meas(); await away(false); await meas();
  // each leader's own model (= its minion's library model, render-only scale): meshes and triangles
  const models = await page.evaluate(() => { const v = window.__synes.view, w = window.__synes.world; return w.actors.filter((a) => a.lead).map((a) => { const av = v.actors.get(a.id); let meshes = 0, tris = 0; const mats = new Set(); av.model.traverse((c) => { if (!c.isMesh || !c.geometry) return; meshes++; const g = c.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; for (const m of [].concat(c.material)) mats.add(m.uuid); }); return { id: a.id, lead: a.lead, meshes, materials: mats.size, tris }; }); });
  // 2 leader rings (the sim's own round start: the next tick's telegraphs), the leaders still in view
  await page.evaluate(() => { const w = window.__synes.world, ls = w.actors.filter((a) => a.lead && a.alive).slice(0, 2); for (const a of ls) w.leadStart(a, true, 2.5, w.tick); });
  const rings = await meas();
  await page.screenshot({ path: path.join(outDir, name + '.png'), timeout: 180000 });
  const row = { name, leaders: r, models, withLeaders: all, leadersAway: none, leaderCost: { calls: all.calls - none.calls, tris: all.tris - none.tris }, with2Rings: rings, ringCost: { calls: rings.calls - all.calls, tris: rings.tris - all.tris } };
  report.budget.push(row); console.log(name, JSON.stringify(row));
}

// stage 1 meadowE's หนามเขี้ยว stands under the canopy (trees hide that pack at the default camera: a finding, docs/qa/pack-leader/README.md),
// so the หนามเขี้ยว scene is the wind-leaf forest's first pack at the ford (open ground)
for (const [W, H] of sizes) for (const tier of tiers) {
  for (const [stage, k, scene, tag] of [[1, 0, 'crowncap', 's1'], [2, 0, 'frostcrown', 's2'], ['windleaf', 0, 'fangleaf', 's3']]) {
    const { ctx, page } = await open(W, H, tier, stage);
    await packScene(page, k, 3, `${tag}-${scene}-${W}x${H}-${tier}`, ONLY !== 'size');
    await sizeScene(page, W, H, tier, stage === 1 ? 2 : 1);
    if (ONLY !== 'size' && tier === 'low' && W > H) await budget(page, `budget-${tag}-${W}x${H}-${tier}`); // stage 1 / 2: 6 leaders, wind-leaf: 7 (the most at once)
    await ctx.close();
  }
}
await browser.close();
const out = path.join(outDir, 'report.json');
if (ONLY === 'size' && fs.existsSync(out)) { const old = JSON.parse(fs.readFileSync(out, 'utf8')); old.size = report.size; old.sizeAt = report.generatedAt; old.errors = old.errors.concat(report.errors); fs.writeFileSync(out, JSON.stringify(old, null, 1)); }
else fs.writeFileSync(out, JSON.stringify(report, null, 1));
console.log('errors', report.errors.length, report.errors.slice(0, 5));
