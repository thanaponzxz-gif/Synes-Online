// REQ-020 round 2, work package A (VFX v2): pictures. Companion of fx-v2-r2.mjs (numbers).
//   shots : real boss telegraphs over the effects (boss arena `start=boss`): frames + per-pixel telegraph visibility with / without the fx batch
//   sheet : the CX-V kit contact sheet (each piece alone, where it is used, an in-game crop) + the hard / soft ring and star
//   video : real-time Playwright recordVideo, 844 x 390, HUD visible: `<wp>_<what>_<tier>_<renderer>.webm`
//   frames: full-size evidence frames of the effects on grass / sand / boss arena (for the README), + the storm's reference comparison frames
// Usage: node tools/qa/fx-v2-r2b.mjs <base url> <out dir> <mode> <gpu|sw> [tiers] [filter]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5301', out = 'tools/qa/out/fx-v2-r2b', mode = 'shots', gpuArg = 'sw', tiersArg = 'medium', filter = ''] = process.argv.slice(2);
const TIERS = tiersArg.split(',');
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const VIEW = { width: 844, height: 390 };
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const saveData = (file, d) => fs.writeFileSync(path.join(out, file), Buffer.from(d.split(',')[1], 'base64'));
const saveJson = (file, o) => fs.writeFileSync(path.join(out, file), JSON.stringify(o, null, 1));
const browser = await chromium.launch({ args: gpuArg === 'gpu' ? ['--ignore-gpu-blocklist', '--enable-precise-memory-info'] : LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const errors = [];
let RENDERER = '?';
async function open(query, tier, opts = {}) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, ...(opts.video ? { recordVideo: { dir: opts.video, size: VIEW } } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(([t, seeded]) => {
    try { localStorage.setItem('synes.quality', t); } catch { /* */ }
    if (seeded) { let s = 0x9e3779b9; Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  }, [tier, opts.seeded !== false]);
  await page.goto(`${base}/?${query}`, { waitUntil: 'load' });
  return { ctx, page };
}
const rendererOf = (page) => page.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
const GAME = (tier, extra = '') => `ruleset=ninja-roam-1&offline&autostart&seed=7&placeholder&q=${tier}${extra}`;
const HELPERS = () => {
  const S = window.__synes, QA = window.__synesQA;
  const press = (code) => { if (code === 'ult') document.querySelector('#btn-ult').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); else { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); } };
  const place = (near, boss) => {
    const w = S.world, p = w.player;
    const e = w.actors.filter((a) => a.kind !== 'player' && a.alive && (boss ? a.kind === 'prismback' : a.kind !== 'prismback')).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (e) { e.hp = e.maxHp = 99999; p.x = e.x; p.z = e.z + near; } p.fx = 0; p.fz = -1; p.hp = p.maxHp; if (QA) QA.stepTicks(2);
    return !!e;
  };
  window.__r2 = { press, place };
};
const EFFECTS = {
  combo: { start: 'KeyJ', kind: 'attack', n: 40, near: 1.6, presses: [6, 17] }, dodge: { start: 'KeyK', kind: 'dodge', n: 20, near: 3.5 },
  skill1: { start: 'Digit1', kind: 'echo_needle', n: 30, near: 3.0 }, skill2A: { start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'A' },
  skill2B: { start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'B' }, skill2C: { start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'C' },
  skill3: { start: 'Digit3', kind: 'resonant_knot', n: 40, near: 1.8 }, ult: { start: 'ult', kind: 'lumen_loom', n: 50, near: 2.0 },
};

// ---------------------------------------------------------------- shots: real boss telegraphs
if (mode === 'shots') {
  const names = (filter || 'combo,skill3,skill2A,skill2B,skill2C,ult').split(',');
  const res = {};
  for (const tier of TIERS) for (const name of names) {
    const E = EFFECTS[name];
    const { ctx, page } = await open(GAME(tier, `&qafreeze&fx=v2&start=boss${E.storm ? '&storm=' + E.storm : ''}`), tier);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA && window.__fxV2, null, { timeout: 120000 });
    await page.evaluate(HELPERS);
    if (RENDERER === '?') RENDERER = await rendererOf(page);
    const r = await page.evaluate(async (E) => {
      const S = window.__synes, w = S.world, v = S.view, QA = window.__synesQA, H = window.__r2, cv = v.renderer.domElement, W = cv.width, Hh = cv.height, N = W * Hh;
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = Hh; const g = c2.getContext('2d', { willReadFrequently: true });
      const grab = () => { g.drawImage(cv, 0, 0); return g.getImageData(0, 0, W, Hh).data.slice(); };
      QA.stepTicks(30); H.place(E.near, true);
      // let the boss start a real attack: wait (at most 600 ticks) until a telegraph with time left exists, then start the effect
      let waited = 0; while (waited < 1800 && !w.tele.some((t) => t.t >= 3)) { w.player.hp = w.player.maxHp; QA.stepTicks(1); waited++; }
      const had = w.tele.length;
      H.press(E.start); QA.stepTicks(1);
      if (!w.ns.action || w.ns.action.kind !== E.kind) return { err: `did not start (${w.ns.action?.kind}) tele ${had} waited ${waited}` };
      const fxm = v.scene.getObjectByName('fx-v2'), rows = [], shots = [];
      for (let k = 0; k < E.n; k++) {
        if (E.presses && E.presses.includes(k)) H.press('KeyJ');
        w.player.hp = w.player.maxHp;
        if (w.tele.length) {
          fxm.visible = true; v.render(w, 1, 0); const a = grab(), png = cv.toDataURL('image/jpeg', 0.9);
          const obr = v.scene.onBeforeRender; v.scene.onBeforeRender = () => {}; fxm.visible = false; v.render(w, 1, 0); const b = grab(); fxm.visible = true;
          const saved = w.tele.splice(0, w.tele.length); fxm.visible = false; v.render(w, 1, 0); const c = grab(); fxm.visible = true; w.tele.push(...saved); v.scene.onBeforeRender = obr; v.render(w, 1, 0);
          const band = (d, i) => { const r = d[i] / 255, gg = d[i + 1] / 255, bb = d[i + 2] / 255, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), dl = mx - mn; if (mx < 0.5 || dl / mx < 0.6) return 0; let h; if (mx === r) h = 60 * (((gg - bb) / dl + 6) % 6); else if (mx === gg) h = 60 * ((bb - r) / dl + 2); else h = 60 * ((r - gg) / dl + 4); return (Math.abs(h - 24) <= 15 || Math.min(Math.abs(h - 348), 360 - Math.abs(h - 348)) <= 15) ? 1 : 0; };
          let mask = 0, diff = 0, big = 0, fxPx = 0, tb = 0, ta = 0;
          for (let i = 0; i < N; i++) {
            const dm = Math.abs(b[i * 4] - c[i * 4]) + Math.abs(b[i * 4 + 1] - c[i * 4 + 1]) + Math.abs(b[i * 4 + 2] - c[i * 4 + 2]);
            const da = Math.abs(a[i * 4] - b[i * 4]) + Math.abs(a[i * 4 + 1] - b[i * 4 + 1]) + Math.abs(a[i * 4 + 2] - b[i * 4 + 2]);
            if (da > 24) fxPx++;
            if (dm > 30) { mask++; diff += da; if (da > 60) big++; if (band(b, i * 4)) { tb++; if (band(a, i * 4)) ta++; } }
          }
          rows.push({ k, tele: w.tele.length, maskPx: mask, teleBandKept: tb ? +(ta / tb).toFixed(4) : null, teleBandPx: tb, fxPx, meanChangeInMask: mask ? +(diff / mask / 3).toFixed(2) : 0, fracChangedOver60: mask ? +(big / mask).toFixed(4) : 0 });
          if (mask > 200 && fxPx > 300 && shots.length < 4 && k % 4 === 0) shots.push({ k, png });
        }
        QA.stepTicks(1);
      }
      return { rows, shots, waited, had };
    }, E);
    if (r.err) { check(`shots ${tier} ${name}: started`, false, r.err); await ctx.close(); continue; }
    r.shots.forEach((s) => saveData(`boss-tele-${gpuArg}-${tier}-${name}-k${s.k}.jpg`, s.png));
    const withMask = r.rows.filter((x) => x.maskPx > 200 && x.fxPx > 0);
    const worst = withMask.reduce((m, x) => (x.fracChangedOver60 > m.fracChangedOver60 ? x : m), { fracChangedOver60: 0, meanChangeInMask: 0 });
    res[`${tier}/${name}`] = { waited: r.waited, frames: r.rows.length, framesWithTeleAndFx: withMask.length, worstFracChangedOver60: worst.fracChangedOver60, worstMeanChange: worst.meanChangeInMask, worstK: worst.k, teleBandKeptMin: Math.min(...withMask.filter((x) => x.teleBandKept !== null).map((x) => x.teleBandKept), 1), shots: r.shots.length };
    console.log(tier.padEnd(6), name.padEnd(8), JSON.stringify(res[`${tier}/${name}`]));
    saveJson(`boss-tele-${gpuArg}-${tier}-${name}-rows.json`, r.rows);
    check(`shots ${tier} ${name}: a real boss telegraph was on screen with the effect`, withMask.length > 0, `${withMask.length} frames`);
    await ctx.close();
  }
  saveJson(`boss-tele-${gpuArg}-summary.json`, { renderer: RENDERER, profile: gpuArg, note: 'fracChangedOver60 = share of the telegraph mask pixels (frame with telegraph minus frame without, fx off) that the fx batch changes by more than 60 (sum of RGB); meanChange = mean per-channel change inside the mask', res });
}

