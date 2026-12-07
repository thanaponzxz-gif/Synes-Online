// DES-043 pack leader shots + measurements from the REAL in-game camera (dev server, ?leader=1).
//   node tools/qa/pack-leader-shots.mjs <base url of a dev server> <outDir> [--tiers low,medium] [--sizes 844x390,390x844]
// Same seed (1) and tick counts every run: ?ruleset=ninja-roam-1[&stage=2]&leader=1&offline&seed=1&q=<tier>&autostart&qafreeze&placeholder
// &party=0; the sim only advances through window.__synesQA.stepTicks; the player is moved by writing world.player (QA teleport, as
// stage2-frost-shots.mjs). Scenes:
//   s1-crowncap / s1-fangleaf / s2-frostcrown: the player 3 m in front of a pack (stage 1 meadowS, meadowE, stage 2 trail): the pack
//     wakes; stepped until the leader's skill ring is about half full (the minions keep their own rounds).
//   size: one leader and one minion of the same kind side by side at the middle of the screen, idle (QA teleport of the two actors
//     only, frozen sim): their on-screen height in px from the model's world box (DES-043 §5: 48 px vs 32 px at 844x390, default camera).
//   budget (Low only, landscape): every leader of the stage put in view + 2 leader rings: draw calls / triangles with and without the
//     leaders' pictures and with and without the rings (DES-043 §8: <= 14 calls / 21,000 tris for the leaders, <= 2 calls / 256 tris
//     for 2 rings). Output: <outDir>/<scene>-<WxH>-<tier>.png + report.json.
// LIMITS: Chromium headless + SwiftShader (software GPU) on a PC, not a phone: no frame-time numbers are taken from it.
import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'x') : import.meta.url)('playwright')); }
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const valued = new Set(['--tiers', '--sizes']);
const pos = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
const base = pos[0] || 'http://127.0.0.1:5197', outDir = pos[1] || 'tools/qa/out/pack-leader';
const tiers = opt('tiers', 'low,medium').split(','), sizes = opt('sizes', '844x390,390x844').split(',').map((s) => s.split('x').map(Number));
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
  await page.screenshot({ path: path.join(outDir, name + '.png') });
  report.shots.push({ name, ...i, ...extra });
  console.log(name, i.calls, i.tris, i.tele.join(' '));
}

/** the player `d` m in front (+z, toward the camera) of pack `k`'s leader; step until its skill ring is ~half full */
async function packScene(page, k, d, name) {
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
  await shoot(page, name, { lead: r.lead, skillRingHalf: half });
}

