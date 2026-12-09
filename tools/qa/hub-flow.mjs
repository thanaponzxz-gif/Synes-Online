// DES-050 §8 acceptance walk-through of the hub "แคมป์ลูเมน" on a Seyrin build (ninja stages + the hub flow), served here as static files
// (no game server: the offline trial, ADR-027).
//   node tools/qa/hub-flow.mjs <seyrinBuildDir> [outDir]
// Build: SYNES_SEYRIN_PUBLIC=1 SYNES_SEYRIN_DIR=C:/SYNES_ASSETS/seyrin/public-build-source npx vite build --outDir <dir>
// Phases (each writes shots + numbers into outDir/report.json and report.md):
//   A. flow, Low, landscape 844x390 and portrait 390x844 (touch, 30 fps cap like a phone): start -> "เข้าเมือง" -> hub -> each warp
//      (walk in, card, "ยกเลิก" + re-open, double tap "เดินทาง") -> the stage -> victory (the test bot, `?start=boss`) -> "กลับเมือง" -> hub
//      ("ผ่านแล้ว"); portrait also takes the post-boss "ไปต่อ" path (the `synes-travel` event lane/owner-fixes-1207 sends) and the pause
//      menu's "กลับเมือง" mid-run; button / text / hero sizes; reserved warning hues in the hub pictures.
//   B. load failure: the frost lake's own chunk blocked -> the loading screen offers "ลองใหม่" / "กลับเมือง"; no run starts twice.
//   C. hub budget on Low: draw calls / triangles at 12 spots x 3 camera turns (max), the frames' own triangles.
//   D. 10 round trips hub <-> meadow: geometries / textures / scene objects at every hub arrival (no growth per trip).
//   E. load times, 5 fresh pages, network 10 Mbps / RTT 100 ms (CDP), this PC's CPU: tap -> hub (cold), hub -> meadow (cold),
//      meadow -> hub (warm), hub -> meadow (warm); loading screen shown after the tap (ms).
//   F. team A review 2026-12-09 (A2 / A4 / A5, ring, camera), both orientations: tags >= 8 px from the HUD and each other in the frame
//      that lifts the loading screen, by each warp and right after the screen turns; 0 reserved-hue pixels added (spawn, the gold up
//      close); the town camera settled when the loading screen lifts (also back from the boss road); the defeat card's words.
//   G. the post-boss gate (lane/owner-fixes-1207, merged): win -> "ไปที่วาป" -> walk into the gate -> route card -> "ไปต่อ" (the next stage in the
//      same page) / "กลับเมือง" (the town); the end of the demo route; "ผ่านแล้ว" marks; no gate left in the town.
// LIMITS: Edge + SwiftShader (software GPU) on a PC, not a phone: fps and times are not a phone's. Android / iPhone: not tested.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const build = path.resolve(process.argv[2] || 'dist');
const out = path.resolve(process.argv[3] || 'docs/qa/hub-v01');
const only = (process.env.HUB_PHASES || 'ABCDEFG').toUpperCase();
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
let expectBlocked = false;
const report = { missingFiles: [], build: path.basename(build), note: 'Edge + SwiftShader on a PC, touch emulation, DPR 1, ?q=low (Low), ?offline; not a phone', checks: [], shots: [], errors: [] };
const check = (name, ok, detail = '') => { report.checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  - ' + detail : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LAND = { width: 844, height: 390 }, PORT = { width: 390, height: 844 };

async function newPage(vp, q, { net = false } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch { /* */ } });
  const page = await ctx.newPage();
  // page exceptions count as errors (phase B blocks the frost chunk on purpose: its failure is expected there); failed files are listed
  page.on('pageerror', (e) => { if (!(expectBlocked && /hymarFx/.test(e.message))) report.errors.push(`${vp.width}x${vp.height} ${q}: ${e.message}`); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|hymarFx/.test(m.text())) report.errors.push(`${vp.width}x${vp.height} console: ${m.text().slice(0, 200)}`); });
  page.on('response', (r) => { if (r.status() >= 400) report.missingFiles.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  if (net) { const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 }); }
  await page.goto(base + q, { waitUntil: 'load' });
  return { ctx, page };
}
const shot = async (page, name, note = '') => { const f = path.join(out, name); await page.screenshot({ path: f }); report.shots.push({ name, note }); console.log('shot', name); return f; };
const state = (page) => page.evaluate(() => window.__synes?.state ?? 'none');
const loadingGone = (page) => page.waitForFunction(() => document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 180000 });
async function waitStart(page) { await page.waitForFunction(() => { const b = document.getElementById('btn-start'); return b && !b.disabled && b.textContent === 'เข้าเมือง'; }, null, { timeout: 240000 }); }
async function waitHub(page) { await page.waitForFunction(() => window.__synes?.state === 'hub' && window.__synesHub?.qa()?.inside, null, { timeout: 240000 }); await loadingGone(page); await wait(600); }
async function waitRun(page) { await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 240000 }); await loadingGone(page); await wait(600); }
const hubQa = (page) => page.evaluate(() => window.__synesHub.qa());
// each warp's approach: 2.2 m out on a side clear of the camp props (the meadow frame stands behind the main tent, so from the east)
const STAGES = [{ key: 'meadow', gate: [-4, -4], from: [2.2, 0], key0: 'KeyA' }, { key: 'frost', gate: [0, -5.5], from: [0, 2.2], key0: 'KeyW' }, { key: 'windleaf', gate: [4.5, -3.5], from: [0, 2.2], key0: 'KeyW' }];

