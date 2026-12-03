// W2-G round 2 / BP1: does the boss name card (`?bossfx=v2`, left-middle, top 31 %) overlap any HUD element, and is it readable, on small
// screens? For each viewport: step into the boss intro tick by tick; at every step where the card is visible, measure the card's ink
// rectangle (union of its three lines) against the rectangle of every visible HUD element, and against the player's screen box.
// Then force the worst case for the left column (the longest hint, which would show 3 lines) and measure again.
// Usage: node tools/qa/bossfx-layout.mjs <base> <outDir> [gpu=0]    (Playwright from NODE_PATH; Edge)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5305', out = 'tools/qa/out/bossfx-layout', gpuArg = '0'] = process.argv.slice(2);
const GPU = gpuArg === '1';
fs.mkdirSync(out, { recursive: true });
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: GPU ? ['--ignore-gpu-blocklist'] : LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const VIEWS = [
  { name: '844x390', w: 844, h: 390 }, { name: '932x430', w: 932, h: 430 }, { name: '667x375', w: 667, h: 375 }, { name: '390x844-portrait', w: 390, h: 844 },
];
const HUD_IDS = ['top-left', 'boss', 'top-right', 'hint', 'banner', 'btn-attack', 'btn-dodge', 'btn-skill', 'btn-skill2', 'btn-skill3', 'btn-ult', 'btn-potion', 'auto-bar', 'btn-auto', 'btn-pause', 'timer', 'net-chip', 'stick-base', 'potions', 'debug'];
const res = { gpu: GPU, base, views: {} };

