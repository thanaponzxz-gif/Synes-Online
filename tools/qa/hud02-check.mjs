// HUD-02 portrait pilot (owner 2026-12-08): shots of the two states "แสดง" / "ซ่อน" from the real game + an interaction check, on a
// static Seyrin build (SYNES_SEYRIN_PUBLIC=1). Edge + SwiftShader on the PC with phone-sized touch viewports: NOT a phone.
//   node tools/qa/hud02-check.mjs <build dir> <out dir> [reference.webp]
// Writes <out>/hud02-report.json, shots, and sheet-*.png (the owner's image beside the game). Deterministic: offline, ?qafreeze,
// seed 3, the sim stepped with __synesQA.stepTicks. Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs (one heavy job at a time).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out, ref = 'C:/SYNES_ASSETS/reference/hud-02-portrait-2026-12-08/hud-02-show-hide.webp'] = process.argv.slice(2);
if (!build || !out || !fs.existsSync(build)) { console.error('usage: hud02-check.mjs <build dir> <out dir> [reference]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { layout: {}, interactions: {}, errors: {} };
const only = process.env.SHOT_ONLY; const want = (f) => !only || f.includes(only);

async function open({ w, h, dpr = 2, q = 'low', hud02 = true, boss = false, rail = null, touch = true, extra = '', hints = false }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: touch, hasTouch: touch });
  // the first-use hints are marked seen for the shots (they would sit in every picture), and cleared for the interaction run that checks them
  await ctx.addInitScript(([r, hn]) => { try { localStorage.setItem('synes.player', 'knight'); localStorage.removeItem('synes.hudskin'); if (r) localStorage.setItem('synes.hud02.rail', r); else localStorage.removeItem('synes.hud02.rail'); localStorage.removeItem('synes.hud02.quest');
    for (const k of ['ring', 'auto']) { if (hn) localStorage.removeItem(`synes.hud02.hint.${k}`); else localStorage.setItem(`synes.hud02.hint.${k}`, '1'); } } catch {} }, [rail, hints]);
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&q=${q}&autostart&qafreeze&seed=3${hud02 ? '&hud=02' : ''}${boss ? '&start=boss' : ''}${extra}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
  await page.evaluate(() => window.__synesQA.stepTicks(20));
  return { ctx, page, errors };
}
/** field = Auto on (the pause-menu switch in HUD-02, the bottom bar otherwise) for 3 s; boss = on the boss trigger until a warning is up */
async function scene(page, kind, hud02) {
  if (kind === 'field') {
    await page.evaluate((h2) => { if (h2) { const c = document.querySelector('#h2-chk-auto'); c.checked = true; c.dispatchEvent(new Event('change')); } else document.querySelector('#btn-auto').click(); }, hud02);
    await page.evaluate(() => window.__synesQA.stepTicks(90));
  } else await page.evaluate(() => {
    const W = window.__synes.world, bt = W.level.boss?.trigger; if (bt) { W.player.x = bt.x; W.player.z = bt.z; }
    let t0 = -1; for (let i = 0; i < 160; i++) { window.__synesQA.stepTicks(3, false); if (W.bossStarted && t0 < 0) t0 = W.tick; if (t0 >= 0 && W.tick - t0 >= 75 && W.tele.length) break; } window.__synesQA.stepTicks(1); });
}
async function settle(page) {
  await page.waitForTimeout(400);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(async () => { await Promise.all([...document.images].map((i) => i.decode?.().catch(() => {}))); window.__synesQA.stepTicks(1); });
  await page.waitForTimeout(150);
}
/** hit boxes of every control: overlaps, < 44 px, off screen, over the hero (the lifecycle check's box) */
const layout = (page) => page.evaluate(() => {
  const R = (el) => { if (!el) return null; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.hidden) return null; const b = el.getBoundingClientRect(); return b.width ? { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) } : null; };
  const ids = ['btn-attack', 'btn-dodge', 'btn-skill', 'btn-skill2', 'btn-skill3', 'btn-ult', 'btn-potion', 'btn-auto', 'btn-auto-set', 'btn-bag', 'btn-pause', 'btn-fullscreen', 'btn-h2-face', 'btn-h2-ring', 'btn-h2-quest', 'stick-base', 'h2-rail', 'top-left', 'boss', 'objective'];
  const box = Object.fromEntries(ids.map((id) => [id, R(document.getElementById(id))]));
  const round = new Set(['btn-attack', 'btn-dodge', 'btn-skill', 'btn-skill2', 'btn-skill3', 'btn-ult', 'stick-base', 'btn-pause', 'btn-fullscreen', 'btn-bag']);
  const touch = (a, b, ra, rb) => { if (ra && rb) { const ax = (a.l + a.r) / 2, ay = (a.t + a.b) / 2, bx = (b.l + b.r) / 2, by = (b.t + b.b) / 2; return Math.hypot(ax - bx, ay - by) < a.w / 2 + b.w / 2 - 1; } return a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1; };
  const inRail = new Set(['btn-attack', 'btn-skill', 'btn-skill2', 'btn-skill3']), header = new Set(['top-left', 'btn-h2-face']);
  const controls = ids.filter((id) => !['top-left', 'boss', 'objective', 'h2-rail'].includes(id) && box[id]);
  const overlaps = [];
  for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) { const a = controls[i], b = controls[j]; if (touch(box[a], box[b], round.has(a), round.has(b))) overlaps.push(`${a}×${b}`); }
  for (const c of controls) for (const top of ['boss', 'objective']) if (box[top] && box[c] && c !== 'btn-h2-quest' && touch(box[c], box[top])) overlaps.push(`${c}×${top}`);
  if (box['h2-rail']) for (const c of controls) if (!inRail.has(c) && !header.has(c) && c !== 'btn-h2-quest' && touch(box[c], box['h2-rail'])) overlaps.push(`${c}×h2-rail`);
  const decor = []; // the quest pill over the rail frame's top ornament (no button there): kept apart, with the gap to skill 3 and what a tap in the shared strip hits
  if (box['h2-rail']) for (const top of ['top-left', 'boss', 'objective']) if (box[top] && touch(box['h2-rail'], box[top])) {
    const a = box['h2-rail'], b = box[top], qh = box['btn-h2-quest'], s3 = box['btn-skill3'];
    if (top === 'objective' && qh && (!s3 || s3.t - Math.max(b.b, qh.b) >= 0)) { const x = (Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2, y = (Math.max(a.t, b.t) + Math.min(a.b, b.b)) / 2, hit = document.elementFromPoint(x, y);
      decor.push({ pair: `h2-rail×${top}`, px: Math.min(a.b, b.b) - Math.max(a.t, b.t), tapHits: hit?.closest('#btn-h2-quest') ? 'quest' : hit?.id || hit?.className || null, gapSkill3: s3 ? s3.t - Math.max(b.b, qh.b) : null }); }
    else overlaps.push(`h2-rail×${top}`); }
  const small = controls.filter((id) => id !== 'stick-base' && (box[id].w < 44 || box[id].h < 44)).map((id) => `${id} ${box[id].w}x${box[id].h}`);
  const off = controls.filter((id) => box[id].l < 0 || box[id].t < 0 || box[id].r > innerWidth || box[id].b > innerHeight);
  const W = window.__synes.world, p = { x: 0, y: 0, vis: false }; window.__synes.view.actorScreenPos(W.player.id, 1, p);
  const pb = { l: p.x - 30, r: p.x + 30, t: p.y - 40, b: p.y + 40 };
  const overPlayer = controls.filter((id) => touch(box[id], pb));
  // the hero name beside Lv (reviewLabel hides it when the row is full) and the banner (placed by its centre) against the quest / boss bar
  const nm = document.querySelector('#top-left .who > span:first-child > span:first-child'), nb = R(nm), tr = R(document.getElementById('top-right'));
  const name = { text: nm?.textContent ?? null, shown: !!nb, clearOfRight: !!nb && (!tr || nb.r <= tr.l) };
  const bn = document.getElementById('banner'), bb = bn?.classList.contains('show') ? R(bn) : null;
  const banner = bb ? { text: bn.textContent, hits: ['objective', 'boss'].filter((k) => box[k] && touch(bb, box[k])) } : null;
  // team A 2026-12-09: the quest's hit >= 8 px from the hero frame / boss bar / bag / banner; the folded pill 44 px tall with its progress
  const fh = box['btn-h2-face'], qh = box['btn-h2-quest'], bossOn = document.getElementById('boss')?.classList.contains('show') && box.boss, bag = box['btn-bag'];
  const quest = qh ? { gapFace: fh ? qh.t - fh.b : null, gapBoss: bossOn ? qh.t - box.boss.b : null, gapBag: bossOn && bag ? bag.l - qh.r : null, gapBanner: bb ? bb.t - qh.b : null,
    folded: document.getElementById('objective').classList.contains('h2-fold'), pillH: box.objective?.h ?? null, prog: document.querySelector('.h2-qprog')?.textContent ?? null } : null;
  // team A item 1: over a warning the rail / ring plates and frames are clear, and the warning outline is drawn again above them (hud02Warn.ts)
  const cv = document.querySelector('.h2-warn'); let warn = null;
  if (cv) {
    const c2 = cv.getContext('2d'), sc = cv.width / innerWidth;
    const px = (b) => { if (!b) return null; const d = c2.getImageData(Math.max(0, b.l * sc) | 0, Math.max(0, b.t * sc) | 0, Math.max(1, b.w * sc) | 0, Math.max(1, b.h * sc) | 0).data; let n = 0, warnCol = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; if (d[i] > 225 && ((d[i + 1] > 95 && d[i + 1] < 150 && d[i + 2] < 60) || (d[i + 1] < 80 && d[i + 2] > 55 && d[i + 2] < 120))) warnCol++; } return { n, warnCol }; };
    const op = (id) => { const e = document.getElementById(id); return e ? { seethru: e.classList.contains('seethru'), opacity: +getComputedStyle(e).opacity, bg: getComputedStyle(e).backgroundImage !== 'none' } : null; };
    warn = { tele: W.tele.length, layer: getComputedStyle(cv).display, z: getComputedStyle(cv).zIndex, all: px({ l: 0, t: 0, w: innerWidth, h: innerHeight }), rail: px(box['h2-rail']), ring: px(box['btn-h2-ring']),
      railEl: op('h2-rail'), ringEl: op('btn-h2-ring'), btns: ['btn-skill3', 'btn-skill2', 'btn-skill', 'btn-attack', 'btn-ult', 'btn-dodge'].filter((id) => document.getElementById(id)?.classList.contains('seethru')).map((id) => {
        const e = document.getElementById(id); return { id, glass: +getComputedStyle(e, '::before').opacity, frame: +getComputedStyle(e.querySelector('.pframe') ?? e).opacity }; }) };
  }
  return { name, banner, quest, warn, size: [innerWidth, innerHeight], hidden: document.body.classList.contains('h2-hidden'), box, overlaps, decor, small, off, overPlayer, ring: document.querySelector('.h2-ring-auto')?.textContent ?? null,
    tags: ['btn-skill', 'btn-skill2', 'btn-skill3'].map((id) => document.getElementById(id)?.querySelector('.atag')?.textContent ?? ''), auto: { ...W.auto.s }, tick: W.tick };
});