/** walk into a warp: stand 2.2 m out from it (the hub re-arms its card there), hold one key toward it until its card opens */
async function walkIn(page, s) {
  await page.evaluate(([x, z]) => window.__synesHub.place(x, z), [s.gate[0] + s.from[0], s.gate[1] + s.from[1]]);
  await wait(200);
  await page.keyboard.down(s.key0);
  try { await page.waitForFunction(() => !!window.__synesHub.qa().card, null, { timeout: 8000 }); } finally { await page.keyboard.up(s.key0); }
  await wait(250);
}
/** every visible button in these roots at least 44 x 44 CSS px; text sizes of the tags / card */
async function sizes(page) {
  return page.evaluate(() => {
    const bad = [], vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    for (const b of document.querySelectorAll('.hub-card button, .hub-shop, #btn-pause, #btn-bag, .hub-fail button')) if (vis(b)) { const r = b.getBoundingClientRect(); if (r.width < 44 || r.height < 44) bad.push(`${b.className || b.id} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`); }
    const fonts = [...document.querySelectorAll('.hub-tag-short, .hub-tag-name, .hub-badge, .hub-card p, .hub-card-title')].filter(vis).map((e) => parseFloat(getComputedStyle(e).fontSize));
    // the hero's drawn height: every visible, non-flat mesh under the player's actor root (the KayKit body rides there), 8 box corners each
    const s = window.__synes, root = s.view.actorNode(s.world.player.id)?.parent, P = { x: 0, y: 0, vis: false };
    let y0 = Infinity, y1 = -Infinity;
    root?.traverse((o) => {
      if (!o.isMesh || !o.geometry) return; for (let p = o; p; p = p.parent) if (!p.visible) return;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (b.max.y - b.min.y < 0.05) return;
      const e = o.matrixWorld.elements;
      for (let i = 0; i < 8; i++) { const x = i & 1 ? b.max.x : b.min.x, y = i & 2 ? b.max.y : b.min.y, z = i & 4 ? b.max.z : b.min.z;
        s.view.project(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], P); y0 = Math.min(y0, P.y); y1 = Math.max(y1, P.y); }
    });
    return { bad, minFont: fonts.length ? Math.min(...fonts) : null, heroH: y1 > y0 ? y1 - y0 : null };
  });
}
/** pixels in the reserved hues that the hub ADDS: the same frozen frame with the hub's frames / tags shown and hidden; also the stage's
 *  own (inherited) count, so it can be traced to its source.
 *  `added` = reserved with the hub on, not with it off, AND the colour really changed (sum |delta| > 12 over R, G, B); a pixel that is
 *  the same colour either way to within rounding (2 levels apart, straddling the 39 deg cut-off) is counted apart as `straddle`, not hidden.
 *  `inTag` = how many of the added pixels lie on a name tag (its box +- 4 px), `onFrames` = the rest (the 3D frames / anything else). */
async function reservedAdded(page, name) {
  await page.evaluate(() => window.__synesQA.freeze()); await wait(400);
  const on = await shot(page, name, 'reserved-hue check (hub additions shown)');
  const tagBoxes = await page.evaluate(() => window.__synesHub.rects()?.tags ?? []);
  await page.evaluate(() => window.__synesHub.adds(false)); await wait(400);
  const offF = path.join(out, name.replace('.png', '-without-hub.png')); await page.screenshot({ path: offF });
  await page.evaluate(() => { window.__synesHub.adds(true); window.__synesQA.unfreeze(); });
  const [a, b] = [fs.readFileSync(on).toString('base64'), fs.readFileSync(offF).toString('base64')];
  return page.evaluate(async ([da, db, tags]) => {
    const img = async (d) => { const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob()); const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return g.getImageData(0, 0, bmp.width, bmp.height); };
    const A = await img(da), B = await img(db);
    const res = (px, i) => { const r = px[i] / 255, gg = px[i + 1] / 255, bb = px[i + 2] / 255, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), dl = mx - mn; if (mx < 0.5 || dl / mx < 0.6) return false;
      let h = mx === r ? ((gg - bb) / dl) % 6 : mx === gg ? (bb - r) / dl + 2 : (r - gg) / dl + 4; h *= 60; if (h < 0) h += 360; const near = (x) => Math.min(Math.abs(h - x), 360 - Math.abs(h - x)) <= 15; return near(24) || near(350); };
    let added = 0, straddle = 0, inherited = 0, inTag = 0, box = null; const pts = [];
    for (let i = 0; i < A.data.length; i += 4) {
      const ra = res(A.data, i), rb = res(B.data, i);
      if (rb) inherited++;
      if (ra && !rb) {
        const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
        if (d <= 12) { straddle++; continue; }
        added++; const p = i / 4, x = p % A.width, y = Math.floor(p / A.width); box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
        if (tags.some((t) => x >= t.l - 4 && x <= t.r + 4 && y >= t.t - 4 && y <= t.b + 4)) inTag++;
        if (pts.length < 12) pts.push([x, y, A.data[i], A.data[i + 1], A.data[i + 2]]);
      }
    }
    return { added, addedBox: box, inherited, straddle, inTag, onFrames: added - inTag, pts };
  }, [a, b, tagBoxes]);
}
/** reserved hues: the owner's rule (bossfx tools): hue within 15 deg of #FF7A1A (24 deg) or #FF3355 (350 deg), S >= 0.6, V >= 0.5 */
/** the frozen sim, the bot playing, stepped until the result card (or a limit) */
async function winRun(page, maxTicks = 30 * 60 * 6) {
  await page.evaluate(() => { window.__synesQA.freeze(); window.__synesHub.qaBot(true); });
  let t = 0;
  while (t < maxTicks) {
    const n = await page.evaluate(() => window.__synesQA.stepTicks(240, false)); t += n;
    if ((await state(page)) === 'done' || n === 0) break;
  }
  await page.evaluate(() => { window.__synesHub.qaBot(false); window.__synesQA.unfreeze(); });
  const won = await page.evaluate(() => !!window.__synes.world.victory);
  if (won) await page.waitForFunction(() => document.getElementById('victory')?.classList.contains('show'), null, { timeout: 10000 }).catch(() => {});
  await wait(1800); // the reward line (offline trial) comes 0.2-1.5 s later
  return { won, ticks: t };
}

