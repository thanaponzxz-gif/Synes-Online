// Portrait play (owner 2026-12-04 "ทำรองรับจอแนวตั้ง"): shots + layout numbers of a static Seyrin build (SYNES_SEYRIN_PUBLIC=1).
//   node tools/qa/portrait-shots.mjs <build dir> <out dir> land      -> 844x390 shots (looks A/B, Low/Medium, field/boss) for a before/after pixel diff
//   node tools/qa/portrait-shots.mjs <build dir> <out dir> landhud   -> the same with the 3D canvas hidden (HUD only, exact compare)
//   node tools/qa/portrait-shots.mjs <build dir> <out dir> portrait  -> 390x844, 430x932, 360x780 shots + layout.json (hit boxes, overlaps,
//                                                                      player / boss on screen) + sheet-*.png beside the owner's mockup [mockup png]
// Deterministic: offline, ?qafreeze, fixed seed, the sim stepped by __synesQA.stepTicks. Edge + SwiftShader, not a phone: sizes and
// layout match, colours / fps do not. Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs (one heavy job at a time).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out, mode = 'portrait', mock = 'C:/SYNES_ASSETS/reference/owner-ui-2026-12-04-portrait/ref-portrait-hud.png'] = process.argv.slice(2);
if (!build || !out || !fs.existsSync(build)) { console.error('usage: portrait-shots.mjs <build dir> <out dir> land|portrait [mockup.png]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.ktx2': 'image/ktx2', '.jpg': 'image/jpeg' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = {};

/** one deterministic frame: field = Auto on for 3 s from the start; boss = start at the boss, idle until a warning is up (tick >= 60) */
async function shot({ w, h, dpr, skin, q, scene, file, touch = true, hudOnly = false }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: touch, hasTouch: touch });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch {} });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&q=${q}&autostart&qafreeze&seed=3&skin=${skin}${scene === 'boss' ? '&start=boss' : ''}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
  await page.evaluate(() => window.__synesQA.stepTicks(20));
  if (scene === 'field') { await page.evaluate(() => document.querySelector('#btn-auto').click()); await page.evaluate(() => window.__synesQA.stepTicks(90)); }
  else await page.evaluate(() => { // the ninja stages start the boss when the player steps on the arena trigger: put the player there
    const W = window.__synes.world, bt = W.level.boss?.trigger; if (bt) { W.player.x = bt.x; W.player.z = bt.z; }
    let t0 = -1; for (let i = 0; i < 160; i++) { window.__synesQA.stepTicks(3, false); if (W.bossStarted && t0 < 0) t0 = W.tick; if (t0 >= 0 && W.tick - t0 >= 75 && W.tele.length) break; } window.__synesQA.stepTicks(1); });
  await page.waitForTimeout(400); // images (skill art, portrait canvas) decoded
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(async () => { await Promise.all([...document.images].map((i) => i.decode?.().catch(() => {}))); window.__synesQA.stepTicks(1); });
  await page.waitForTimeout(100);
  if (hudOnly) await page.addStyleTag({ content: '#game { visibility: hidden !important; } html, body { background: #000 !important; }' }); // the HUD alone, for an exact before/after
  await page.screenshot({ path: path.join(out, file) });
  const lay = await page.evaluate(() => {
    const R = (el) => { if (!el || getComputedStyle(el).display === 'none' || el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return null; const b = el.getBoundingClientRect(); return b.width ? { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) } : null; };
    const ids = ['btn-attack', 'btn-dodge', 'btn-skill', 'btn-skill2', 'btn-skill3', 'btn-ult', 'btn-potion', 'btn-auto', 'btn-auto-set', 'btn-bag', 'btn-pause', 'btn-fullscreen', 'stick-base', 'top-left', 'boss', 'objective'];
    const box = Object.fromEntries(ids.map((id) => [id, R(document.getElementById(id))]));
    const round = new Set(['btn-attack', 'btn-dodge', 'btn-skill3', 'btn-ult', 'stick-base', 'btn-pause', 'btn-fullscreen', 'btn-bag']);
    const touch = (a, b, ra, rb) => {
      if (ra && rb) { const ax = (a.l + a.r) / 2, ay = (a.t + a.b) / 2, bx = (b.l + b.r) / 2, by = (b.t + b.b) / 2; return Math.hypot(ax - bx, ay - by) < a.w / 2 + b.w / 2; }
      return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    };
    const controls = ids.filter((id) => !['top-left', 'boss', 'objective'].includes(id) && box[id]);
    const overlaps = [];
    for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) { const a = controls[i], b = controls[j]; if (touch(box[a], box[b], round.has(a), round.has(b))) overlaps.push(`${a}×${b}`); }
    for (const c of controls) for (const top of ['top-left', 'boss', 'objective']) if (box[top] && box[c] && touch(box[c], box[top])) overlaps.push(`${c}×${top}`);
    const small = controls.filter((id) => id !== 'stick-base' && (box[id].w < 44 || box[id].h < 44)).map((id) => `${id} ${box[id].w}x${box[id].h}`);
    const off = controls.filter((id) => box[id].l < 0 || box[id].t < 0 || box[id].r > innerWidth || box[id].b > innerHeight);
    const W = window.__synes.world, p = { x: 0, y: 0, vis: false }, feet = { x: 0, y: 0, vis: false }, boss = { x: 0, y: 0, vis: false };
    window.__synes.view.actorScreenPos(W.player.id, 1, p); window.__synes.view.actorScreenPos(W.player.id, 0, feet);
    const pb = { l: p.x - 30, r: p.x + 30, t: p.y - 40, b: p.y + 40 }; // the lifecycle check's player box
    const overPlayer = controls.filter((id) => touch(box[id], pb));
    let bossAt = null; if (W.bossStarted) { window.__synes.view.actorScreenPos(W.boss.id, 0, boss); bossAt = { x: Math.round(boss.x), y: Math.round(boss.y), yPct: +(boss.y / innerHeight).toFixed(3) }; }
    return { size: [innerWidth, innerHeight], box, overlaps, small, off, overPlayer, player: { x: Math.round(p.x), y: Math.round(p.y), feetYPct: +(feet.y / innerHeight).toFixed(3) }, boss: bossAt, tick: W.tick, tele: W.tele.length,
      rotatePrompt: !!document.getElementById('rotate'), bossHp: document.getElementById('boss-hp')?.textContent ?? null, calls: window.__synes.view.renderer.info.render.calls };
  });
  report[file] = { ...lay, errors };
  console.log(file, JSON.stringify({ overlaps: lay.overlaps, small: lay.small, off: lay.off, overPlayer: lay.overPlayer, player: lay.player, boss: lay.boss, tele: lay.tele, errors: errors.length }));
  await ctx.close();
}

