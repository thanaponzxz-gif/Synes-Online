// DES-049 class identity, round 1 (knight + ranger): frames of slots 1-3 and the ult on the class-identity ruleset (?classid=1),
// Low + Medium, landscape 844x390 + portrait 390x844, with the HUD (the marks by the skill buttons are DOM: page screenshots).
//   node tools/qa/class-id-shots.mjs <static build dir (SYNES_SEYRIN_PUBLIC=1)> [outDir=docs/qa/class-id]
// Same seed and ticks every run: ?offline&seed=3&q=<tier>&autostart&qafreeze&party=0&ult=1&player=<class>&classid=1; the sim only
// advances through __synesQA.stepTicks. Three resting forest monsters stand ahead of the player so every skill has a target and the
// lock is straight ahead. Keys: 1 / 2 / 3 = skills, 4 = ult (the game's own keys). Before the knight's slot 2 the QA script gives
// two ตราปราการ (the real way is two perfect dodges: tests/classId.test.ts); the ranger's slot 2 / 3 / ult runs press slot 1 first
// and step 1.6 m aside, so the mark and its gold "new angle" state are in the picture.
// Each strip also shows the same moment with a boss-size warning ring under the effect (the last frame), to see that the ring stays on top.
// LIMITS: Edge + SwiftShader (software GPU) on this PC, not a phone. Android / iPhone: not tested.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out = 'docs/qa/class-id'] = process.argv.slice(2);
if (!build || !fs.existsSync(build)) { console.error('usage: class-id-shots.mjs <build dir> [outDir]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
const PORT = +(process.env.CLASSID_PORT || 8141); // this lane's QA port
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
const base = `http://127.0.0.1:${PORT}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { build: path.basename(build), seed: 3, generatedAt: new Date().toISOString(), note: 'Edge + SwiftShader on a PC, not a phone. Android / iPhone: not tested', runs: [], errors: [] };
let W = 844, H = 390;

/** frames (ticks after the press) per class and slot: wind-up, each hit, fading */
const PLAN = {
  knight: { 1: [3, 6, 12, 20], 2: [6, 12, 14, 24], 3: [6, 10, 25, 55, 61, 72], 4: [4, 8, 14, 20, 40] }, // slot 3: the pulses (10 / 25 / 40 / 55), 61 = nothing that reads as damage is left, 72 = the field is gone
  ranger: { 1: [3, 6, 9, 16], 2: [6, 10, 13, 22], 3: [6, 10, 25, 55, 61], 4: [4, 8, 14, 20, 40] },
};
const NAMES = { knight: ['รวบแนว (Line Gather)', 'คมตราปราการ (Bastion Sealcut)', 'เขตยืนหยัด (Holding Ground)', 'ดาวค้ำแนว (Lineward Stars)'], ranger: ['ศรตราทาง (Trailseal Arrow)', 'ศรเจาะช่อง (Opening Arrow)', 'ศรสานพื้น (Groundweave Volley)', 'ดาวตามรอย (Trailfall Stars)'] };

async function open(tier, cls, extra = '') {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.shake', 'off'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${tier} ${cls}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) report.errors.push(`console ${tier} ${cls}: ${m.text()}`); });
  await page.goto(`${base}?offline&seed=3&q=${tier}&autostart&qafreeze&party=0&ult=1&player=${cls}&classid=1${extra}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world, null, { timeout: 180000 });
  await page.evaluate(() => window.__synesQA.stepTicks(0));
  await page.evaluate((cls) => {
    const w = window.__synes.world, p = w.player; p.fx = 0; p.fz = -1;
    const spots = cls === 'ranger' ? [[0, -3.6], [1.7, -4.6], [-1.9, -4.4]] : [[0, -2.2], [1.9, -3.2], [-2.1, -3.0]];
    const mobs = w.actors.filter((a) => a.kind === 'puffcap' || a.kind === 'thornling');
    mobs.forEach((a, i) => {
      if (i < spots.length) Object.assign(a, { alive: true, hp: 99999, maxHp: 99999, x: p.x + spots[i][0], z: p.z + spots[i][1], state: 'recover', st: 1e9, active: true, flinch: 0, atk: '' });
      else Object.assign(a, { active: false, state: 'idle' });
    });
    w.tele = [];
  }, cls);
  await step(page, 30);
  return { ctx, page };
}
const step = (page, n) => page.evaluate((n) => {
  const w = window.__synes.world;
  for (let i = 0; i < n; i++) { w.player.hp = w.player.maxHp; for (const a of w.actors) if (a.kind !== 'player' && a.alive && a.st > 1e8) { a.state = 'recover'; a.hp = Math.max(a.hp, 50000); } window.__synesQA.stepTicks(1, false); }
  window.__synesQA.stepTicks(0);
}, n);
const state = (page) => page.evaluate(() => { const w = window.__synes.world, v = window.__synes.view; v.renderer.info.reset(); v.renderer.info.autoReset = false; v.render(w, 1, 0); const i = v.renderer.info.render, r = { calls: i.calls, tris: i.triangles }; v.renderer.info.autoReset = true; return { ...r, tick: w.tick, ruleset: w.ruleset, act: w.ns?.action?.kind ?? null, cls: w.classState?.() ?? null, fields: w.ns.fields.length, needles: w.ns.needles.length }; });
async function strip(name, frames) {
  const pg = await browser.newPage({ viewport: { width: 400, height: 200 } });
  const sc = W > H ? 0.5 : 0.6;
  const url = await pg.evaluate(async ([fr, w, h]) => {
    const pad = 22, c = document.createElement('canvas'); c.width = w * fr.length; c.height = h + pad; const x = c.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.font = '13px sans-serif'; x.fillStyle = '#fff';
    for (let i = 0; i < fr.length; i++) { const img = new Image(); img.src = 'data:image/png;base64,' + fr[i].b64; await img.decode(); x.drawImage(img, i * w, pad, w, h); x.fillText(fr[i].label, i * w + 6, 16); }
    return c.toDataURL('image/jpeg', 0.88);
  }, [frames.map((f) => ({ label: f.label, b64: f.png.toString('base64') })), Math.round(W * sc), Math.round(H * sc)]);
  await pg.close();
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
}
async function jpg(name, png) {
  const pg = await browser.newPage({ viewport: { width: W, height: H } });
  const url = await pg.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); return c.toDataURL('image/jpeg', 0.9); }, png.toString('base64'));
  await pg.close();
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
}