// ------------------------------------------------------------------ A. flow
if (only.includes('A')) for (const [tag, vp] of [['land', LAND], ['port', PORT]]) {
  const { ctx, page } = await newPage(vp, '?offline&q=low&start=boss&seed=5');
  await waitStart(page);
  await shot(page, `A-${tag}-01-start.png`, 'start screen: the button says "เข้าเมือง"');
  await page.tap('#btn-start');
  const shownAt = await page.evaluate(() => window.__loading2?.shownAt ?? null);
  check(`${tag}: the loading screen names the town`, (await page.evaluate(() => `${document.getElementById('l2-no').textContent} · ${document.getElementById('l2-name').textContent}`)) === 'เมือง · แคมป์ลูเมน');
  await waitHub(page);
  check(`${tag}: start -> hub (no run, no sim step)`, (await state(page)) === 'hub' && shownAt !== null);
  await shot(page, `A-${tag}-02-hub.png`, 'the hub at the spawn (0,1.5): three warps, their tags');
  const rp = await reservedAdded(page, `A-${tag}-02b-hub-hue.png`);
  report[`reserved_${tag}_spawn`] = rp;
  check(`${tag}: the hub adds no reserved warning hue (frames / tags on vs off, same frozen frame)`, rp.added === 0, JSON.stringify(rp));
  const sz = await sizes(page); check(`${tag}: hub buttons >= 44 px`, !sz.bad.length, sz.bad.join(', ')); check(`${tag}: hero on screen >= 38 px tall`, sz.heroH !== null && sz.heroH >= 38, `${sz.heroH?.toFixed(1)} px`);
  // the supply point
  await page.evaluate(() => window.__synesHub.place(2.6, -3.1, 0, -1)); await wait(500);
  check(`${tag}: "กระเป๋า / ร้าน" near the old signpost`, await page.isVisible('.hub-shop'));
  await shot(page, `A-${tag}-03-shop.png`, 'standing at the signpost: the supply-point button');
  await page.tap('.hub-shop'); await wait(700);
  check(`${tag}: the button opens the vault page`, await page.evaluate(() => !document.getElementById('vault').classList.contains('hidden')));
  await shot(page, `A-${tag}-04-vault.png`, 'the vault page from the hub (offline trial)');
  await page.evaluate(() => window.__synesLoot.close()); await wait(300);
  // the edge
  await page.evaluate(() => window.__synesHub.place(0, 6.5, 0, 1)); await page.keyboard.down('KeyS'); await wait(1600); await page.keyboard.up('KeyS');
  const e = await hubQa(page); check(`${tag}: the camp edge stops the walk`, Math.hypot(e.x, e.z) <= 7.6 + 1e-3, `r=${Math.hypot(e.x, e.z).toFixed(2)}`);
  await shot(page, `A-${tag}-05-edge.png`, 'walked into the camp edge: "เลือกวาปเพื่อออกเดินทาง"');
  const order = tag === 'land' ? STAGES : [STAGES[0]];
  for (const s of order) {
    await walkIn(page, s);
    const q = await hubQa(page); check(`${tag}: walking into the ${s.key} warp opens its card`, q.card === s.key);
    await shot(page, `A-${tag}-10-${s.key}-card.png`, `the ${s.key} confirm card`);
    const cs = await sizes(page); check(`${tag}: card buttons >= 44 px, text >= 14 px`, !cs.bad.length && cs.minFont >= 14, `${cs.bad.join(', ')} minFont ${cs.minFont}`);
    if (s.key === 'meadow') {
      const rc = await reservedAdded(page, `A-${tag}-10b-card-hue.png`); report[`reserved_${tag}_card`] = rc;
      check(`${tag}: the card adds no reserved hue`, rc.added === 0, JSON.stringify(rc));
      await page.tap('.hub-cancel'); await wait(1200);
      check(`${tag}: "ยกเลิก" closes it and it does not pop up again while standing there`, !(await hubQa(page)).card);
      await walkIn(page, s);
      check(`${tag}: walking out and in again re-opens it`, (await hubQa(page)).card === s.key);
    }
    const before = (await page.evaluate(() => window.__synesHub.trips())).length;
    await page.evaluate(() => { const b = document.querySelector('.hub-go'); b.click(); b.click(); b.click(); }); // tapped three times
    await waitRun(page);
    const trips = await page.evaluate(() => window.__synesHub.trips());
    check(`${tag}: three taps on "เดินทาง" = one trip`, trips.length === before + 1, `${trips.length - before}`);
    check(`${tag}: ${s.key} run started with its ruleset`, (await page.evaluate(() => window.__synes.world.ruleset)) === { meadow: 'ninja-roam-2', frost: 'ninja-stage2-2', windleaf: 'ninja-windleaf-1' }[s.key]);
    await shot(page, `A-${tag}-11-${s.key}-run.png`, `${s.key}: the run after the warp (?start=boss: at the spring before the boss)`);
    if (tag === 'port' && s.key === 'meadow') { // the pause menu's "กลับเมือง" mid-run, then the warp again
      await page.tap('#btn-pause'); await wait(400);
      check(`${tag}: the pause menu has "กลับเมือง" in a run`, await page.isVisible('#btn-tohub'));
      await shot(page, `A-${tag}-12-pause-tohub.png`, 'pause menu in a run: "กลับเมือง"');
      await page.tap('#btn-tohub'); await waitHub(page);
      check(`${tag}: pause -> "กลับเมือง" -> hub`, (await state(page)) === 'hub');
      await walkIn(page, s); await page.tap('.hub-go'); await waitRun(page);
    }
    const r = await winRun(page);
    check(`${tag}: ${s.key} won by the test bot`, r.won, `${r.ticks} ticks`);
    if (!r.won) { await shot(page, `A-${tag}-13-${s.key}-nowin.png`); break; }
    await shot(page, `A-${tag}-13-${s.key}-victory.png`, `${s.key}: the result card over the finished arena`);
    check(`${tag}: the card's second button is "กลับเมือง"`, (await page.evaluate(() => document.querySelector('#victory .camp').textContent)) === 'กลับเมือง');
    if (tag === 'port') { // the post-boss "ไปต่อ" (lane/owner-fixes-1207 sends this event): meadow -> frost, then frost's card -> back to town
      await page.evaluate(() => dispatchEvent(new CustomEvent('synes-travel', { detail: { to: 'frost' } })));
      await waitRun(page);
      check(`${tag}: "ไปต่อ" (synes-travel frost) starts the frost lake`, (await page.evaluate(() => window.__synes.world.ruleset)) === 'ninja-stage2-2');
      await shot(page, `A-${tag}-14-next-frost.png`, '"ไปต่อ" from the meadow: the frost lake');
      const r2 = await winRun(page); check(`${tag}: frost won by the test bot`, r2.won, `${r2.ticks} ticks`);
    }
    await page.tap('#victory .camp');
    await waitHub(page);
    const back = await hubQa(page);
    check(`${tag}: "กลับเมือง" -> hub, the hero at the spawn`, Math.hypot(back.x - 0, back.z - 1.5) < 0.05);
    check(`${tag}: the offline win marks "ผ่านแล้ว"`, back.cleared.includes(s.key), back.cleared.join(','));
    await shot(page, `A-${tag}-15-${s.key}-back.png`, `back in town after ${s.key}: "ผ่านแล้ว"`);
  }
  const stored = await page.evaluate(() => localStorage.getItem('synes.offlineHub'));
  check(`${tag}: the trial hub record holds only cleared / lastStage`, !!stored && Object.keys(JSON.parse(stored)).sort().join() === 'cleared,lastStage,v', stored);
  await ctx.close();
}

