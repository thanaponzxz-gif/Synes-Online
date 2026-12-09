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

async function open({ w, h, dpr = 2, q = 'low', hud02 = true, boss = false, rail = null, touch = true, extra = '' }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: touch, hasTouch: touch });
  await ctx.addInitScript((r) => { try { localStorage.setItem('synes.player', 'knight'); localStorage.removeItem('synes.hudskin'); if (r) localStorage.setItem('synes.hud02.rail', r); else localStorage.removeItem('synes.hud02.rail'); localStorage.removeItem('synes.hud02.quest'); } catch {} }, rail);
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
  if (box['h2-rail']) for (const top of ['top-left', 'boss', 'objective']) if (box[top] && touch(box['h2-rail'], box[top])) overlaps.push(`h2-rail×${top}`);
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
  return { name, banner, size: [innerWidth, innerHeight], hidden: document.body.classList.contains('h2-hidden'), box, overlaps, small, off, overPlayer, ring: document.querySelector('.h2-ring-auto')?.textContent ?? null,
    tags: ['btn-skill', 'btn-skill2', 'btn-skill3'].map((id) => document.getElementById(id)?.querySelector('.atag')?.textContent ?? ''), auto: { ...W.auto.s }, tick: W.tick };
});

async function shoot(opt, file) {
  if (!want(file)) return;
  const { ctx, page, errors } = await open(opt);
  // safe = an iPhone notch + home bar (47 / 34 px) forced into the game's safe-area variables (Edge on the PC has no insets)
  if (opt.safe) await page.addStyleTag({ content: 'html, body { --st: 47px !important; --sb: 34px !important; --sl: 0px !important; --sr: 0px !important; }' });
  await scene(page, opt.scene ?? 'field', opt.hud02 !== false);
  if (opt.hide) { const b = await page.locator('#btn-h2-face').boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }
  await settle(page);
  if (opt.hudOnly) await page.addStyleTag({ content: '#game { visibility: hidden !important; } html, body { background: #000 !important; }' });
  await page.screenshot({ path: path.join(out, file) });
  report.layout[file] = await layout(page); report.errors[file] = errors;
  const L = report.layout[file]; console.log(file, JSON.stringify({ name: L.name, banner: L.banner, hidden: L.hidden, ring: L.ring, tags: L.tags, overlaps: L.overlaps, small: L.small, off: L.off, overPlayer: L.overPlayer, errors: errors.length }));
  await ctx.close();
}