for (const ori of ['land', 'port']) for (const tier of ['low', 'medium']) for (const cls of ['knight', 'ranger']) for (const slot of [1, 2, 3, 4]) {
  [W, H] = ori === 'port' ? [390, 844] : [844, 390];
  const { ctx, page } = await open(tier, cls);
  // the class state the slot shows off
  if (cls === 'knight' && slot === 2) await page.evaluate(() => { const w = window.__synes.world; w.ci.wards = 2; w.ci.wardUntil = w.tick + 90; });
  if (cls === 'ranger' && slot !== 1) { await page.keyboard.press('1'); await step(page, 16); await page.evaluate(() => { window.__synes.world.player.x += 1.6; }); await step(page, 32); }
  const frames = [], st = [];
  frames.push({ label: 'before', png: await page.screenshot() }); st.push(await state(page));
  await page.keyboard.press(String(slot));
  let done = 0;
  for (const t of PLAN[cls][slot]) { await step(page, t - done); done = t; frames.push({ label: `+${t} ticks`, png: await page.screenshot() }); st.push(await state(page)); }
  // the same skill under an enemy warning: a ring on the player's spot, drawn by the game's own telegraph picture
  await page.evaluate(() => { const w = window.__synes.world, p = w.player, o = w.actors.find((a) => a.kind !== 'player' && a.alive); w.tele.push({ id: 99001, owner: o.id, atk: { id: 'qa', nameTh: 'qa', shape: 'circle', windup: 2, dmg: 0, r: 2.6, tipTh: '' }, enemyTh: 'qa', shape: 'circle', x: p.x, z: p.z - 1.2, dx: 0, dz: 1, r: 2.6, w: 0, cos: 0, t: 1.2, total: 2, area: true }); });
  await step(page, 0);
  const mid = PLAN[cls][slot][slot >= 3 ? 2 : 1];
  if (slot >= 3) { /* the field / the ult is still out: the ring goes over it now */ frames.push({ label: 'with a warning ring', png: await page.screenshot() }); }
  else { await step(page, 130); await page.evaluate(() => { const w = window.__synes.world; w.ns.readyAt = [0, 0, 0]; if (w.classState()?.kit === 'knight') { w.ci.wards = 2; w.ci.wardUntil = w.tick + 90; } w.tele[0] && (w.tele[0].t = 3); }); await page.keyboard.press(String(slot)); await step(page, mid); frames.push({ label: `with a warning ring (+${mid})`, png: await page.screenshot() }); }
  st.push(await state(page));
  const name = `${cls}-${slot === 4 ? 'ult' : 'skill' + slot}-${ori}-${tier}`;
  await strip(name, frames);
  const key = frames[Math.min(frames.length - 2, slot >= 3 ? 3 : 2)];
  await jpg(name + '-key', key.png);
  report.runs.push({ name, what: NAMES[cls][slot - 1], cls, slot, orient: ori, tier, size: `${W}x${H}`, frames: frames.map((f) => f.label), state: st });
  console.log(name, 'ruleset', st[0].ruleset, 'acts', st.map((s) => s.act).join(' '), 'calls', st.map((s) => s.calls).join(' '), 'class', JSON.stringify(st[2]?.cls));
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'shots-report.json'), JSON.stringify(report, null, 1) + '\n');
// the trial labels (team A review 2026-12-08): a class with the kit, a class without it, and both switches (?leader=1 is not in this trial)
report.labels = [];
for (const ori of ['land', 'port']) for (const [cls, extra, tag] of [['knight', '', 'kit'], ['mage', '', 'old-kit'], ['ranger', '&leader=1', 'no-leader']]) {
  [W, H] = ori === 'port' ? [390, 844] : [844, 390];
  const { ctx, page } = await open('low', cls, extra);
  await step(page, 40); await page.waitForTimeout(3000); // past the opening card
  const name = `label-${tag}-${ori}`;
  await jpg(name, await page.screenshot());
  const info = await page.evaluate(() => { const g = document.querySelector('#ci-tag'), r = g?.getBoundingClientRect(); return { text: g?.textContent ?? null, box: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null, count: document.querySelector('#ci-count')?.textContent ?? null, ruleset: window.__synes.world.ruleset }; });
  report.labels.push({ name, cls, extra, ...info });
  console.log(name, JSON.stringify(info));
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'shots-report.json'), JSON.stringify(report, null, 1) + String.fromCharCode(10));
console.log('errors', report.errors.length, report.errors.slice(0, 5));
await browser.close(); srv.close();
process.exit(report.errors.length || report.runs.some((r) => r.state[0].ruleset !== 'ninja-roam-3-ci2') || report.labels.some((l) => !l.text || l.ruleset !== 'ninja-roam-3-ci2') ? 1 : 0);