// ---------------------------------------------------------------- sheet: the kit's contact sheet
if (mode === 'sheet') {
  const tier = TIERS[0];
  const { ctx, page } = await open(`vfxlab=1&qafreeze&q=${tier}`, tier, { seeded: false });
  await page.waitForFunction(() => window.__vfxLab, null, { timeout: 90000 });
  RENDERER = await rendererOf(page);
  const sheet = await page.evaluate(async () => { const m = await import('/src/exp/fxV2Concepts.ts'); return m.KIT_SHEET; });
  await page.evaluate(() => { window.__vfxLab.ui(false); window.__vfxLab.stage(false); });
  const names = Object.keys(sheet), tiles = {}, offs = {};
  for (const n of names) {
    // the fx batch alone over black (vfxLab.shot hides every other scene object for one direct render); the "off" frame is the same with no piece = black
    const shot = () => page.evaluate(() => window.__vfxLab.shot());
    await page.evaluate((n) => { window.__vfxLab.kitPiece(n, true); window.__vfxLab.seek(8); }, n); const on = await shot();
    await page.evaluate(() => { window.__vfxLab.kitPiece('__none__', true); window.__vfxLab.seek(8); }); const off = await shot();
    tiles[n] = on; offs[n] = off;
  }
  await page.evaluate(() => { window.__vfxLab.kitPiece(null, true); window.__vfxLab.stage(true); });
  await ctx.close();
  // in-game crops: where each piece is used (the placeholder hero, medium, the seeded game)
  const USE = { slash_a: ['combo', 6], slash_b: ['combo', 12], slash_c: ['combo', 28], meteor: ['skill2A', 52], ring_wall: ['skill2A', 40], rune_ring: ['skill2B', 40], pillar: ['ult', 24], vortex: ['skill3', 10], shard_a: ['combo', 29], shard_b: ['combo', 29], ring_soft: ['skill2A', 12], star_soft: ['skill2A', 46] };
  const crops = {};
  const byEffect = {};
  for (const [piece, [eff, k]] of Object.entries(USE)) (byEffect[eff] ||= []).push([piece, k]);
  for (const [eff, list] of Object.entries(byEffect)) {
    const E = EFFECTS[eff];
    const g = await open(GAME(tier, `&qafreeze&fx=v2${E.storm ? '&storm=' + E.storm : ''}`), tier);
    await g.page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA && window.__fxV2, null, { timeout: 120000 });
    await g.page.evaluate(HELPERS);
    const got = await g.page.evaluate(async ([E, list]) => {
      const S = window.__synes, w = S.world, v = S.view, QA = window.__synesQA, H = window.__r2, cv = v.renderer.domElement, o = {};
      QA.stepTicks(30); H.place(E.near, false); H.press(E.start); QA.stepTicks(1);
      const want = new Map(list.map(([p, k]) => [k, p]));
      for (let k = 0; k < E.n; k++) {
        if (E.presses && E.presses.includes(k)) H.press('KeyJ');
        if (want.has(k)) {
          const at = { x: 0, y: 0, vis: false }; v.project(w.player.x, 1.0, w.player.z, at);
          const cw = 300, ch = 210, pr = cv.width / cv.clientWidth, x0 = Math.max(0, Math.min(cv.clientWidth - cw, at.x - cw / 2)), y0 = Math.max(0, Math.min(cv.clientHeight - ch, at.y - ch / 2 - 20));
          const c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d').drawImage(cv, x0 * pr, y0 * pr, cw * pr, ch * pr, 0, 0, cw, ch);
          for (const [p, kk] of list) if (kk === k) o[p] = c.toDataURL('image/png');
        }
        QA.stepTicks(1);
      }
      return o;
    }, [E, list]);
    Object.assign(crops, got); await g.ctx.close();
  }
  // compose the annotated sheet in a blank page
  const { ctx: c3, page: p3 } = await open('placeholder&qafreeze', tier, { seeded: false });
  const sheetPng = await p3.evaluate(async ([sheet, tiles, offs, crops, USE]) => {
    const load = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    const names = Object.keys(sheet), TW = 230, TH = 150, CW = 260, CH = 150, ROW = TH + 44, COLS = 2, GAPX = 16;
    const cv = document.createElement('canvas'), rows = Math.ceil(names.length / COLS); cv.width = COLS * (TW + CW + GAPX) + 20; cv.height = rows * ROW + 64;
    const g = cv.getContext('2d'); g.fillStyle = '#10142e'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#fff'; g.font = 'bold 15px system-ui,sans-serif'; g.fillText('CX-V VFX mesh kit v01: each piece alone (left), where it is used, an in-game crop (right) · Seyrin look, fx=v2, Medium', 10, 22);
    g.font = '12px system-ui,sans-serif'; g.fillStyle = '#9fb0ff'; g.fillText('hard = the kit piece as delivered · soft = the vertex-alpha version the game draws · not loaded: fx_afterimage_plane (disabled), fx_trail_ribbon, fx_ground_rune_disc, fx_crystal_shard_c (no use yet)', 10, 42);
    for (let i = 0; i < names.length; i++) {
      const n = names[i], col = i % COLS, row = (i / COLS) | 0, x = 10 + col * (TW + CW + GAPX), y = 56 + row * ROW;
      const im0 = await load(tiles[n]), imOff = await load(offs[n]), cr = await load(crops[n]);
      // the piece alone: the frame with it minus the frame without it (the lab's hero and path stay out), cropped to what changed
      let im = null;
      if (im0 && imOff) {
        const w0 = im0.width, h0 = im0.height, a = document.createElement('canvas'); a.width = w0; a.height = h0; const ga = a.getContext('2d', { willReadFrequently: true }); ga.drawImage(im0, 0, 0); const da = ga.getImageData(0, 0, w0, h0);
        const b = document.createElement('canvas'); b.width = w0; b.height = h0; const gb = b.getContext('2d', { willReadFrequently: true }); gb.drawImage(imOff, 0, 0); const db = gb.getImageData(0, 0, w0, h0);
        let x0 = w0, x1 = 0, y0 = h0, y1 = 0; const out = ga.createImageData(w0, h0);
        const dif = (j) => Math.abs(da.data[j] - db.data[j]) + Math.abs(da.data[j + 1] - db.data[j + 1]) + Math.abs(da.data[j + 2] - db.data[j + 2]);
        let cnt = 0; for (let i = 0; i < w0 * h0; i++) if (dif(i * 4) > 24) cnt++;
        const TH = cnt > 0.3 * w0 * h0 ? 120 : 24; // a frame that changed everywhere (the lab's own animation): keep only the strong differences
        for (let i = 0; i < w0 * h0; i++) { const j = i * 4, d = dif(j); const on = d > TH; out.data[j] = on ? da.data[j] : 27; out.data[j + 1] = on ? da.data[j + 1] : 33; out.data[j + 2] = on ? da.data[j + 2] : 80; out.data[j + 3] = 255; if (on) { const x = i % w0, y = (i / w0) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        const o2 = document.createElement('canvas'); o2.width = w0; o2.height = h0; o2.getContext('2d').putImageData(out, 0, 0);
        if (x1 > x0) { const pad = 14; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w0, x1 + pad); y1 = Math.min(h0, y1 + pad); const c4 = document.createElement('canvas'); c4.width = x1 - x0; c4.height = y1 - y0; c4.getContext('2d').drawImage(o2, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0); im = c4; }
      }
      g.fillStyle = '#1b2150'; g.fillRect(x, y, TW, TH); g.fillRect(x + TW, y, CW, TH);
      if (im) { const sc = Math.min(TW / im.width, TH / im.height), w = im.width * sc, h = im.height * sc; g.drawImage(im, x + (TW - w) / 2, y + (TH - h) / 2, w, h); } else { g.fillStyle = '#9fb0ff'; g.font = '12px system-ui,sans-serif'; g.fillText('(not visible in the lab frame)', x + 12, y + TH / 2); }
      if (cr) { const s = Math.min(CW / cr.width, TH / cr.height); g.drawImage(cr, x + TW, y, cr.width * s, cr.height * s); } else { g.fillStyle = '#9fb0ff'; g.font = '12px system-ui,sans-serif'; g.fillText('no in-game crop: not drawn in the game', x + TW + 14, y + TH / 2); }
      g.fillStyle = '#fff'; g.font = 'bold 12px system-ui,sans-serif'; g.fillText(n, x, y + TH + 14);
      g.fillStyle = '#c9b8ff'; g.font = '11px system-ui,sans-serif'; g.fillText(sheet[n].use + (USE[n] ? `  [${USE[n][0]} tick ${USE[n][1]}]` : ''), x, y + TH + 28);
    }
    return cv.toDataURL('image/png');
  }, [sheet, tiles, offs, crops, USE]);
  saveData(`kit-contact-sheet-${gpuArg}-full.png`, sheetPng);
  // the repo copy: a smaller JPG
  const small = await p3.evaluate(async (png) => { const i = await new Promise((ok) => { const m = new Image(); m.onload = () => ok(m); m.src = png; }); const c = document.createElement('canvas'); c.width = Math.round(i.width * 0.62); c.height = Math.round(i.height * 0.62); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); }, sheetPng);
  saveData(`kit-contact-sheet-${gpuArg}.jpg`, small);
  for (const [n, d] of Object.entries(tiles)) saveData(`kit-piece-${n}.png`, d);
  for (const [n, d] of Object.entries(crops)) saveData(`kit-use-${n}.png`, d);
  await c3.close();
  check('contact sheet: every piece rendered', Object.keys(tiles).length === Object.keys(sheet).length, `${Object.keys(tiles).length} pieces, ${Object.keys(crops).length} in-game crops`);
}