// ------------------------------------------------------------------ B. load failure
if (only.includes('B')) {
  expectBlocked = true;
  const { ctx, page } = await newPage(LAND, '?offline&q=low&seed=5');
  await waitStart(page); await page.tap('#btn-start'); await waitHub(page);
  await page.route(/hymarFx[^/]*\.js/, (r) => r.abort());
  await walkIn(page, STAGES[1]); await page.tap('.hub-go');
  await page.waitForSelector('.hub-fail:not([hidden])', { timeout: 120000 });
  check('B: a failed stage load shows "ลองใหม่" / "กลับเมือง"', (await page.evaluate(() => [...document.querySelectorAll('.hub-fail button')].map((b) => b.textContent).join('/'))) === 'ลองใหม่/กลับเมือง');
  check('B: no run started', (await state(page)) === 'menu');
  await shot(page, 'B-01-load-fail.png', 'the frost lake chunk blocked: the loading screen offers a retry or the way back');
  await page.unroute(/hymarFx[^/]*\.js/);
  await page.tap('.hub-fail button.primary'); await waitRun(page);
  expectBlocked = false;
  check('B: "ลองใหม่" then loads the frost lake', (await page.evaluate(() => window.__synes.world.ruleset)) === 'ninja-stage2-2');
  await ctx.close();
}