const only = process.env.SHOT_ONLY; const want = (f) => !only || f.includes(only);
if (mode === 'land' || mode === 'landhud') { // landhud: the canvas hidden, so the HUD alone is compared (the 3D picture has its own diff)
  const tag = mode === 'landhud' ? 'hud' : 'land';
  for (const skin of ['A', 'B']) for (const q of ['low', 'medium']) for (const scene of ['field', 'boss'])
    if (want(`${tag}-${skin}-${q}-${scene}.png`)) await shot({ w: 844, h: 390, dpr: 1, skin, q, scene, file: `${tag}-${skin}-${q}-${scene}.png`, hudOnly: mode === 'landhud' });
} else {
  const plan = [];
  for (const [w, h] of [[390, 844], [430, 932], [360, 780]]) for (const q of ['low', 'medium']) for (const scene of ['field', 'boss']) plan.push({ w, h, dpr: 2, skin: 'A', q, scene, file: `p${w}x${h}-A-${q}-${scene}.png` });
  for (const scene of ['field', 'boss']) plan.push({ w: 390, h: 844, dpr: 2, skin: 'B', q: 'low', scene, file: `p390x844-B-low-${scene}.png` });
  for (const s of plan) if (want(s.file)) await shot(s);
  // the sheet: the owner's mockup (its phone screen cut out and scaled to 390x844) beside our 390x844 shots at the same CSS size
  if (fs.existsSync(mock)) {
    const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
    for (const [name, files] of [['sheet-390-A', ['p390x844-A-low-boss.png', 'p390x844-A-medium-boss.png', 'p390x844-A-low-field.png']], ['sheet-sizes-A', ['p360x780-A-low-boss.png', 'p430x932-A-low-boss.png', 'p390x844-B-low-boss.png']]]) {
      const sheet = await browser.newPage({ viewport: { width: 4 * 410 + 10, height: 980 }, deviceScaleFactor: 1 });
      const cells = [`<figure><div class="ph" style="width:390px;height:844px;overflow:hidden;position:relative"><img src="${img(mock)}" style="position:absolute;left:${-22 * 390 / 314}px;top:${-22 * 844 / 717}px;width:${352 * 390 / 314}px;height:${749 * 844 / 717}px"></div><figcaption>mockup ของเจ้าของ (จอในกรอบ ตัดแล้วย่อเป็น 390×844)</figcaption></figure>`,
        ...files.filter((f) => fs.existsSync(path.join(out, f))).map((f) => { const [cw, ch] = f.match(/p(\d+)x(\d+)/).slice(1).map(Number), k = Math.min(390 / cw, 844 / ch); return `<figure><img src="${img(path.join(out, f))}" style="width:${cw * k}px;height:${ch * k}px"><figcaption>${f}</figcaption></figure>`; })];
      await sheet.setContent(`<body style="margin:0;background:#0b1020;color:#eee;font:14px system-ui;display:flex;gap:20px;padding:10px">${cells.join('')}<style>figure{margin:0}figcaption{margin-top:6px}</style></body>`);
      await sheet.waitForTimeout(500); await sheet.screenshot({ path: path.join(out, `${name}.png`), fullPage: true }); await sheet.close();
    }
  }
}
fs.writeFileSync(path.join(out, `layout-${mode}.json`), JSON.stringify(report, null, 1));
await browser.close(); srv.close();