// ---- shots: the two states at the reference phone width, three more phone sizes, the boss fight, the default HUD for before/after
for (const [w, h] of [[390, 844], [360, 780], [430, 932], [375, 667]]) for (const hide of [false, true]) await shoot({ w, h, hide }, `hud02-${w}x${h}-${hide ? 'hidden' : 'shown'}.png`);
for (const [w, h] of [[390, 844], [375, 667]]) for (const hide of [false, true]) await shoot({ w, h, hide, safe: true }, `hud02-${w}x${h}-safe-${hide ? 'hidden' : 'shown'}.png`);
await shoot({ w: 390, h: 844, scene: 'boss' }, 'hud02-390x844-boss-shown.png');
await shoot({ w: 390, h: 844, scene: 'boss', hide: true }, 'hud02-390x844-boss-hidden.png');
// the short phone in the boss fight (the boss bar + quest + bag + banner + rail are tightest there), with and without a notch
for (const safe of [false, true]) for (const hide of [false, true]) await shoot({ w: 375, h: 667, scene: 'boss', hide, safe }, `hud02-375x667${safe ? '-safe' : ''}-boss-${hide ? 'hidden' : 'shown'}.png`);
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
  const { ctx, page, errors } = await open({ w: 390, h: 844, extra: '&ult=1' });
  const I = report.interactions, center = async (sel) => { const b = await page.locator(sel).boundingBox(); return b ? [b.x + b.width / 2, b.y + b.height / 2] : null; };
  const tap = async (sel) => { const c = await center(sel); if (!c) return false; await page.touchscreen.tap(c[0], c[1]); return true; };
  // the OR of the button bits the sim received since `from` (log chunks [count, mx, mz, b]; commands start with 0)
  const bits = (from) => page.evaluate((f) => { const d = window.__synes.log.data; let o = 0, mx = 0; for (let i = f; i + 3 < d.length; i += 4) if (d[i] >= 1) { o |= d[i + 3]; if (Math.abs(d[i + 1]) > Math.abs(mx)) mx = d[i + 1]; } return { b: o, mx }; }, from);
  const logLen = () => page.evaluate(() => window.__synes.log.data.length - 4);
  const press = async (sel, bit, wait = 2) => { const n = await logLen(); const ok = await tap(sel); await page.evaluate((k) => window.__synesQA.stepTicks(k), wait); const r = await bits(Math.max(0, n)); return { tapped: ok, bitSeen: !!(r.b & bit) }; };
  const st = () => page.evaluate(() => ({ hidden: document.body.classList.contains('h2-hidden'), saved: localStorage.getItem('synes.hud02.rail'), rail: ['btn-skill3', 'btn-skill2', 'btn-skill', 'btn-attack'].map((id) => getComputedStyle(document.getElementById(id)).display), ring: getComputedStyle(document.getElementById('btn-h2-ring')).display, chev: getComputedStyle(document.querySelector('.h2-chev')).transform, ringText: document.querySelector('.h2-ring-auto').textContent, auto: { ...window.__synes.world.auto.s } }));
  I.start = await st();
  I.skill3 = await press('#btn-skill3', 64);
  await page.evaluate(() => window.__synesQA.stepTicks(40));
  I.skill1 = await press('#btn-skill', 4); await page.evaluate(() => window.__synesQA.stepTicks(40));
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
  // skill 3 by keyboard (PC) while the strip is hidden: the key is global, the hidden button is not needed
  { const n = await logLen(); await page.keyboard.press('Digit3'); await page.evaluate(() => window.__synesQA.stepTicks(2)); I.key3Hidden = { bitSeen: !!((await bits(Math.max(0, n))).b & 64) }; }
  I.hiddenHit = await page.evaluate(() => { const ids = ['btn-skill3', 'btn-skill2', 'btn-skill', 'btn-attack']; return ids.map((id) => { const el = document.getElementById(id); return getComputedStyle(el).display === 'none'; }); });
  I.ringMatchesSim = await page.evaluate(() => { const s = window.__synes.world.auto.s; return { text: document.querySelector('.h2-ring-auto').textContent, enabled: s.enabled, skills: s.skills }; });
  I.ringTap = { tapped: await tap('#btn-h2-ring') }; Object.assign(I.ringTap, await st());
  // Auto off / on from the pause menu (the switch's home in HUD-02, owner 2026-12-09), then the ring follows the sim
  // the pause button acts on click: wait out the game's 350 ms double-tap guard first, then let the click land
  await page.waitForTimeout(450); await tap('#btn-pause'); await page.waitForTimeout(200); I.pauseRow = await page.evaluate(() => ({ menu: document.querySelector('#paused').classList.contains('show'), row: getComputedStyle(document.querySelector('#h2-row-auto')).display, checked: document.querySelector('#h2-chk-auto').checked, disabled: document.querySelector('#h2-chk-auto').disabled,
    inView: ['#h2-row-auto', '#h2-btn-autoset'].map((sel) => { const r = document.querySelector(sel).getBoundingClientRect(), c = document.querySelector('#paused .card').getBoundingClientRect(); return r.height > 0 && r.top >= Math.max(0, c.top) && r.bottom <= Math.min(innerHeight, c.bottom); }) }));
  await page.evaluate(() => document.querySelector('#h2-chk-auto').click());
  await page.evaluate(() => document.querySelector('#btn-resume').click());
  await page.evaluate(() => window.__synesQA.stepTicks(3));
  await tap('#btn-h2-face'); await page.evaluate(() => window.__synesQA.stepTicks(1));
  I.autoAfterSwitch = await st();
  await tap('#btn-h2-ring');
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
  // the quest pill folds and opens
  I.questFold = { tapped: await tap('#btn-h2-quest'), folded: await page.evaluate(() => document.querySelector('#objective').classList.contains('h2-fold')) };
  await page.evaluate(() => window.__synesQA.stepTicks(7));
  I.questOpen = { tapped: await tap('#btn-h2-quest'), folded: await page.evaluate(() => document.querySelector('#objective').classList.contains('h2-fold')) };
  // fullscreen: the HUD button is there where the page can go fullscreen; a tap flips it (Edge on the PC)
  I.fullscreen = { shown: await page.evaluate(() => !document.querySelector('#btn-fullscreen').hidden) };
  // wait out the game's 350 ms double-tap guard (main.ts touchend): it cancels a second quick touch on the HUD, and the button acts on click
  if (I.fullscreen.shown) { await page.waitForTimeout(450); await tap('#btn-fullscreen'); await page.waitForTimeout(500); I.fullscreen.after = await page.evaluate(() => ({ el: !!document.fullscreenElement, pressed: document.querySelector('#btn-fullscreen').getAttribute('aria-pressed') })); }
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