// ------------------------------------------------------------------ C. hub budget (Low)
if (only.includes('C')) for (const [tag, vp] of [['land', LAND], ['port', PORT]]) {
  const { ctx, page } = await newPage(vp, '?offline&q=low&seed=5');
  await waitStart(page); await page.tap('#btn-start'); await waitHub(page);
  const spots = [[0, 1.5], [-4, -2.2], [0, -3.3], [4.5, -1.6], [2.6, -3.1], [0, 7.3], [-7.2, 0], [7.2, 0], [-5, 5], [5, 5], [-3, -6.5], [3, -6.5]];
  const rows = [];
  // the worst case: everything the town scene holds drawn at once (every visible mesh, every instance; team A review 2026-12-09 A1)
  const all = await page.evaluate(() => {
    let calls = 0, tris = 0; const by = {};
    window.__synes.view.scene.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; for (let p = o; p; p = p.parent) if (!p.visible) return;
      const g = o.geometry, n = g.index ? g.index.count : g.attributes.position?.count ?? 0, inst = o.isInstancedMesh ? (o.count > 0 || /^forest_/.test(o.name) ? o.instanceMatrix.count : 0) : 1; if (!n || !inst) return; // (the forest's culler keeps all instances in the buffer; an idle effect pool draws none)
      const mats = Array.isArray(o.material) ? o.material.length : 1, t = o.isPoints || o.isLine ? 0 : Math.round((n / 3) * inst);
      calls += mats; tris += t; let k = o.name; for (let p = o.parent; !k && p; p = p.parent) k = p.name; k ||= o.type; (by[k] ??= [0, 0]); by[k][0] += mats; by[k][1] += t;
    });
    return { calls, tris, by: Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 40) };
  });
  report[`budgetAll_${tag}`] = all;
  check(`C ${tag}: the whole town scene drawn at once (worst case) <= 80 calls / 200k triangles`, all.calls <= 80 && all.tris <= 200000, `${all.calls} calls / ${all.tris} tris`);
  for (const [x, z] of spots) for (const yaw of [0, 0.8, -0.8]) {
    const r = await page.evaluate(async ([x, z, yaw]) => {
      window.__synesHub.place(x, z, 0, -1); window.__synes.view.camYaw = yaw;
      for (let i = 0; i < 4; i++) await new Promise((res) => requestAnimationFrame(res));
      const i = window.__synes.view.renderer.info; return { calls: i.render.calls, tris: i.render.triangles };
    }, [x, z, yaw]);
    rows.push({ x, z, yaw, ...r });
  }
  await page.evaluate(() => { window.__synes.view.camYaw = 0; window.__synesHub.place(0, 1.5); });
  const max = { calls: Math.max(...rows.map((r) => r.calls)), tris: Math.max(...rows.map((r) => r.tris)) };
  const q = await hubQa(page);
  report[`budget_${tag}`] = { rows, max, gateTris: q.gateTris };
  check(`C ${tag}: hub <= 80 draw calls on Low (12 spots x 3 turns)`, max.calls <= 80, JSON.stringify(max));
  check(`C ${tag}: hub <= 200k triangles on Low (12 spots x 3 turns)`, max.tris <= 200000, JSON.stringify(max));
  check(`C ${tag}: warp frames + veils <= 2,000 triangles (2 meshes)`, q.gateTris <= 2000, `${q.gateTris}`);
  if (tag === 'port') { await ctx.close(); continue; }
  // 20 s walking in circles: frame times (SwiftShader: not a phone's fps; the 10 min phone test is still to do)
  const ft = await page.evaluate(async () => {
    const t = []; let last = performance.now(), a = 0; const end = last + 20000;
    while (performance.now() < end) { await new Promise((r) => requestAnimationFrame(r)); const n = performance.now(); t.push(n - last); last = n; a += 0.05; window.__synesHub.place(Math.cos(a) * 4, Math.sin(a) * 4, -Math.sin(a), Math.cos(a)); }
    t.sort((x, y) => x - y); return { frames: t.length, median: t[t.length >> 1], p95: t[Math.floor(t.length * 0.95)], over50: t.filter((x) => x > 50).length / t.length };
  });
  report.walk20s = ft; console.log('walk 20 s', ft);
  await ctx.close();
}

// ------------------------------------------------------------------ D. 10 round trips
if (only.includes('D')) {
  const { ctx, page } = await newPage(LAND, '?offline&q=low&seed=5');
  await waitStart(page); await page.tap('#btn-start'); await waitHub(page);
  const mem = () => page.evaluate(() => { const s = window.__synes, m = s.view.renderer.info.memory; let o = 0; s.view.scene.traverse(() => o++); return { geo: m.geometries, tex: m.textures, objects: o }; });
  const rows = [await mem()];
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.__synesHub.travel('meadow')); await waitRun(page);
    await page.evaluate(() => window.__synesHub.travel('hub')); await waitHub(page);
    rows.push(await mem());
  }
  report.roundTrips = rows; console.log('round trips', rows);
  const grow = (k) => rows[rows.length - 1][k] - rows[1][k];
  check('D: 10 hub <-> meadow trips: no growth after the first (geometries / textures / objects)', grow('geo') <= 0 && grow('tex') <= 0 && grow('objects') <= 0, `trip1 ${JSON.stringify(rows[1])} trip10 ${JSON.stringify(rows[rows.length - 1])}`);
  await ctx.close();
}