for (const v of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${base}/?offline&seed=1&start=boss&q=medium&autostart&qafreeze&bossfx=v2`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.world && window.__synes.state === 'playing', null, { timeout: 90000 });
  await page.addStyleTag({ content: '#victory, #defeat { display: none !important; }' });
  const r = { shots: [], samples: [], worst: null };
  res.views[v.name] = r;
  r.renderer = await page.evaluate(() => { try { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; } catch (e) { return 'err'; } });
  r.rotateVisible = await page.evaluate(() => { const e = document.getElementById('rotate'); if (!e) return false; const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0; });
  // walk onto the boss trigger
  await page.evaluate(() => { const w = window.__synes.world; w.player.hp = w.player.maxHp = 99999; for (let i = 0; i < 600 && !w.bossStarted; i++) { w.player.x = -2; w.player.z = -70; window.__synesQA.stepTicks(1, false); } });
  const measure = () => page.evaluate((ids) => {
    const card = document.getElementById('bfx-card'); if (!card) return null;
    const cs = getComputedStyle(card); const op = +cs.opacity; if (cs.display === 'none' || op < 0.05) return { op, shown: false };
    const rects = [...card.children].map((c) => c.getBoundingClientRect());
    const ink = { l: Math.min(...rects.map((q) => q.left)), t: Math.min(...rects.map((q) => q.top)), r: Math.max(...rects.map((q) => q.right)), b: Math.max(...rects.map((q) => q.bottom)) };
    const fs = [...card.children].map((c) => parseFloat(getComputedStyle(c).fontSize));
    const hits = [];
    for (const id of ids) {
      const e = document.getElementById(id); if (!e) continue;
      const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) continue;
      const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2) continue;
      const ox = Math.min(ink.r, q.right) - Math.max(ink.l, q.left), oy = Math.min(ink.b, q.bottom) - Math.max(ink.t, q.top);
      if (ox > 0 && oy > 0) hits.push({ id, ox: +ox.toFixed(1), oy: +oy.toFixed(1), rect: [q.left, q.top, q.right, q.bottom].map((n) => +n.toFixed(0)) });
    }
    // the player's screen box
    const S = window.__synes, v = S.view, w = S.world; const o = { x: 0, y: 0 };
    let pl = null; try { const n = v.actorNode(w.player.id); if (n) { const b = new (v.camera.position.constructor)(); const m = v.camera; const pts = []; const bb = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      const root = n.parent; const wp = root.position; for (const [dx, dy, dz] of [[-0.6, 0, 0], [0.6, 0, 0], [0, 0, 0], [0, 2.2, 0], [-0.6, 2.2, 0], [0.6, 2.2, 0]]) { const p = wp.clone(); p.x += dx; p.y += dy; p.z += dz; p.project(m); const sx = (p.x * 0.5 + 0.5) * innerWidth, sy = (-p.y * 0.5 + 0.5) * innerHeight; bb.x0 = Math.min(bb.x0, sx); bb.x1 = Math.max(bb.x1, sx); bb.y0 = Math.min(bb.y0, sy); bb.y1 = Math.max(bb.y1, sy); }
      pl = bb; } } catch (e) { pl = null; }
    let playerOverlap = null; if (pl) { const ox = Math.min(ink.r, pl.x1) - Math.max(ink.l, pl.x0), oy = Math.min(ink.b, pl.y1) - Math.max(ink.t, pl.y0); playerOverlap = ox > 0 && oy > 0 ? { ox: +ox.toFixed(0), oy: +oy.toFixed(0) } : null; }
    const hintEl = document.getElementById('hint'); const hint = hintEl && hintEl.classList.contains('show') ? hintEl.textContent : null;
    return { op, shown: true, ink: [ink.l, ink.t, ink.r, ink.b].map((n) => +n.toFixed(0)), topPct: +((ink.t / innerHeight) * 100).toFixed(1), fontPx: fs, hits, hint, playerBox: pl && [pl.x0, pl.y0, pl.x1, pl.y1].map((n) => +n.toFixed(0)), playerOverlap, vw: innerWidth, vh: innerHeight };
  }, HUD_IDS);
  let shotAt = new Set([20, 33, 45]);
  for (let tk = 1; tk <= 70; tk++) {
    await page.evaluate(() => window.__synesQA.stepTicks(1));
    if (tk < 6) continue;
    const m = await measure(); if (!m || !m.shown) continue;
    r.samples.push({ tick: tk, ...m });
    if (tk === 36) { // worst case for the left column: a 3-line hint (longer than any real one) on screen while the card is up (DOM only; the hint queue is not touched)
      const saved = await page.evaluate(() => { const h = document.getElementById('hint'); const o = [h.innerHTML, h.className]; h.innerHTML = '<b>⚠</b><span>บอสโกรธแล้ว! เสางอกใหม่ ท่าเร็วขึ้น และมีฝนผลึก ให้เดินตลอด หลังฝนผลึก บอสจะพุ่งชนทุกครั้ง รีบไปยืนหน้าเสา</span>'; h.className = 'show'; h.style.transition = 'none'; const S = window.__synes; S.view.render(S.world, 1, 0); return o; });
      r.worst = await measure();
      const wf = path.join(out, `layout-${v.name}-worst-hint${GPU ? '-gpu' : ''}.png`); await page.screenshot({ path: wf }); r.shots.push(path.basename(wf));
      await page.evaluate((o) => { const h = document.getElementById('hint'); h.innerHTML = o[0]; h.className = o[1]; h.style.transition = ''; }, saved);
    }
    if (shotAt.has(tk)) { const f = path.join(out, `layout-${v.name}-t${tk}${GPU ? '-gpu' : ''}.png`); await page.screenshot({ path: f }); r.shots.push(path.basename(f)); }
  }
  const hits = new Set(); for (const s of r.samples) for (const h of s.hits) hits.add(h.id);
  r.summary = {
    visibleSamples: r.samples.length, topPctMin: Math.min(...r.samples.map((s) => s.topPct)), fontPx: r.samples[0]?.fontPx ?? null,
    hudHitsIntro: [...hits], playerOverlapSamples: r.samples.filter((s) => s.playerOverlap).length, hintShownDuringCard: r.samples.filter((s) => s.hint).length,
    worstHits: (r.worst?.hits ?? []).map((h) => h.id), worstPlayerOverlap: r.worst?.playerOverlap ?? null, worstCardTop: r.worst?.ink?.[1] ?? null, worstHintBottom: r.worst?.hits?.[0]?.rect?.[3] ?? null,
  };
  console.log(v.name, JSON.stringify(r.summary));
  await ctx.close();
}
fs.writeFileSync(path.join(out, `layout${GPU ? '-gpu' : ''}.json`), JSON.stringify(res, null, 1));
await browser.close();
