// DES-046 / team A review 2026-12-09 B2: the boss warning drawn over the hero's ult, before (no flag) vs `?evening=1`, as a frame sequence
// plus masks, on the three stages (meadow 1, frost 2, windleaf), Low, landscape 844x390 + portrait 390x844, same seed / ticks / camera.
// Per page: the boss trigger, the first warning 2.5 s into the fight (as evening-shots.mjs), then the ult (key 4, ?ult=1 = a full meter)
// and frames at AT ticks after the press while the warning lasts. Each frame is shot 3D only (HUD hidden), rings shown and hidden, at the
// same effects time (frozen sim, the hidden frame drawn by the game's loop with dt 0). A control page does the same without the ult.
// Per frame, before and evening: warning pixels with the ult (near #FF7A1A / #FF3355 within 70 and changed >= 40 by hiding the rings,
// = evening-shots' rule), the same with no ult (control), the share of the control's warning pixels still warning pixels under the ult
// ("area seen"), p05 contrast and dRGB p05 of the warning pixels; plus draw calls / triangles of the frame (Low must not change).
// Sheets: ult-<stage>-<orient>.png: before | evening | mask (evening: white = warning pixel seen under the ult, red = a control warning
// pixel the ult covers or washes out, cyan = a warning pixel only the ult frame has).
//   node tools/qa/evening-ult-rings.mjs <build dir> <out dir> [stages=1,2,windleaf] [orients=land,port] [tier=low]
// Screen shake is off (localStorage synes.shake = off) so the picture is the same camera in every run. Edge + SwiftShader: sizes and
// layout match a phone, colours roughly, fps not. Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const [build, out, stagesArg = '1,2,windleaf', orientArg = 'land,port', tier = 'low'] = process.argv.slice(2);
if (!build || !out || !fs.existsSync(build)) { console.error('usage: evening-ult-rings.mjs <build dir> <out dir> [stages] [orients] [tier]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const ORIENT = { land: [844, 390], port: [390, 844] };
/** ticks after the ult press (30 Hz). The long rain (DES-041 §8, the default now; main 097be8a): ten fireballs, one every 11 ticks from tick 6 to 105, so
 *  frames just before / after the first three landings (6, 17, 28) and in between; the loop stops when the boss warning ends */
const AT = [1, 4, 7, 12, 17, 18, 23, 28, 29, 34, 39, 45];
const t0 = Date.now(), runs = [];
const hud = (page, show) => page.evaluate((on) => { let s = document.getElementById('qa-nohud'); if (on) { s?.remove(); return; } if (!s) { s = document.createElement('style'); s.id = 'qa-nohud'; s.textContent = 'body > :not(#game) { visibility: hidden !important; }'; document.head.append(s); } }, show);
const teles = (page, show) => page.evaluate((on) => { for (const t of window.__synes.view.teles.values()) t.m.visible = on; }, show);
const snap = async (page, file) => { await page.waitForTimeout(150); await page.screenshot({ path: path.join(out, file) }); };

for (const stage of stagesArg.split(',')) for (const o of orientArg.split(',')) for (const ev of [0, 1]) for (const mode of ['ult', 'ctl']) {
  const [w, h] = ORIENT[o], tag = `ult-s${stage}-${tier}-${o}-${ev ? 'evening' : 'before'}-${mode}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); localStorage.setItem('synes.shake', 'off'); } catch {} });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const run = { stage, orient: o, tier, evening: !!ev, mode, errors, frames: [] };
  try {
    await page.goto(`${base}?offline&q=${tier}&autostart&qafreeze&seed=3&fps=60&party=0&ult=1${stage === '1' ? '' : `&stage=${stage}`}${ev ? '&evening=1' : ''}`);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
    run.ruleset = await page.evaluate(() => window.__synes.world.ruleset);
    await page.evaluate(() => {
      window.__synesQA.stepTicks(20); const W = window.__synes.world, bt = W.level.boss?.trigger; if (bt) { W.player.x = bt.x; W.player.z = bt.z; }
      let s = -1; for (let i = 0; i < 200; i++) { window.__synesQA.stepTicks(3, false); if (W.bossStarted && s < 0) s = W.tick; if (s >= 0 && W.tick - s >= 75 && W.tele.length) break; } window.__synesQA.stepTicks(1); });
    run.pressTick = await page.evaluate(() => window.__synes.world.tick);
    if (mode === 'ult') await page.keyboard.press('Digit4');
    let at = 0;
    for (const k of AT) {
      const st = await page.evaluate((n) => { window.__synesQA.stepTicks(n); const v = window.__synes.view, W = window.__synes.world, i = v.renderer.info.render; let lights = 0; v.scene.traverse((x) => { if (x.isLight && x.visible) lights++; });
        return { tick: W.tick, tele: W.tele.length, calls: i.calls, tris: i.triangles, lights, post: !!v.post, ults: W.run?.ults ?? null, time: +v.time.toFixed(4), rings: [...v.teles.values()].map((t) => [t.t.atk.id, +t.mat.uniforms.uProg.value.toFixed(3), t.mat.uniforms.uColor.value.getHexString()]) }; }, k - at);
      at = k; const f = { at: k, ...st };
      if (st.tele) { await hud(page, false); await snap(page, `${tag}-t${k}-3d.png`); await teles(page, false); await snap(page, `${tag}-t${k}-3d-norings.png`); await teles(page, true); await hud(page, true); f.shot = true; }
      run.frames.push(f); if (!st.tele) break;
    }
  } catch (e) { errors.push(String(e.message ?? e)); }
  await ctx.close(); runs.push(run);
  console.log(`${tag}: ${run.ruleset ?? '?'} press ${run.pressTick} frames ${run.frames.filter((f) => f.shot).length} ults ${run.frames.at(-1)?.ults} calls ${run.frames.map((f) => f.calls).join('/')} errors ${errors.length} (${((Date.now() - t0) / 1000) | 0}s)`);
  fs.writeFileSync(path.join(out, 'ult-summary.json'), JSON.stringify({ tool: 'tools/qa/evening-ult-rings.mjs', note: 'Edge + SwiftShader, not a phone; colours approximate; shake off', AT, runs }, null, 1));
}

// ------------------------------------------------------------------ numbers + sheets
const pg = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const table = [];
for (const stage of stagesArg.split(',')) for (const o of orientArg.split(',')) {
  const rows = [];
  for (const k of AT) {
    const f = (ev, mode, nr) => path.join(out, `ult-s${stage}-${tier}-${o}-${ev}-${mode}-t${k}-3d${nr ? '-norings' : ''}.png`);
    const need = ['before', 'evening'].flatMap((ev) => ['ult', 'ctl'].flatMap((m) => [f(ev, m, 0), f(ev, m, 1)]));
    if (!need.every((p) => fs.existsSync(p))) continue;
    const r = await pg.evaluate(async (imgs) => {
      const load = async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return { d: g.getImageData(0, 0, c.width, c.height).data, w: im.width, h: im.height, im }; };
      const P = await Promise.all(imgs.map(load)); // before: ult, ult-nr, ctl, ctl-nr; evening: the same
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const L = (A, i) => 0.2126 * lin(A[i]) + 0.7152 * lin(A[i + 1]) + 0.0722 * lin(A[i + 2]);
      const dR = (A, B, i) => Math.hypot(A[i] - B[i], A[i + 1] - B[i + 1], A[i + 2] - B[i + 2]);
      const isRing = (A, B, i) => dR(A, B, i) >= 40 && Math.min(Math.hypot(A[i] - 255, A[i + 1] - 122, A[i + 2] - 26), Math.hypot(A[i] - 255, A[i + 1] - 51, A[i + 2] - 85)) <= 70;
      const q = (xs, p) => { const s = [...xs].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3) : null; };
      const one = (u, un, c, cn) => { let ult = 0, ctl = 0, seen = 0; const con = [], dr = []; for (let i = 0; i < u.d.length; i += 4) { const a = isRing(u.d, un.d, i), b = isRing(c.d, cn.d, i); if (a) { ult++; con.push((Math.max(L(u.d, i), L(un.d, i)) + 0.05) / (Math.min(L(u.d, i), L(un.d, i)) + 0.05)); dr.push(dR(u.d, un.d, i)); } if (b) ctl++; if (a && b) seen++; } return { ringPx: ult, ctlPx: ctl, seen: ctl ? +(seen / ctl).toFixed(3) : null, p05: q(con, 0.05), dRGBp05: q(dr, 0.05) }; };
      const B = one(P[0], P[1], P[2], P[3]), E = one(P[4], P[5], P[6], P[7]);
      // sheet row: before ult | evening ult | evening mask
      const W = P[0].w, H = P[0].h, c = document.createElement('canvas'); c.width = W * 3 + 12; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#18212b'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(P[0].im, 0, 0); g.drawImage(P[4].im, W + 6, 0); const m = g.createImageData(W, H), u = P[4].d, un = P[5].d, cc = P[6].d, cn = P[7].d;
      for (let i = 0; i < u.length; i += 4) { const a = isRing(u, un, i), b = isRing(cc, cn, i), y = L(u, i) ** (1 / 2.2) * 255 * 0.3; const col = a && b ? [255, 255, 255] : b ? [255, 40, 40] : a ? [0, 230, 255] : [y, y, y]; m.data.set([...col, 255], i); }
      g.putImageData(m, 2 * (W + 6), 0); return { B, E, row: c.toDataURL('image/png'), W, H };
    }, need.map((p) => fs.readFileSync(p).toString('base64')));
    rows.push({ k, ...r }); table.push({ stage, orient: o, at: k, before: r.B, evening: r.E });
  }
  if (!rows.length) continue;
  await pg.setContent('<html><body style="margin:0;background:#18212b;color:#eee;font:13px sans-serif"><main></main></body></html>');
  await pg.evaluate(([rs, title]) => { const m = document.querySelector('main'); const h = document.createElement('h3'); h.style.margin = '6px'; h.textContent = title; m.append(h);
    for (const r of rs) { const d = document.createElement('div'); d.style.margin = '4px 6px'; const s = (x) => `ring px ${x.ringPx} (no ult ${x.ctlPx}, seen ${x.seen}) · contrast p05 ${x.p05} · dRGB p05 ${x.dRGBp05}`;
      d.innerHTML = `<div>+${r.k} ticks after the ult · before: ${s(r.B)} · evening: ${s(r.E)}</div><img src="${r.row}" style="max-width:1780px">`; m.append(d); } }, [rows.map(({ k, B, E, row }) => ({ k, B, E, row })), `B2 warning over the ult · s${stage} ${tier} ${o} · before | ?evening=1 | mask (evening: white = seen under the ult, red = covered / washed out, cyan = only with the ult) · seed 3, same ticks, shake off`]);
  await pg.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await pg.screenshot({ path: path.join(out, `ult-s${stage}-${tier}-${o}.png`), fullPage: true });
}
fs.writeFileSync(path.join(out, 'ult-rings.json'), JSON.stringify({ tool: 'tools/qa/evening-ult-rings.mjs', note: 'per frame: ringPx with the ult, ctlPx = the same frame without the ult, seen = share of ctlPx still a warning pixel under the ult; 3D only, HUD hidden', table }, null, 1));
for (const t of table) console.log(`s${t.stage} ${t.orient} +${t.at}: seen ${t.before.seen}->${t.evening.seen} px ${t.before.ringPx}->${t.evening.ringPx} p05 ${t.before.p05}->${t.evening.p05} dRGBp05 ${t.before.dRGBp05}->${t.evening.dRGBp05}`);
await browser.close(); srv.close();