// ------------------------------------------------------------------ E. load times
if (only.includes('E')) {
  const runs = [];
  for (let i = 0; i < 5; i++) {
    const { ctx, page } = await newPage(LAND, '?offline&q=low&seed=5', { net: true });
    await waitStart(page); await page.tap('#btn-start'); await waitHub(page);
    await page.evaluate(() => window.__synesHub.travel('meadow')); await waitRun(page);
    await page.evaluate(() => window.__synesHub.travel('hub')); await waitHub(page);
    await page.evaluate(() => window.__synesHub.travel('meadow')); await waitRun(page);
    const t = await page.evaluate(() => window.__synesHub.trips());
    runs.push(t.map((x) => ({ to: x.to, shownMs: Math.round(x.shownMs), readyMs: Math.round(x.readyMs) })));
    await ctx.close();
  }
  const col = (k) => { const v = runs.map((r) => r[k].readyMs).sort((a, b) => a - b); return { median: v[2], max: v[4], all: v }; };
  report.loadTimes = { note: 'PC CPU + SwiftShader, CDP network 10 Mbps / RTT 100 ms, cache on within a page', coldHub: col(0), coldStage: col(1), warmHub: col(2), warmStage: col(3), shownMsMax: Math.max(...runs.flat().map((x) => x.shownMs)), runs };
  console.log('load times', JSON.stringify(report.loadTimes));
  check('E: the loading screen shows within 100 ms of the tap', report.loadTimes.shownMsMax <= 100, `${report.loadTimes.shownMsMax} ms`);
  // before DES-050 (?hub=0): the same tap -> the first drawn frame of the stage, same network / CPU, for comparison
  const base0 = [];
  for (let i = 0; i < 3; i++) {
    const { ctx, page } = await newPage(LAND, '?offline&q=low&seed=5&hub=0', { net: true });
    await page.waitForFunction(() => { const b = document.getElementById('btn-start'); return b && !b.disabled && b.textContent === 'เริ่มผจญภัย'; }, null, { timeout: 240000 });
    await page.evaluate(() => { window.__tapAt = performance.now(); });
    await page.tap('#btn-start');
    await page.waitForFunction(() => window.__synesPerf?.firstPlayFrameMs > 0, null, { timeout: 240000 });
    base0.push(Math.round(await page.evaluate(() => window.__synesPerf.firstPlayFrameMs - window.__tapAt)));
    await ctx.close();
  }
  base0.sort((a, b) => a - b); report.loadTimes.beforeHubTapToStage = { median: base0[1], all: base0 };
  console.log('before the hub (?hub=0): tap -> stage first frame', base0);
}