// ---------------------------------------------------------------- frames: full-size evidence on grass / sand / boss arena
if (mode === 'frames') {
  const names = (filter || 'combo,skill1,skill2A,skill2B,skill2C,skill3,ult').split(','), WHEN = { combo: [5, 11, 27], skill1: [8, 11, 12, 13, 14], skill2A: [12, 28, 46, 70], skill2B: [28, 46, 70], skill2C: [28, 46, 70], skill3: [10, 18, 24], ult: [12, 20, 25] };
  for (const tier of TIERS) for (const scene of ['field', 'sand', 'boss']) for (const name of names) {
    const E = EFFECTS[name];
    const extra = `&qafreeze&fx=v2${E.storm ? '&storm=' + E.storm : ''}${scene === 'sand' ? '&stage=3' : scene === 'boss' ? '&start=boss' : ''}`;
    const { ctx, page } = await open(GAME(tier, extra), tier);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA && window.__fxV2, null, { timeout: 120000 });
    await page.evaluate(HELPERS);
    if (RENDERER === '?') RENDERER = await rendererOf(page);
    const shots = await page.evaluate(async ([E, ks, boss]) => {
      const S = window.__synes, w = S.world, v = S.view, QA = window.__synesQA, H = window.__r2, cv = v.renderer.domElement, o = [];
      QA.stepTicks(30); H.place(E.near, boss); H.press(E.start); QA.stepTicks(1);
      for (let k = 0; k <= Math.max(...ks); k++) { if (E.presses && E.presses.includes(k)) H.press('KeyJ'); w.player.hp = w.player.maxHp; if (ks.includes(k)) { v.renderer.render(v.scene, v.camera); o.push([k, cv.toDataURL('image/png')]); } QA.stepTicks(1); }
      return o;
    }, [E, WHEN[name], scene === 'boss']);
    for (const [k, png] of shots) saveData(`frame-${gpuArg}-${tier}-${scene}-${name}-k${k}.png`, png);
    await ctx.close();
  }
  check('frames written', true);
}

