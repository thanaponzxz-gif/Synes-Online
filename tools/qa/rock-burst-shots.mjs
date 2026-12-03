// Rock shatter VFX (owner 2026-12-04): frame strips of each impact (before / at impact / +0.3 s / +0.8 s, then the same +0.3 s
// frame with ?rock=0) at 844x390, and the cost: draw calls + triangles of every captured frame with and without the effect, and
// the warning pixels (near #FF7A1A / #FF3355) of the same frame with and without it (the effect must never hide a warning).
//   node tools/qa/rock-burst-shots.mjs <static build dir (SYNES_SEYRIN_PUBLIC=1)> <outDir> [tiers=low,medium] [--only a,b]
// Same seed and tick counts every run: ?offline&seed=3&q=<tier>&autostart&qafreeze&party=0&ult=1; the sim only advances through
// __synesQA.stepTicks; the QA player is teleported in front of the boss and kept alive (world.player.hp), boss moves are forced
// with world.bossNext (the sim's own field), skills are pressed with the game's keys (2 = skill 2, 3 = skill 3, 4 = ult).
// LIMITS: Edge + SwiftShader (software GPU) on this PC, not a phone: calls / triangles transfer, FPS does not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const pos = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [build, out = 'docs/qa/rock-burst', tiersArg = 'low,medium'] = pos;
const only = opt('only', '') ? opt('only').split(',') : null, want = (s) => !only || only.some((o) => s.startsWith(o));
if (!build || !fs.existsSync(build)) { console.error('usage: rock-burst-shots.mjs <build dir> <outDir> [tiers] [--only a,b]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const W = 844, H = 390;
const report = { build: path.basename(build), size: `${W}x${H}`, seed: 3, generatedAt: new Date().toISOString(), note: 'Edge + SwiftShader on a PC, not a phone: calls / triangles transfer, FPS does not', strips: [], errors: [] };

async function open(tier, q) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${tier} ${q}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) report.errors.push(`console ${tier} ${q}: ${m.text()}`); });
  await page.goto(`${base}?offline&seed=3&q=${tier}&autostart&qafreeze&party=0&ult=1${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world, null, { timeout: 180000 });
  await page.evaluate(() => window.__synesQA.stepTicks(0));
  return { ctx, page };
}
/** n sim ticks with the QA player kept alive; draw = paint the last one */
const step = (page, n, draw = true) => page.evaluate(([n, draw]) => { const w = window.__synes.world; for (let i = 0; i < n; i++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } if (draw) window.__synesQA.stepTicks(0); }, [n, draw]);
/** the player in front of the boss's spawn, facing it */
const place = (page, back = 6.5) => page.evaluate((back) => { const w = window.__synes.world, b = w.boss; w.player.x = b.sx; w.player.z = b.sz + back; w.player.fx = 0; w.player.fz = -1; }, back);
/** one frame: render once, read calls / triangles and the warning pixels, then the screenshot */
async function frame(page) {
  const info = await page.evaluate(async () => {
    const v = window.__synes.view, w = window.__synes.world;
    v.renderer.info.reset(); v.renderer.info.autoReset = false; v.render(w, 1, 0);
    const i = v.renderer.info.render, calls = i.calls, tris = i.triangles; v.renderer.info.autoReset = true;
    // warning pixels: within 60 (RGB distance) of #FF7A1A or #FF3355, read from the canvas right after the render above
    const url = v.renderer.domElement.toDataURL('image/png'), img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let warn = 0;
    for (let p = 0; p < d.length; p += 4) { const r = d[p], g = d[p + 1], b = d[p + 2]; if (Math.hypot(r - 255, g - 122, b - 26) < 60 || Math.hypot(r - 255, g - 51, b - 85) < 60) warn++; }
    const rb = window.__rockBurst;
    return { tick: w.tick, calls, tris, warn, tele: w.tele.map((t) => t.atk.id), rock: rb ? rb.last() : null };
  });
  return { ...info, png: await page.screenshot() };
}
/** a strip of labelled frames (drawn in a blank page: no image library needed) */
async function strip(name, frames) {
  const pg = await browser.newPage({ viewport: { width: 400, height: 200 } });
  const url = await pg.evaluate(async (fr) => {
    const w = 422, h = 195, pad = 22, c = document.createElement('canvas'); c.width = w * fr.length; c.height = h + pad; const x = c.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.font = '14px sans-serif'; x.fillStyle = '#fff';
    // a frame with `crop` = the middle half of the screen at 2x (where the player and the impact are), so the pieces can be judged
    for (let i = 0; i < fr.length; i++) {
      const img = new Image(); img.src = 'data:image/png;base64,' + fr[i].b64; await img.decode();
      if (fr[i].crop) x.drawImage(img, img.width / 4, img.height * 0.3, img.width / 2, img.height / 2, i * w, pad, w, h); else x.drawImage(img, i * w, pad, w, h);
      x.fillText(fr[i].label, i * w + 6, 16);
    }
    return c.toDataURL('image/jpeg', 0.88);
  }, frames.map((f) => ({ label: f.label, b64: f.png.toString('base64'), crop: !!f.crop })));
  await pg.close();
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
}

/** one impact: `prep` brings the page to just before it (returns the label of the before frame), `go` makes it happen and returns
 *  how many ticks until the impact was drawn (the rock burst counter moved) */
async function impact(tier, q, name, prep, go) {
  const run = async (rock) => {
    const { ctx, page } = await open(tier, q + (rock ? '' : '&rock=0'));
    await prep(page);
    const before = await frame(page);
    const n = await go(page, rock);
    await step(page, 2); const at = await frame(page);
    await step(page, 9); const p3 = await frame(page);
    await step(page, 15); const p8 = await frame(page);
    await ctx.close();
    return { before, at, p3, p8, n };
  };
  const on = await run(true), off = await run(false);
  const sum = (k) => ({ before: on.before[k], at: on.at[k], p3: on.p3[k], p8: on.p8[k] });
  const offSum = (k) => ({ before: off.before[k], at: off.at[k], p3: off.p3[k], p8: off.p8[k] });
  await strip(`${name}-${tier}`, [
    { label: `before (t ${on.before.tick})`, png: on.before.png }, { label: `impact +0.07 s`, png: on.at.png },
    { label: `+0.3 s`, png: on.p3.png }, { label: `+0.8 s`, png: on.p8.png }, { label: `+0.3 s ?rock=0`, png: off.p3.png },
    { label: `+0.3 s centre x2`, png: on.p3.png, crop: true }, { label: `+0.8 s centre x2`, png: on.p8.png, crop: true },
  ]);
  const r = { name, tier, ticksToImpact: on.n, sameTicks: on.at.tick === off.at.tick, calls: sum('calls'), callsOff: offSum('calls'), tris: sum('tris'), trisOff: offSum('tris'),
    warnPx: sum('warn'), warnPxOff: offSum('warn'), tele: { before: on.before.tele, p3: on.p3.tele }, rock: { at: on.at.rock, p3: on.p3.rock, p8: on.p8.rock } };
  report.strips.push(r);
  console.log(name, tier, 'calls', JSON.stringify(r.calls), 'off', JSON.stringify(r.callsOff), 'tris+', r.tris.p3 - r.trisOff.p3, 'warn', r.warnPx.p3, '/', r.warnPxOff.p3);
}

// ---- boss moves: force the move, step until its warning is ~55% full (before), then until it ran out
const bossPrep = (force, back = 6.5, phase2 = false) => async (page) => {
  await place(page, back); await step(page, 2);
  await page.evaluate(([force, phase2]) => {
    const w = window.__synes.world, b = w.boss;
    for (let n = 0; n < 75; n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); }
    if (phase2) { b.hp = Math.floor(b.maxHp * 0.45); for (let n = 0; n < 900 && !(w.phase === 2 && b.state === 'approach'); n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); } }
    for (let n = 0; n < 200 && (w.tele.some((t) => t.owner === b.id) || b.state !== 'approach'); n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); }
    w.bossNext = force;
    for (let n = 0; n < 750; n++) { const t = w.tele.find((x) => x.owner === b.id && x.atk.id === force); if (t && 1 - t.t / t.total >= 0.55) break; w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); }
    window.__synesQA.stepTicks(0);
  }, [force, phase2]);
};
const bossGo = (ids, extra = 0) => (page) => page.evaluate(([ids, extra]) => {
  const w = window.__synes.world; let n = 0;
  for (; n < 400 && w.tele.some((t) => t.owner === w.boss.id && ids.includes(t.atk.id)); n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); }
  for (let i = 0; i < extra; i++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); n++; }
  return n;
}, [ids, extra]);
/** the charge: until the pillar broke (or the boss stopped) */
const chargeGo = (page) => page.evaluate(() => {
  const w = window.__synes.world; let n = 0;
  for (; n < 400 && w.boss.state !== 'stunned'; n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); }
  return n;
});
/** charge: the player stands in front of a pillar, on the line to the boss, so the boss runs into it */
const chargePrep = async (page) => {
  await bossPrep('charge', 6.5)(page);
};

// ---- player skills: press the key, step until the rock burst counter moves
/** the camera follows the teleported player for 30 ticks first, so the "before" frame already shows the place */
const skillPrep = (back = 4.2) => async (page) => { await place(page, back); await step(page, 30); await place(page, back); await step(page, 2); };
const skillGo = (key) => async (page, rock) => {
  await page.keyboard.press(key);
  return page.evaluate((rock) => {
    const w = window.__synes.world, rb = window.__rockBurst, t0 = rb ? rb.total() : 0; let n = 0;
    for (; n < 60; n++) { w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); if (rock && rb.total() > t0) break; }
    return n;
  }, rock);
};
const skillGoFixed = (key, ticks) => async (page) => { await page.keyboard.press(key); await step(page, ticks, false); return ticks; };

for (const tier of tiersArg.split(',')) {
  // stage 1 (meadow): the knight's ground skills and the stage-1 boss's moves (the concept sheet)
  if (want('s1-knight-knot')) await impact(tier, '&start=boss&player=knight', 's1-knight-knot', skillPrep(), skillGoFixed('Digit2', 15));
  if (want('s1-knight-ult')) await impact(tier, '&start=boss&player=knight', 's1-knight-ult', skillPrep(), skillGoFixed('Digit4', 19));
  if (want('s1-knight-field')) await impact(tier, '&start=boss&player=knight', 's1-knight-field', skillPrep(), skillGoFixed('Digit3', 11));
  if (want('s1-barbarian-knot')) await impact(tier, '&start=boss&player=barbarian', 's1-barbarian-knot', skillPrep(), skillGoFixed('Digit2', 15));
  if (want('s1-mage-ult')) await impact(tier, '&start=boss&player=mage', 's1-mage-ult', skillPrep(5.5), skillGoFixed('Digit4', 19));
  if (want('s1-ranger-ult')) await impact(tier, '&start=boss&player=ranger', 's1-ranger-ult', skillPrep(5.5), skillGoFixed('Digit4', 19));
  if (want('s1-boss-slam')) await impact(tier, '&start=boss&player=knight', 's1-boss-slam', bossPrep('slam', 6.5), bossGo(['slam']));
  if (want('s1-boss-sweep')) await impact(tier, '&start=boss&player=knight', 's1-boss-sweep', bossPrep('sweep', 6.5), bossGo(['sweep']));
  if (want('s1-boss-charge')) await impact(tier, '&start=boss&player=knight', 's1-boss-charge', chargePrep, chargeGo);
  if (want('s1-boss-shard')) await impact(tier, '&start=boss&player=knight', 's1-boss-shard', bossPrep('shard', 6.5, true), bossGo(['shard'], 0));
  // stage 2 frost (Hymar): ice instead of rock
  if (want('s2-hymar-slam')) await impact(tier, '&stage=2&start=boss&player=knight', 's2-hymar-slam', bossPrep('glacier_slam', 5), bossGo(['glacier_slam']));
  if (want('s2-hymar-starfall')) await impact(tier, '&stage=2&start=boss&player=knight', 's2-hymar-starfall', bossPrep('ice_starfall', 5, true), bossGo(['ice_starfall'], 0));
  if (want('s2-knight-knot')) await impact(tier, '&stage=2&start=boss&player=knight', 's2-knight-knot', skillPrep(), skillGoFixed('Digit2', 15));
  // windleaf (the owner's stage 3): it runs, moss stone
  if (want('s3-windleaf-knot')) await impact(tier, '&stage=windleaf&start=boss&player=knight', 's3-windleaf-knot', skillPrep(), skillGoFixed('Digit2', 15));
  if (want('s3-windleaf-slam')) await impact(tier, '&stage=windleaf&start=boss&player=knight', 's3-windleaf-slam', bossPrep('slam', 6.5), bossGo(['slam']));
}
// --only: merge into the existing report (same name + tier replaced), so a partial re-run keeps the other scenes
const file = path.join(out, 'report.json');
if (only && fs.existsSync(file)) {
  const old = JSON.parse(fs.readFileSync(file, 'utf8')), key = (s) => `${s.name}|${s.tier}`, fresh = new Set(report.strips.map(key));
  report.strips = [...old.strips.filter((s) => !fresh.has(key(s))), ...report.strips];
  report.errors = [...(old.errors ?? []), ...report.errors];
}
fs.writeFileSync(file, JSON.stringify(report, null, 1) + '\n');
console.log('errors', report.errors.length, report.errors.slice(0, 8));
await browser.close(); srv.close();