// ------------------------------------------------------------------ F. team A review 2026-12-09: tags, ring, edge, defeat card, camera
/** the smallest gap (CSS px) between any warp tag and the HUD corners / the other tags (Infinity = nothing to compare) */
const gapOf = (r) => {
  if (!r) return { min: -1 };
  const gap = (a, b) => Math.max(a.l - b.r, b.l - a.r, a.t - b.b, b.t - a.b);
  let min = Infinity, where = '';
  r.tags.forEach((a, i) => { for (const h of r.hud) { const g = gap(a, h); if (g < min) { min = g; where = `tag ${i} / HUD`; } } r.tags.forEach((b, j) => { if (j > i) { const g = gap(a, b); if (g < min) { min = g; where = `tag ${i} / tag ${j}`; } } }); });
  return { min: Math.round(min * 10) / 10, where, tags: r.tags.length };
};
/** the tags as they stand in the frame that lifts the loading screen (read inside that same animation frame) */
const firstFrameRects = (page) => page.evaluate(() => new Promise((res, rej) => { // (a build without the QA hook, or no first frame in 60 s, fails here: it never waits forever)
  const t0 = performance.now();
  const tick = () => {
    if (performance.now() - t0 > 60000) return rej(new Error('the first frame of the town was not seen in 60 s'));
    if (window.__synes?.state === 'hub' && document.getElementById('loading')?.classList.contains('hidden')) { try { res({ r: window.__synesHub.rects(), cam: window.__synesHub.cam() }); } catch (e) { rej(e); } } else requestAnimationFrame(tick);
  };
  tick();
}));
const camMoved = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
if (only.includes('F')) for (const [tag, vp, other] of [['land', LAND, PORT], ['port', PORT, LAND]]) {
  const { ctx, page } = await newPage(vp, '?offline&q=low&start=boss&seed=5');
  await waitStart(page); await page.tap('#btn-start');
  const f0 = await firstFrameRects(page); const g0 = gapOf(f0.r);
  check(`F ${tag}: first frame in town: every tag >= 8 px from the HUD and the other tags (A4)`, g0.min >= 7.5, JSON.stringify(g0));
  await wait(1500); const c1 = await page.evaluate(() => window.__synesHub.cam());
  check(`F ${tag}: the town camera is settled when the loading screen lifts (moves < 0.1 m in the next 1.5 s)`, camMoved(f0.cam, c1) < 0.1, `${camMoved(f0.cam, c1).toFixed(3)} m`);
  await shot(page, `F-${tag}-01-town.png`, 'arrival in town (Low): tags clear of the HUD, no ground ring by the spawn');
  const rp = await reservedAdded(page, `F-${tag}-02-town-hue.png`); report[`F_reserved_${tag}_spawn`] = rp;
  check(`F ${tag}: the town adds 0 reserved-hue pixels at the spawn (A2)`, rp.added === 0, JSON.stringify(rp));
  report[`F_calls_${tag}_spawn`] = await page.evaluate(() => { const i = window.__synes.view.renderer.info.render; return { calls: i.calls, tris: i.triangles }; });
  for (const s of STAGES) { // standing by each warp: its full tag
    await page.evaluate(([x, z]) => window.__synesHub.place(x, z), [s.gate[0] + s.from[0] * 0.8, s.gate[1] + s.from[1] * 0.8]); await wait(700);
    const g = gapOf(await page.evaluate(() => window.__synesHub.rects()));
    check(`F ${tag}: by the ${s.key} warp, tags >= 8 px apart and from the HUD`, g.min >= 7.5, JSON.stringify(g));
    await shot(page, `F-${tag}-1${STAGES.indexOf(s)}-near-${s.key}.png`, `by the ${s.key} warp: its full tag${s.key === 'windleaf' ? ', the gold frame\'s dark edge' : ''}`);
    if (s.key === 'windleaf') { const rw = await reservedAdded(page, `F-${tag}-13-windleaf-hue.png`); report[`F_reserved_${tag}_windleaf`] = rw; check(`F ${tag}: the gold frame up close adds 0 reserved-hue pixels (A2)`, rw.added === 0, JSON.stringify(rw)); }
  }
  // the phone turned: the first frame after it
  await page.evaluate(() => window.__synesHub.place(0, 1.5)); await wait(500);
  await page.setViewportSize(other);
  const gr = gapOf(await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(window.__synesHub.rects()))))));
  check(`F ${tag}: the first frame after turning the screen: tags >= 8 px from the HUD and each other`, gr.min >= 7.5, JSON.stringify(gr));
  await shot(page, `F-${tag}-20-turned.png`, `turned to ${other.width}x${other.height}: tags at the first frames after it`);
  await page.setViewportSize(vp); await wait(600);
  // a run, then the defeat card's words (A5), then back to town by the pause menu: the camera from the boss road settles at once
  await walkIn(page, STAGES[0]); await page.tap('.hub-go'); await waitRun(page);
  await page.evaluate(() => window.__synesHub.defeatCard()); await wait(500);
  const words = await page.evaluate(() => { const r = document.querySelector('#defeat .replay'); return { a: r?.firstChild?.textContent, sub: r?.querySelector('small')?.textContent, b: document.querySelector('#defeat .camp')?.textContent, bShown: !document.querySelector('#defeat .camp')?.hidden }; });
  check(`F ${tag}: defeat card "ฟื้นที่จุดพัก" + "เล่นต่อจากจุดพักเดิม" / "กลับเมือง" (A5)`, words.a === 'ฟื้นที่จุดพัก' && words.sub === 'เล่นต่อจากจุดพักเดิม' && words.b === 'กลับเมือง' && words.bShown, JSON.stringify(words));
  await shot(page, `F-${tag}-30-defeat.png`, 'the defeat card in the town flow (opened by the QA hook with a sample cause)');
  const cs = await page.evaluate(() => [...document.querySelectorAll('#defeat button')].filter((b) => b.offsetWidth).map((b) => [b.offsetWidth, b.offsetHeight]));
  check(`F ${tag}: defeat card buttons >= 44 px`, cs.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(cs));
  await page.evaluate(() => document.getElementById('defeat').classList.remove('show'));
  await page.tap('#btn-pause'); await wait(400); await page.tap('#btn-tohub');
  const f1 = await firstFrameRects(page); await wait(1500); const c2 = await page.evaluate(() => window.__synesHub.cam());
  check(`F ${tag}: back from the boss road: the town camera is settled at once (moves < 0.1 m after the load)`, camMoved(f1.cam, c2) < 0.1, `${camMoved(f1.cam, c2).toFixed(3)} m`);
  check(`F ${tag}: back in town: tags >= 8 px at the first frame`, gapOf(f1.r).min >= 7.5, JSON.stringify(gapOf(f1.r)));
  await shot(page, `F-${tag}-31-back.png`, 'back in town from the run (pause menu "กลับเมือง")');
  await ctx.close();
}