/** leader + minion of the same kind side by side at the screen's middle, idle; their height in px */
async function sizeScene(page, W, H, tier, k) {
  const res = await page.evaluate(([k, W, H]) => {
    const w = window.__synes.world, v = window.__synes.view, pk = w.packList()[k], L = pk.members.find((m) => m.lead), M = pk.members.find((m) => !m.lead && m.kind === L.kind);
    const p = w.player; p.x = L.sx; p.z = L.sz + 9; p.fx = 0; p.fz = -1;
    return { id: L.id, mid: M.id };
  }, [k, W, H]);
  await settle(page);
  const m = await page.evaluate(([id, mid]) => {
    const w = window.__synes.world, v = window.__synes.view, cam = v.camera, p = w.player;
    // a point 6 m ahead of the player on the ground, then the two side by side across the view (same depth)
    const L = w.actors.find((a) => a.id === id), M = w.actors.find((a) => a.id === mid), cx = p.x, cz = p.z - 6;
    for (const [a, dx] of [[L, -0.9], [M, 0.9]]) { a.x = cx + dx; a.z = cz; a.fx = 0; a.fz = 1; a.state = 'idle'; a.active = false; }
    v.render(w, 1, 0); v.render(w, 1, 0);
    const box = (a) => {
      const av = v.actors.get(a.id), o = av.model; o.updateWorldMatrix(true, true);
      const B = new o.position.constructor(), lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
      const b = { min: { x: Infinity, y: Infinity, z: Infinity }, max: { x: -Infinity, y: -Infinity, z: -Infinity } };
      o.traverse((c) => { if (!c.isMesh || !c.geometry) return; if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); const g = c.geometry.boundingBox; for (const x of [g.min.x, g.max.x]) for (const y of [g.min.y, g.max.y]) for (const z of [g.min.z, g.max.z]) { B.set(x, y, z).applyMatrix4(c.matrixWorld); b.min.x = Math.min(b.min.x, B.x); b.min.y = Math.min(b.min.y, B.y); b.min.z = Math.min(b.min.z, B.z); b.max.x = Math.max(b.max.x, B.x); b.max.y = Math.max(b.max.y, B.y); b.max.z = Math.max(b.max.z, B.z); } });
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { B.set(x, y, z).project(cam); const sx = (B.x + 1) / 2 * innerWidth, sy = (1 - B.y) / 2 * innerHeight; lo[0] = Math.min(lo[0], sx); lo[1] = Math.min(lo[1], sy); hi[0] = Math.max(hi[0], sx); hi[1] = Math.max(hi[1], sy); }
      return { worldH: +(b.max.y - b.min.y).toFixed(3), px: +(hi[1] - lo[1]).toFixed(1), x: [Math.round(lo[0]), Math.round(hi[0])], y: [Math.round(lo[1]), Math.round(hi[1])], lib: !!av.lib, rootScale: +av.root.scale.x.toFixed(4) };
    };
    return { leader: box(L), minion: box(M), kind: L.kind, lead: L.lead };
  }, [res.id, res.mid]);
  const name = `size-${m.lead}-${W}x${H}-${tier}`;
  await page.screenshot({ path: path.join(outDir, name + '.png') });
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
  const vis = (on) => page.evaluate((on) => { const v = window.__synes.view, w = window.__synes.world; for (const a of w.actors) if (a.lead) v.actors.get(a.id).root.visible = on; }, on);
  const all = await meas(); await vis(false); const none = await meas(); await vis(true);
  // 2 leader rings (the sim's own round start: the next tick's telegraphs), the leaders still in view
  await page.evaluate(() => { const w = window.__synes.world, ls = w.actors.filter((a) => a.lead && a.alive).slice(0, 2); for (const a of ls) w.leadStart(a, true, 2.5, w.tick); });
  const rings = await meas();
  await page.screenshot({ path: path.join(outDir, name + '.png') });
  const row = { name, leaders: r, withLeaders: all, leadersHidden: none, leaderCost: { calls: all.calls - none.calls, tris: all.tris - none.tris }, with2Rings: rings, ringCost: { calls: rings.calls - all.calls, tris: rings.tris - all.tris } };
  report.budget.push(row); console.log(name, JSON.stringify(row));
}

for (const [W, H] of sizes) for (const tier of tiers) {
  { const { ctx, page } = await open(W, H, tier, 1);
    await packScene(page, 0, 3, `s1-crowncap-${W}x${H}-${tier}`);
    await packScene(page, 1, 3, `s1-fangleaf-${W}x${H}-${tier}`);
    await sizeScene(page, W, H, tier, 2);
    if (tier === 'low' && W > H) await budget(page, `budget-s1-${W}x${H}-${tier}`);
    await ctx.close(); }
  { const { ctx, page } = await open(W, H, tier, 2);
    await packScene(page, 0, 3, `s2-frostcrown-${W}x${H}-${tier}`);
    if (tier === 'low' && W > H) await budget(page, `budget-s2-${W}x${H}-${tier}`);
    await ctx.close(); }
  if (tier === 'low' && W > H) { const { ctx, page } = await open(W, H, tier, 'windleaf'); await budget(page, `budget-s3-${W}x${H}-${tier}`); await ctx.close(); } // 7 leaders: the most at once
}
await browser.close();
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
console.log('errors', report.errors.length, report.errors.slice(0, 5));