async function shoot(opt, file) {
  if (!want(file)) return;
  const { ctx, page, errors } = await open(opt);
  // safe = an iPhone notch + home bar (47 / 34 px) forced into the game's safe-area variables (Edge on the PC has no insets)
  if (opt.safe) await page.addStyleTag({ content: 'html, body { --st: 47px !important; --sb: 34px !important; --sl: 0px !important; --sr: 0px !important; }' });
  await scene(page, opt.scene ?? 'field', opt.hud02 !== false);
  // the hero at the arena's left / right edge with the warning still up (team A: the HUD must not hide the hero or the warning line there)
  if (opt.edge) await page.evaluate((e) => { const W = window.__synes.world, A = W.level.walkable.find((s) => s.id === 'arena'); if (A) { if (e === 'far') { W.player.x = A.x - 2; W.player.z = A.z - (A.r - 1.2); } else { W.player.x = A.x + (e === 'left' ? -1 : 1) * (A.r - 1.2); W.player.z = A.z + 1; } } window.__synesQA.stepTicks(1); }, opt.edge);
  if (opt.hide) { const b = await page.locator('#btn-h2-face').boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }
  await settle(page);
  if (opt.hudOnly) await page.addStyleTag({ content: '#game { visibility: hidden !important; } html, body { background: #000 !important; }' });
  await page.screenshot({ path: path.join(out, file) });
  report.layout[file] = await layout(page); report.errors[file] = errors;
  const L = report.layout[file];
  if (opt.bannerTest) { // a long boss name on the banner: one line, cut with "…", 8 px under the quest's hit (team A item 2)
    await page.evaluate(() => { const b = document.getElementById('banner'); b.textContent = '⚔ ปริซึมแบ็ก ผู้พิทักษ์ทุ่งน้ำค้างแสงแห่งระฆังทองคำโบราณ'; b.classList.add('show'); });
    await page.waitForTimeout(350);
    L.bannerTest = await page.evaluate(() => { const b = document.getElementById('banner').getBoundingClientRect(), q = document.getElementById('btn-h2-quest').getBoundingClientRect(), e = document.getElementById('banner');
      return { gap: Math.round(b.top - q.bottom), h: Math.round(b.height), cut: e.scrollWidth > e.clientWidth + 1, inScreen: b.left >= 0 && b.right <= innerWidth }; });
  }
  console.log(file, JSON.stringify({ name: L.name, banner: L.banner, quest: L.quest, warn: L.warn && { tele: L.warn.tele, layer: L.warn.layer, rail: L.warn.rail, ring: L.warn.ring, railEl: L.warn.railEl, ringEl: L.warn.ringEl, btns: L.warn.btns }, bannerTest: L.bannerTest,
    hidden: L.hidden, ring: L.ring, tags: L.tags, overlaps: L.overlaps, decor: L.decor, small: L.small, off: L.off, overPlayer: L.overPlayer, errors: errors.length }));
  await ctx.close();
}