// ------------------------------------------------------------------ G. the post-boss gate (lane/owner-fixes-1207, merged) joined to the town (team A review A11.4)
/** the hero walks into the post-boss gate: placed 4.2 m in front of it, "forward" held until the route card opens (as owner-fixes-shots.mjs) */
async function gateWalk(page) {
  await page.waitForFunction(() => window.__synes?.state === 'warp', null, { timeout: 30000 });
  await wait(1200); // (the gate rises in 0.8 s)
  await page.evaluate(() => { const w = window.__synes.world, b = w.level.boss; w.player.x = b.x; w.player.z = b.z + 4.2; });
  await page.keyboard.down('KeyW');
  try { await page.waitForFunction(() => document.querySelector('#warpcard')?.classList.contains('show'), null, { timeout: 15000 }); } finally { await page.keyboard.up('KeyW'); }
  await wait(400);
}
if (only.includes('G')) {
  const { ctx, page } = await newPage(LAND, '?offline&q=low&start=boss&seed=5');
  await waitStart(page); await page.tap('#btn-start'); await waitHub(page);
  const trips0 = (await page.evaluate(() => window.__synesHub.trips())).length;
  // meadow: win -> the result card's first button is "ไปที่วาป" -> the gate -> the route card -> "ไปต่อ" = the frost lake (in the same page)
  await walkIn(page, STAGES[0]); await page.tap('.hub-go'); await waitRun(page);
  const r1 = await winRun(page); check('G: meadow won by the test bot', r1.won, `${r1.ticks} ticks`);
  check('G: the result card\'s buttons are "ไปที่วาป" / "กลับเมือง"', (await page.evaluate(() => [...document.querySelectorAll('#victory .vbtns button:not([hidden])')].map((b) => b.textContent.trim()).join('/'))) === 'ไปที่วาป/กลับเมือง');
  await shot(page, 'G-01-meadow-result.png', 'the meadow\'s result card in the town flow');
  await page.tap('#victory .replay'); await gateWalk(page);
  const wc = await page.evaluate(() => ({ title: document.querySelector('#warpcard h2')?.textContent, next: document.querySelector('#warpcard .next')?.textContent, back: document.querySelector('#warpcard .back')?.textContent, nextOff: document.querySelector('#warpcard .next')?.disabled }));
  check('G: the route card at the meadow: "ไปต่อ" (frost lake) / "กลับเมือง"', wc.back === 'กลับเมือง' && /ไปต่อ/.test(wc.next) && /ทะเลสาบ/.test(wc.next) && !wc.nextOff, JSON.stringify(wc));
  await shot(page, 'G-02-meadow-routecard.png', 'the route card after walking into the meadow\'s gate');
  await page.tap('#warpcard .next'); await waitRun(page);
  check('G: "ไปต่อ" opens the frost lake in the same page (no reload)', (await page.evaluate(() => window.__synes.world.ruleset)) === 'ninja-stage2-2' && (await page.evaluate(() => window.__synesHub.trips())).length > trips0);
  // frost: win -> gate -> "กลับเมือง" = the town, both stages marked
  const r2 = await winRun(page); check('G: frost lake won by the test bot', r2.won, `${r2.ticks} ticks`);
  await page.tap('#victory .replay'); await gateWalk(page);
  await shot(page, 'G-03-frost-routecard.png', 'the route card at the frost lake');
  await page.tap('#warpcard .back'); await waitHub(page);
  const h1 = await hubQa(page);
  check('G: the route card\'s "กลับเมือง" -> the town at the spawn', Math.hypot(h1.x, h1.z - 1.5) < 0.05 && (await state(page)) === 'hub');
  check('G: the town marks the meadow and the frost lake "ผ่านแล้ว"', h1.cleared.includes('meadow') && h1.cleared.includes('frost'), h1.cleared.join(','));
  check('G: no gate left standing in the town', !(await page.evaluate(() => !!window.__synes.view.scene.getObjectByName('warp-gate'))));
  // the wind-leaf forest: the end of the demo route: "ไปต่อ" is off, the way back is "กลับเมือง"
  await walkIn(page, STAGES[2]); await page.tap('.hub-go'); await waitRun(page);
  const r3 = await winRun(page); check('G: wind-leaf forest won by the test bot', r3.won, `${r3.ticks} ticks`);
  await page.tap('#victory .replay'); await gateWalk(page);
  const we = await page.evaluate(() => ({ next: document.querySelector('#warpcard .next')?.textContent, off: document.querySelector('#warpcard .next')?.disabled, back: document.querySelector('#warpcard .back')?.textContent }));
  check('G: at the end of the demo route "ไปต่อ" is off ("ครบเส้นทางเดโมแล้ว") and the way back is "กลับเมือง"', we.off === true && /ครบเส้นทางเดโมแล้ว/.test(we.next) && we.back === 'กลับเมือง', JSON.stringify(we));
  await shot(page, 'G-04-windleaf-routecard.png', 'the end of the demo route');
  await page.tap('#warpcard .back'); await waitHub(page);
  const h2 = await hubQa(page); check('G: all three stages marked "ผ่านแล้ว" in the town', ['meadow', 'frost', 'windleaf'].every((k) => h2.cleared.includes(k)), h2.cleared.join(','));
  await shot(page, 'G-05-town-all-cleared.png', 'the town after the whole demo route');
  await ctx.close();
}

report.errors = [...new Set(report.errors)]; report.missingFiles = [...new Set(report.missingFiles)];
if (report.missingFiles.length) console.log('files not found (a build without the sound set?)', report.missingFiles.slice(0, 12).join(' | '));
check('no page errors', !report.errors.length, report.errors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
const md = ['# DES-050 hub flow: ' + report.build, '', report.note, '', '| check | result | detail |', '|---|---|---|', ...report.checks.map((c) => `| ${c.name} | ${c.ok ? 'PASS' : '**FAIL**'} | ${String(c.detail).replace(/\|/g, '/')} |`), '', '## shots', ...report.shots.map((s) => `- ${s.name}: ${s.note}`)];
fs.writeFileSync(path.join(out, 'report.md'), md.join('\n'));
await browser.close(); srv.close();
const failed = report.checks.filter((c) => !c.ok).length;
console.log(`\n${report.checks.length - failed}/${report.checks.length} checks pass`);
process.exit(failed ? 1 : 0);