// ---------------------------------------------------------------- video: real time, the HUD visible
if (mode === 'video') {
  const dir = path.join(out, '_rec'); fs.mkdirSync(dir, { recursive: true });
  const WHAT = {
    attack1: { keys: [[0, 'KeyJ']], tail: 1800, near: 1.6 }, attack2: { keys: [[0, 'KeyJ'], [230, 'KeyJ']], tail: 1800, near: 1.6 }, attack3: { keys: [[0, 'KeyJ'], [230, 'KeyJ'], [520, 'KeyJ']], tail: 2200, near: 1.6 },
    dodge: { keys: [[0, 'KeyK']], tail: 1500, near: 3.0 }, perfectdodge: { perfect: true, tail: 1500, near: 1.8 }, skill1: { keys: [[0, 'Digit1']], tail: 1600, near: 3.0 },
    skill2A: { keys: [[0, 'Digit2']], tail: 4600, near: 1.6, storm: 'A' }, skill2B: { keys: [[0, 'Digit2']], tail: 4600, near: 1.6, storm: 'B' }, skill2C: { keys: [[0, 'Digit2']], tail: 4600, near: 1.6, storm: 'C' },
    skill3: { keys: [[0, 'Digit3']], tail: 1800, near: 1.8 }, ult: { keys: [[0, 'ult']], tail: 2200, near: 2.0 },
  };
  const list = (filter || Object.keys(WHAT).join(',')).split(',');
  const info = [];
  for (const tier of TIERS) for (const what of list) {
    const W = WHAT[what];
    const { ctx, page } = await open(GAME(tier, `&fx=v2${W.storm ? '&storm=' + W.storm : ''}`), tier, { video: dir, seeded: false });
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__fxV2, null, { timeout: 120000 });
    await page.evaluate(() => { const S = window.__synes, press = (code) => { if (code === 'ult') document.querySelector('#btn-ult').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); else { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); } }; window.__rt = { press }; });
    if (RENDERER === '?') RENDERER = await rendererOf(page);
    await page.waitForTimeout(1200);
    const r = await page.evaluate(async ([W, what]) => {
      const S = window.__synes, w = S.world, p = w.player, press = window.__rt.press, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const e = w.actors.filter((a) => a.kind !== 'player' && a.kind !== 'prismback' && a.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (e) { e.hp = e.maxHp = 99999; p.x = e.x; p.z = e.z + W.near; } p.fx = 0; p.fz = -1; p.hp = p.maxHp;
      await sleep(400);
      const out = { perfect: null };
      if (W.perfect) {
        // wait for a telegraph about to land, then dodge so the dodge starts within the sim's perfect window
        const before = w.stats.perfect; const t0 = performance.now();
        while (performance.now() - t0 < 14000) { p.hp = p.maxHp; if (w.tele.some((t) => t.t > 0 && t.t <= 2.2)) { press('KeyK'); break; } await sleep(4); }
        await sleep(W.tail); out.perfect = w.stats.perfect > before;
      } else {
        const t0 = performance.now();
        for (const [at, key] of W.keys) { while (performance.now() - t0 < at) await sleep(4); press(key); }
        await sleep(W.tail);
      }
      out.action = w.ns.action?.kind ?? null; out.fxRefused = window.__fxV2.snapshot().refused;
      return out;
    }, [W, what]);
    const v = page.video(); await ctx.close();
    const file = `A_${what}_${tier}_${gpuArg}.webm`;
    try { fs.copyFileSync(await v.path(), path.join(out, file)); } catch (e) { console.log('video copy failed', e.message); }
    info.push({ file, what, tier, renderer: RENDERER, ...r });
    console.log(file, JSON.stringify(r));
  }
  saveJson(`videos-${gpuArg}-${tiersArg.replace(/,/g, '_')}.json`, { renderer: RENDERER, viewport: VIEW, note: 'real time (no qafreeze), Playwright recordVideo, HUD visible', info });
  fs.rmSync(dir, { recursive: true, force: true });
}

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length} PASS · renderer ${RENDERER}`);
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