// ---- shots: the two states at the reference phone width, three more phone sizes, the boss fight, the default HUD for before/after
for (const [w, h] of [[390, 844], [360, 780], [430, 932], [375, 667]]) for (const hide of [false, true]) await shoot({ w, h, hide }, `hud02-${w}x${h}-${hide ? 'hidden' : 'shown'}.png`);
for (const [w, h] of [[390, 844], [375, 667]]) for (const hide of [false, true]) await shoot({ w, h, hide, safe: true }, `hud02-${w}x${h}-safe-${hide ? 'hidden' : 'shown'}.png`);
await shoot({ w: 390, h: 844, scene: 'boss' }, 'hud02-390x844-boss-shown.png');
await shoot({ w: 390, h: 844, scene: 'boss', hide: true }, 'hud02-390x844-boss-hidden.png');
// the short phone in the boss fight (the boss bar + quest + bag + banner + rail are tightest there), with and without a notch
for (const safe of [false, true]) for (const hide of [false, true]) await shoot({ w: 375, h: 667, scene: 'boss', hide, safe, bannerTest: !hide }, `hud02-375x667${safe ? '-safe' : ''}-boss-${hide ? 'hidden' : 'shown'}.png`);
// the hero at the arena's left / right edge during a warning, both rail states (team A item 1)
for (const edge of ['left', 'right']) for (const hide of [false, true]) await shoot({ w: 390, h: 844, scene: 'boss', edge, hide }, `hud02-390x844-boss-${edge}-${hide ? 'hidden' : 'shown'}.png`);
await shoot({ w: 375, h: 667, scene: 'boss', edge: 'left', safe: true }, 'hud02-375x667-safe-boss-left-shown.png');
for (const hide of [true, false]) await shoot({ w: 390, h: 844, scene: 'boss', edge: 'far', hide }, `hud02-390x844-boss-far-${hide ? 'hidden' : 'shown'}.png`); // the warning over the hidden ring
await shoot({ w: 390, h: 844, q: 'medium' }, 'hud02-390x844-medium-shown.png');
await shoot({ w: 390, h: 844, hud02: false }, 'default-390x844.png');
// landscape: ?hud=02 must change nothing (HUD only, the 3D canvas hidden)
for (const h2 of [false, true]) await shoot({ w: 844, h: 390, dpr: 1, hud02: h2, hudOnly: true }, `land-hud-${h2 ? 'hud02' : 'default'}.png`);
if (want('land-pause')) {
  const { ctx, page } = await open({ w: 844, h: 390, dpr: 1 });
  await page.evaluate(() => document.querySelector('#btn-pause').click()); await page.waitForTimeout(200);
  report.landPause = await page.evaluate(() => ({ menu: document.querySelector('#paused').classList.contains('show'), row: getComputedStyle(document.querySelector('#h2-row-auto')).display, set: getComputedStyle(document.querySelector('#h2-btn-autoset')).display, bar: getComputedStyle(document.querySelector('#btn-auto')).display }));
  console.log('landPause', JSON.stringify(report.landPause)); await ctx.close();
}

// ---- interactions (390x844, touch taps on the real hit boxes; the stick with a mouse drag)
if (want('interact')) {
  const { ctx, page, errors } = await open({ w: 390, h: 844, extra: '&ult=1', hints: true });
  const I = report.interactions, center = async (sel) => { const b = await page.locator(sel).boundingBox(); return b ? [b.x + b.width / 2, b.y + b.height / 2] : null; };
  const tap = async (sel) => { const c = await center(sel); if (!c) return false; await page.touchscreen.tap(c[0], c[1]); return true; };
  // the OR of the button bits the sim received since `from` (log chunks [count, mx, mz, b]; commands start with 0)
  const bits = (from) => page.evaluate((f) => { const d = window.__synes.log.data; let o = 0, mx = 0; for (let i = f; i + 3 < d.length; i += 4) if (d[i] >= 1) { o |= d[i + 3]; if (Math.abs(d[i + 1]) > Math.abs(mx)) mx = d[i + 1]; } return { b: o, mx }; }, from);
  const logLen = () => page.evaluate(() => window.__synes.log.data.length - 4);
  const press = async (sel, bit, wait = 2) => { const n = await logLen(); const ok = await tap(sel); await page.evaluate((k) => window.__synesQA.stepTicks(k), wait); const r = await bits(Math.max(0, n)); return { tapped: ok, bitSeen: !!(r.b & bit) }; };
  const st = () => page.evaluate(() => ({ hidden: document.body.classList.contains('h2-hidden'), saved: localStorage.getItem('synes.hud02.rail'), rail: ['btn-skill3', 'btn-skill2', 'btn-skill', 'btn-attack'].map((id) => getComputedStyle(document.getElementById(id)).display), ring: getComputedStyle(document.getElementById('btn-h2-ring')).display, chev: getComputedStyle(document.querySelector('.h2-chev')).transform, ringText: document.querySelector('.h2-ring-auto').textContent, auto: { ...window.__synes.world.auto.s } }));
  const hintOf = (id) => page.evaluate((i) => { const e = document.getElementById(i); return { shown: e.classList.contains('show') && getComputedStyle(e).visibility === 'visible', pe: getComputedStyle(e).pointerEvents, text: e.textContent }; }, id);
  const badge = (sel) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(), p = e.closest('.act').getBoundingClientRect(), cs = getComputedStyle(e);
    return { dx: Math.round(r.left - p.left), dy: Math.round(r.top - p.top), w: Math.round(r.width), h: Math.round(r.height), font: cs.fontSize, weight: cs.fontWeight, color: cs.color, bg: cs.backgroundColor, pe: cs.pointerEvents, text: e.textContent }; }, sel);
  I.start = await st();
  // team A item 7: the first-use Auto hint shows for 3 s, takes no touch, then goes
  I.hintAuto = await hintOf('h2-hint-auto'); await page.waitForTimeout(3300); I.hintAuto.after3s = (await hintOf('h2-hint-auto')).shown;
  I.badge3AutoOff = await badge('#btn-skill3 .slot'); // team A item 6: skill 3's number, Auto off
  I.skill3 = await press('#btn-skill3', 64);
  await page.evaluate(() => window.__synesQA.stepTicks(40));
  I.skill1 = await press('#btn-skill', 4);
  for (let k = 0; k < 20 && !(await page.evaluate(() => document.querySelector('#btn-skill .cdnum').textContent)); k++) { await page.evaluate(() => window.__synesQA.stepTicks(2)); await page.waitForTimeout(60); }
  I.cdChip = await badge('#btn-skill .cdnum'); // team A item 5: >= 24 x 24, 14 px bold, solid plate, not a button
  I.cdChip2 = await page.evaluate(() => { const e = document.querySelector('#btn-skill .cdnum'), was = e.textContent; e.textContent = '12'; const r = e.getBoundingClientRect(), o = { w: Math.round(r.width), h: Math.round(r.height), fits: e.scrollWidth <= e.clientWidth + 1 }; e.textContent = was; return o; }); // room for 2 digits
  await page.evaluate(() => window.__synesQA.stepTicks(40));
  I.skill2 = await press('#btn-skill2', 32); await page.evaluate(() => window.__synesQA.stepTicks(40));
  I.attack = await press('#btn-attack', 1); await page.evaluate(() => window.__synesQA.stepTicks(20));
  I.ult = await press('#btn-ult', 128); await page.evaluate(() => window.__synesQA.stepTicks(60));
  I.dodge = await press('#btn-dodge', 2); await page.evaluate(() => window.__synesQA.stepTicks(30));
  I.potion = await press('#btn-potion', 8);
  { // the floating stick: press on the stick, drag 40 px right, hold 4 ticks
    const c = await center('#stick-base'), n = await logLen(), x0 = await page.evaluate(() => window.__synes.world.player.x);
    await page.mouse.move(c[0], c[1]); await page.mouse.down(); await page.mouse.move(c[0] + 40, c[1], { steps: 4 });
    await page.evaluate(() => window.__synesQA.stepTicks(6)); await page.mouse.up(); await page.evaluate(() => window.__synesQA.stepTicks(1));
    const r = await bits(n), x1 = await page.evaluate(() => window.__synes.world.player.x);
    I.stick = { mxSeen: r.mx, moved: +(x1 - x0).toFixed(3) };
  }
  // the portrait hides the rail; the ring opens it again
  I.faceTap = { tapped: await tap('#btn-h2-face') }; Object.assign(I.faceTap, await st());
  await page.evaluate(() => window.__synesQA.stepTicks(1)); await page.waitForTimeout(350);
  I.hintRing = await hintOf('h2-hint-ring'); // team A item 7: "แตะเพื่อเปิดสกิล" above the ring the first time the rail is hidden
  await page.screenshot({ path: path.join(out, 'hud02-hint-ring.png') });
  await page.waitForTimeout(3300); I.hintRing.after3s = (await hintOf('h2-hint-ring')).shown;
  // skill 3 by keyboard (PC) while the strip is hidden: the key is global, the hidden button is not needed
  { const n = await logLen(); await page.keyboard.press('Digit3'); await page.evaluate(() => window.__synesQA.stepTicks(2)); I.key3Hidden = { bitSeen: !!((await bits(Math.max(0, n))).b & 64) }; }
  I.hiddenHit = await page.evaluate(() => { const ids = ['btn-skill3', 'btn-skill2', 'btn-skill', 'btn-attack']; return ids.map((id) => { const el = document.getElementById(id); return getComputedStyle(el).display === 'none'; }); });
  I.ringMatchesSim = await page.evaluate(() => { const s = window.__synes.world.auto.s; return { text: document.querySelector('.h2-ring-auto').textContent, enabled: s.enabled, skills: s.skills }; });
  I.ringTap = { tapped: await tap('#btn-h2-ring') }; Object.assign(I.ringTap, await st());
  // Auto off / on from the pause menu (the switch's home in HUD-02, owner 2026-12-09), then the ring follows the sim
  // the pause button acts on click: wait out the game's 350 ms double-tap guard first, then let the click land
  await page.waitForTimeout(450); await tap('#btn-pause'); await page.waitForTimeout(200); I.pauseRow = await page.evaluate(() => ({ menu: document.querySelector('#paused').classList.contains('show'), row: getComputedStyle(document.querySelector('#h2-row-auto')).display, checked: document.querySelector('#h2-chk-auto').checked, disabled: document.querySelector('#h2-chk-auto').disabled,
    inView: ['#h2-row-auto', '#h2-btn-autoset'].map((sel) => { const r = document.querySelector(sel).getBoundingClientRect(), c = document.querySelector('#paused .card').getBoundingClientRect(); return r.height > 0 && r.top >= Math.max(0, c.top) && r.bottom <= Math.min(innerHeight, c.bottom); }) }));
  // team A item 3: with the pause menu up the bag is under it and takes no tap
  I.bagUnderMenu = await page.evaluate(() => { const b = document.getElementById('btn-bag'); if (!b || b.classList.contains('hidden')) return { bag: false }; const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { bag: true, z: getComputedStyle(b).zIndex, pe: getComputedStyle(b).pointerEvents, topIsBag: !!top?.closest('#btn-bag') }; });
  await page.evaluate(() => document.querySelector('#h2-chk-auto').click());
  await page.evaluate(() => document.querySelector('#btn-resume').click());
  await page.evaluate(() => window.__synesQA.stepTicks(3));
  await tap('#btn-h2-face'); await page.evaluate(() => window.__synesQA.stepTicks(1));
  I.autoAfterSwitch = await st();
  await tap('#btn-h2-ring');
  await page.evaluate(() => window.__synesQA.stepTicks(1));
  I.badge3AutoOn = await badge('#btn-skill3 .slot'); // the same place with its AUTO pill
  await page.waitForTimeout(450); await tap('#btn-pause'); await page.waitForTimeout(200); I.pauseTap2 = await page.evaluate(() => ({ menu: document.querySelector('#paused').classList.contains('show'), state: window.__synes.state }));
  await page.evaluate(() => document.querySelector('#h2-btn-autoset').click());
  I.autoPanel = await page.evaluate(() => ({ panel: document.querySelector('#auto-panel').classList.contains('show'), menu: document.querySelector('#paused').classList.contains('show'), state: window.__synes.state }));
  await page.evaluate(() => document.querySelector('#btn-auto-close').click());
  // opened from the pause menu, the panel's "เสร็จ" goes back to the menu (still paused); "เล่นต่อ" then resumes
  I.afterPanel = await page.evaluate(() => ({ state: window.__synes.state, menu: document.querySelector('#paused').classList.contains('show'), panel: document.querySelector('#auto-panel').classList.contains('show') }));
  await page.evaluate(() => document.querySelector('#btn-resume').click());
  I.afterResume = await page.evaluate(() => window.__synes.state);
  { // a right click on the hero frame (PC) must not show / hide the strip
    const b = await page.evaluate(() => { const r = document.querySelector('#btn-h2-face').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hidden: document.body.classList.contains('h2-hidden') }; });
    await page.mouse.click(b.x, b.y, { button: 'right' });
    I.rightClick = { before: b.hidden, after: await page.evaluate(() => document.body.classList.contains('h2-hidden')) };
  }
  // team A item 4: pause 120 ms after another button counts (the old double-tap guard no longer eats it)
  await page.waitForTimeout(450); await tap('#btn-dodge'); await page.waitForTimeout(120); await tap('#btn-pause'); await page.waitForTimeout(200);
  I.guardPause = await page.evaluate(() => ({ menu: document.querySelector('#paused').classList.contains('show'), state: window.__synes.state }));
  await page.evaluate(() => document.querySelector('#btn-resume').click()); await page.evaluate(() => window.__synesQA.stepTicks(20));
  // team A item 9: Auto with only some skills (skill 2 switched off in the Auto panel) and Auto resting (the player steers), in the game
  await page.waitForTimeout(450); await tap('#btn-pause'); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('#h2-btn-autoset').click());
  I.autoSomeClick = await page.evaluate(() => { const b = document.querySelector('#ap-skills button[data-slot="1"]'); if (!b) return false; b.click(); return b.getAttribute('aria-pressed'); });
  await page.evaluate(() => document.querySelector('#btn-auto-close').click()); await page.evaluate(() => document.querySelector('#btn-resume').click());
  await page.evaluate(() => window.__synesQA.stepTicks(4)); await settle(page);
  const autoNow = () => page.evaluate(() => { const W = window.__synes.world; return { ring: document.querySelector('.h2-ring-auto').textContent, ringState: document.getElementById('btn-h2-ring').dataset.auto,
    enabled: W.auto.s.enabled, skills: [...W.auto.s.skills], paused: !!W.auto.paused, pills: ['btn-skill3', 'btn-skill2', 'btn-skill'].map((id) => document.getElementById(id).dataset.auto ?? '') }; });
  I.autoSomeShown = await autoNow(); await page.screenshot({ path: path.join(out, 'hud02-auto-some-shown.png') });
  await tap('#btn-h2-face'); await page.evaluate(() => window.__synesQA.stepTicks(1)); await settle(page);
  I.autoSomeHidden = await autoNow(); await page.screenshot({ path: path.join(out, 'hud02-auto-some-hidden.png') });
  { const c = await center('#stick-base'); await page.mouse.move(c[0], c[1]); await page.mouse.down(); await page.mouse.move(c[0], c[1] - 40, { steps: 4 });
    await page.evaluate(() => window.__synesQA.stepTicks(3)); await page.waitForTimeout(150);
    I.autoPause = await autoNow(); await page.screenshot({ path: path.join(out, 'hud02-auto-pause-hidden.png') });
    await page.mouse.up(); await page.evaluate(() => window.__synesQA.stepTicks(1)); }
  await tap('#btn-h2-ring'); await page.evaluate(() => window.__synesQA.stepTicks(1));
  // the quest pill folds and opens
  const questNow = () => page.evaluate(() => { const o = document.querySelector('#objective'), r = o.getBoundingClientRect(), h = document.getElementById('btn-h2-quest').getBoundingClientRect(), f = document.getElementById('btn-h2-face').getBoundingClientRect();
    return { folded: o.classList.contains('h2-fold'), pillH: Math.round(r.height), pillW: Math.round(r.width), hitH: Math.round(h.height), gapFace: Math.round(h.top - f.bottom), prog: document.querySelector('.h2-qprog').textContent,
      progShown: getComputedStyle(document.querySelector('.h2-qprog')).visibility, arrow: getComputedStyle(o, '::after').transform }; });
  I.questOpenBefore = await questNow();
  I.questFold = { tapped: await tap('#btn-h2-quest') }; await page.evaluate(() => window.__synesQA.stepTicks(7)); await page.waitForTimeout(300); Object.assign(I.questFold, await questNow());
  await page.screenshot({ path: path.join(out, 'hud02-quest-folded.png') });
  I.questOpen = { tapped: await tap('#btn-h2-quest') }; await page.evaluate(() => window.__synesQA.stepTicks(7)); await page.waitForTimeout(300); Object.assign(I.questOpen, await questNow());
  // fullscreen: the HUD button is there where the page can go fullscreen; a tap flips it (Edge on the PC)
  I.fullscreen = { shown: await page.evaluate(() => !document.querySelector('#btn-fullscreen').hidden) };
  // wait out the game's 350 ms double-tap guard (main.ts touchend): it cancels a second quick touch on the HUD, and the button acts on click
  if (I.fullscreen.shown) { await page.waitForTimeout(450); await tap('#btn-fullscreen'); await page.waitForTimeout(500); I.fullscreen.after = await page.evaluate(() => ({ el: !!document.fullscreenElement, pressed: document.querySelector('#btn-fullscreen').getAttribute('aria-pressed') }));
    if (I.fullscreen.after.el) { await page.evaluate(() => document.exitFullscreen?.()); await page.waitForTimeout(400); }
    // team A item 4: fullscreen 120 ms after another button counts too
    await page.waitForTimeout(450); await tap('#btn-dodge'); await page.waitForTimeout(120); await tap('#btn-fullscreen'); await page.waitForTimeout(500);
    I.fullscreen.after120ms = await page.evaluate(() => ({ el: !!document.fullscreenElement, pressed: document.querySelector('#btn-fullscreen').getAttribute('aria-pressed') })); }
  I.errors = errors;
  console.log('interactions', JSON.stringify(I));
  await ctx.close();
}

// ---- sheets: the owner's image (each phone screen cut to 390 px wide) beside the game at 390 wide
if (fs.existsSync(ref) && want('sheet')) {
  const img = (f) => `data:image/${f.endsWith('.webp') ? 'webp' : 'png'};base64,` + fs.readFileSync(f).toString('base64');
  const k = 390 / 556; // the reference's phone screens: x 27..583 / 630..1186, y 180..1192 of the 1215x1295 image
  const refCell = (x0, cap) => `<figure><div style="width:390px;height:710px;overflow:hidden;position:relative"><img src="${img(ref)}" style="position:absolute;left:${-x0 * k}px;top:${-180 * k}px;width:${1215 * k}px;height:${1295 * k}px"></div><figcaption>${cap}</figcaption></figure>`;
  const gameCell = (f, cap) => { if (!fs.existsSync(path.join(out, f))) return ''; const [cw, ch] = (f.match(/(\d+)x(\d+)/) ?? [0, 390, 844]).slice(1).map(Number), s = Math.min(390 / cw, 844 / ch);
    return `<figure><img src="${img(path.join(out, f))}" style="width:${cw * s}px;height:${ch * s}px"><figcaption>${cap}</figcaption></figure>`; };
  for (const [name, cells] of [['sheet-shown', [refCell(27, 'ภาพอ้างอิง: แสดง'), gameCell('hud02-390x844-shown.png', 'เกมจริง 390×844: แสดง'), gameCell('hud02-390x844-boss-shown.png', 'เกมจริง: สู้บอส แสดง')]],
    ['sheet-hidden', [refCell(630, 'ภาพอ้างอิง: ซ่อน'), gameCell('hud02-390x844-hidden.png', 'เกมจริง 390×844: ซ่อน'), gameCell('hud02-390x844-boss-hidden.png', 'เกมจริง: สู้บอส ซ่อน')]],
    ['sheet-sizes', [gameCell('hud02-360x780-shown.png', '360×780 แสดง'), gameCell('hud02-375x667-shown.png', '375×667 แสดง'), gameCell('hud02-430x932-hidden.png', '430×932 ซ่อน'), gameCell('default-390x844.png', 'HUD เดิม (ค่าเริ่มต้น) 390×844')]]]) {
    const sheet = await browser.newPage({ viewport: { width: 1290, height: 900 }, deviceScaleFactor: 1 });
    await sheet.setContent(`<body style="margin:0;background:#0b1020;color:#eee;font:14px system-ui;display:flex;gap:20px;padding:10px;align-items:flex-start">${cells.join('')}<style>figure{margin:0}figcaption{margin-top:6px}</style></body>`);
    await sheet.waitForTimeout(500); await sheet.screenshot({ path: path.join(out, `${name}.png`), fullPage: true }); await sheet.close();
  }
}
fs.writeFileSync(path.join(out, 'hud02-report.json'), JSON.stringify(report, null, 1));
await browser.close(); srv.close();
