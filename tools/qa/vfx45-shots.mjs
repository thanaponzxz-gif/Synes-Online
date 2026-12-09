// DES-045 §9 (team A, owner approved 2026-12-07): before / after frames of the effects with the same seed, input, ticks, camera and HUD,
// and the §7 budget measured on the same replay. "before" = the same build with ?fx45=0 (every older layer exactly as it was), "after"
// = the default (the DES-045 recipe). Run it under heavylock:
//   node tools/qa/vfx45-shots.mjs <static Seyrin build dir (SYNES_SEYRIN_PUBLIC=1)> <outDir> [--part main,classes,feel] [--configs low-land,...]
// Configs: Low + Medium x landscape 844x390 + portrait 390x844, and Low at pixel ratio 0.6 (both orientations).
// Moments (§9 item 1, ticks of the sim at 30 Hz; the picture shows the state after the step, as the game draws it):
//   basic hit +1 / +4 after the hit · skill 1 (spin) T+6 / T+12 · skill 2 (knot) T+14 / T+18 · skill 3 (field) first pulse / last / last+6
//   rock / ice +2 / +9 / +24 after the burst on stage 1 (the camp's sand, the meadow's grass) and stage 2 (snow) · a monster's blow on the
//   player +0 / +2. T = the tick the action starts.
// Budget per captured frame (§7): renderer.info calls / triangles of one full render (every pass); GPU texture bytes allocated, from a
// WebGL hook (width x height x bytes per texel, all mip levels), the VFX share = textures uploaded from /assets/fx/; quad coverage of the
// transparent VFX meshes (the triangles as sent, clear borders included) / the screen and the most layers on one pixel (B9, team A
// review 2026-12-09: every CSS pixel's centre is tested against every triangle as sent, so a clear edge that still rasterizes counts and
// nothing is averaged); the heaviest frame of each config gets a layer heatmap. The game's own grid count (fxLayers) is read beside it.
// Parts: main (before / after per effect, a per-tick ult sweep: bloom 0 while any ult layer shows), classes (every class, B1: basic +1,
// skill 1 T+6, skill 2 T+14 / +18, named before / after on landscape, a sheet with the class names hidden per config, 1:1 crops over
// black / white with only the VFX drawn), heavy (the knight at the boss: skill 3's field, a rock burst, the boss winding up a warning,
// the ult, every tick from the press to T+48, the long rain to its last beat +50), feel. The hint / banner / loot toast are hidden in every frame (same HUD before / after).
// The heaviest frame is reported, not the average. The screen shake is off in the frames (it moves the whole picture); the Low feel
// (hit-stop, shake px, reduced motion, shake menu) is read from the game's own QA snapshot in --part feel.
// LIMITS: Edge + SwiftShader on a PC, not a phone: calls / triangles / bytes / coverage transfer, frame times do not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import crypto from 'node:crypto';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const args = process.argv.slice(2), pos = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const [build, out = 'qa-output/vfx45'] = pos;
if (!build || !fs.existsSync(build)) { console.error('usage: vfx45-shots.mjs <build dir> <outDir> [--part main,classes,feel] [--configs low-land,...]'); process.exit(2); }
const PARTS = opt('part', 'main,classes,feel,heavy').split(',');
const ALL_CONFIGS = ['low-land', 'low-port', 'medium-land', 'medium-port', 'low06-land', 'low06-port'];
const CONFIGS = opt('configs', ALL_CONFIGS.join(',')).split(',');
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const PORT = +(process.env.VFX45_PORT || 8141); // this lane's QA port
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
const base = `http://127.0.0.1:${PORT}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { generatedAt: new Date().toISOString(), seed: 3, note: 'Edge + SwiftShader on a PC, not a phone. before = ?fx45=0, after = default, same build / seed / input / ticks', frames: [], feel: [], errors: [] };

// ---- in-page helpers (init script): the GL texture hook, quad coverage of the VFX meshes
const INIT = () => {
  try { localStorage.setItem('synes.shake', 'off'); } catch { /* */ }
  addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#banner, #hint, #loot-toast, #vl-banner { visibility: hidden !important; }'; document.head.appendChild(st); });
  const P = WebGL2RenderingContext.prototype, live = new Map(); let unit = 0x84c0; const bound = new Map();
  const bpp = (f) => (f === 0x881a ? 8 : f === 0x8814 ? 16 : f === 0x822f ? 4 : f === 0x8229 ? 1 : 4);
  const cT = P.createTexture; P.createTexture = function () { const t = cT.call(this); live.set(t, { bytes: 0, src: '', w: 0, h: 0 }); return t; };
  const dT = P.deleteTexture; P.deleteTexture = function (t) { live.delete(t); return dT.call(this, t); };
  const aT = P.activeTexture; P.activeTexture = function (u) { unit = u; return aT.call(this, u); };
  const bT = P.bindTexture; P.bindTexture = function (target, t) { if (target === this.TEXTURE_2D) bound.set(unit, t); return bT.call(this, target, t); };
  const tS = P.texStorage2D; P.texStorage2D = function (target, levels, fmt, w, h) {
    const r = live.get(bound.get(unit)); if (r && target === this.TEXTURE_2D) { let b = 0; for (let l = 0; l < levels; l++) b += Math.max(1, w >> l) * Math.max(1, h >> l) * bpp(fmt); Object.assign(r, { bytes: b, w, h, levels }); }
    return tS.apply(this, arguments);
  };
  const tI = P.texImage2D; P.texImage2D = function (target, level, fmt) {
    const r = live.get(bound.get(unit));
    if (r && target === this.TEXTURE_2D) {
      let w = 0, h = 0;
      if (arguments.length >= 8) { w = arguments[3]; h = arguments[4]; } else { const s = arguments[5]; w = s?.width ?? 0; h = s?.height ?? 0; if (s?.src) r.src = s.src; }
      if (level === 0) Object.assign(r, { w, h, bytes: w * h * bpp(fmt) }); else r.bytes += w * h * bpp(fmt);
    }
    return tI.apply(this, arguments);
  };
  const tsI = P.texSubImage2D; P.texSubImage2D = function () { const r = live.get(bound.get(unit)), s = arguments.length === 7 ? arguments[6] : null; if (r && s && s.src && !r.src) r.src = s.src; return tsI.apply(this, arguments); };
  const gM = P.generateMipmap; P.generateMipmap = function (target) { const r = live.get(bound.get(unit)); if (r && r.w && !r.levels && !r.mip) { r.bytes = Math.round((r.bytes * 4) / 3); r.mip = true; } return gM.call(this, target); };
  window.__texMem = () => {
    let vfx = 0, all = 0; const list = [];
    for (const r of live.values()) { all += r.bytes; if (/\/assets\/fx\//.test(r.src)) { vfx += r.bytes; list.push({ file: r.src.split('/').pop(), w: r.w, h: r.h, mips: !!(r.mip || r.levels > 1), bytes: r.bytes }); } }
    return { vfx, all, list };
  };
  /** the transparent VFX meshes' triangles on screen: coverage (sum of areas / screen) and the most layers on one pixel (B9: each CSS pixel's
   *  centre, every triangle as sent); `wantMap` = the per-pixel counts (base64, W x H bytes) for a heatmap */
  window.__vfxCover = (reSrc, wantMap) => {
    const re = new RegExp(reSrc), v = window.__synes.view, cam = v.camera, W = innerWidth, H = innerHeight, G = 1, gw = Math.ceil(W / G), gh = Math.ceil(H / G), cnt = new Uint16Array(gw * gh);
    cam.updateMatrixWorld(); const PV = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).elements;
    let area = 0; const per = {};
    const pr = (m, x, y, z) => { const e = m; const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
      const cx = PV[0] * wx + PV[4] * wy + PV[8] * wz + PV[12], cy = PV[1] * wx + PV[5] * wy + PV[9] * wz + PV[13], cw = PV[3] * wx + PV[7] * wy + PV[11] * wz + PV[15];
      return cw <= 0.1 ? null : [((cx / cw + 1) / 2) * W, ((1 - cy / cw) / 2) * H]; }; // behind / at the near plane: not on screen
    v.scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !re.test(o.name)) return;
      for (let p = o; p; p = p.parent) if (!p.visible) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material; if (!mat.transparent) return;
      o.updateMatrixWorld(); const M = o.matrixWorld.elements, g = o.geometry, pos = g.attributes.position, idx = g.index;
      const start = g.drawRange.start, count = Math.min(g.drawRange.count, idx ? idx.count : pos.count);
      let a0 = 0;
      for (let i = start; i + 2 < start + count; i += 3) {
        const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
        const A = pr(M, pos.getX(ia), pos.getY(ia), pos.getZ(ia)), B = pr(M, pos.getX(ib), pos.getY(ib), pos.getZ(ib)), C = pr(M, pos.getX(ic), pos.getY(ic), pos.getZ(ic));
        if (!A || !B || !C) continue;
        const ar = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) / 2; a0 += ar;
        const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]) / G)), x1 = Math.min(gw - 1, Math.ceil(Math.max(A[0], B[0], C[0]) / G));
        const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]) / G)), y1 = Math.min(gh - 1, Math.ceil(Math.max(A[1], B[1], C[1]) / G));
        if ((x1 - x0) * (y1 - y0) > gw * gh) continue;
        const e = (P0, P1, x, y) => (P1[0] - P0[0]) * (y - P0[1]) - (P1[1] - P0[1]) * (x - P0[0]);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x * G + G / 2 + 1e-4, py = y * G + G / 2 + 2e-4, w0 = e(B, C, px, py), w1 = e(C, A, px, py), w2 = e(A, B, px, py); // off the exact centre: a shared edge counts once
          if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) cnt[y * gw + x]++;
        }
      }
      per[o.name] = (per[o.name] ?? 0) + a0 / (W * H); area += a0;
    });
    let max = 0, at = -1, over = 0; for (let i = 0; i < cnt.length; i++) { if (cnt[i] > max) { max = cnt[i]; at = i; } if (cnt[i] > 4) over++; }
    let map;
    if (wantMap) { const b = new Uint8Array(cnt.length); for (let i = 0; i < cnt.length; i++) b[i] = Math.min(255, cnt[i]); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); map = btoa(s); }
    return { coverage: area / (W * H), maxLayers: max, maxAt: at < 0 ? null : [(at % gw) * G, Math.floor(at / gw) * G], over4: over, per, map, W: gw, H: gh };
  };
};
const VFX_RE = '^(ninja-fx|layered-fx|rock-burst-sprites|knight-sprite|hit-spark|mage-|fire-ult|bolt)';

async function open(cfg, mode, extra = '') {
  const [tierRaw, ori] = cfg.split('-'), tier = tierRaw.startsWith('low') ? 'low' : tierRaw, ratio = tierRaw === 'low06' ? 0.6 : 1;
  const [W, H] = ori === 'port' ? [390, 844] : [844, 390];
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${cfg} ${mode}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) report.errors.push(`console ${cfg} ${mode}: ${m.text()}`); });
  await page.goto(`${base}?offline&seed=3&q=${tier}&autostart&qafreeze&party=0&qa&ult=1${mode === 'before' ? '&fx45=0' : ''}${extra}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world && window.__ninjaFx, null, { timeout: 180000 });
  if (ratio !== 1) await page.evaluate((r) => window.__synes.view.setPixelRatio(r), ratio);
  await page.evaluate(() => window.__synesQA.stepTicks(0));
  return { ctx, page, W, H, tier, ratio };
}
/** three resting monsters ahead of the player (up the screen), everything else asleep; the field case keeps them inside the field */
const stage = (page, spots = [[0, -2.2], [1.9, -3.2], [-2.1, -3.0]]) => page.evaluate((spots) => {
  const w = window.__synes.world, p = w.player; p.fx = 0; p.fz = -1;
  const mobs = w.actors.filter((a) => a.kind !== 'player' && a.kind !== 'prismback' && a.alive !== undefined && a !== w.boss);
  mobs.forEach((a, i) => {
    if (i < spots.length) Object.assign(a, { alive: true, hp: 99999, maxHp: 99999, x: p.x + spots[i][0], z: p.z + spots[i][1], state: 'recover', st: 1e9, active: true, flinch: 0, atk: '' });
    else Object.assign(a, { active: false, state: 'idle' });
  });
  w.tele = [];
}, spots);
/** n sim ticks, the player kept alive and the resting monsters kept resting; returns the events of each step */
const step = (page, n, draw = true) => page.evaluate(([n, draw]) => {
  const w = window.__synes.world, evs = [];
  for (let i = 0; i < n; i++) {
    w.player.hp = w.player.maxHp;
    for (const a of w.actors) if (a.kind !== 'player' && a.alive && a.st > 1e8) { a.state = 'recover'; a.hp = Math.max(a.hp, 50000); }
    window.__synesQA.stepTicks(1, false);
    evs.push({ tick: w.tick, ev: (w.events ?? []).map((e) => ({ t: e.t, kind: e.kind ?? e.sourceActionKind, by: e.byPlayer, target: e.target, pulse: e.pulseIndex, beats: e.beats, step: e.step })) });
  }
  if (draw) window.__synesQA.stepTicks(0);
  return evs;
}, [n, draw]);
const stepTo = async (page, tick) => { const now = await page.evaluate(() => window.__synes.world.tick); return now < tick ? step(page, tick - now) : step(page, 0); };
async function frame(page) {
  const info = await page.evaluate((re) => {
    const v = window.__synes.view, w = window.__synes.world;
    v.renderer.info.reset(); v.renderer.info.autoReset = false; v.render(w, 1, 0);
    const i = v.renderer.info.render, calls = i.calls, tris = i.triangles; v.renderer.info.autoReset = true;
    const nf = window.__ninjaFx?.snapshot(), rb = window.__rockBurst?.last(), fu = window.__fireUlt;
    return { tick: w.tick, calls, tris, tex: window.__texMem(), cover: window.__vfxCover(re), sprites: nf?.n45?.sprites ?? null, strokes: nf?.n45?.strokes ?? null, fxTris: nf?.tris, rock: rb ?? null, fireQuads: fu ? fu.count() : null, bloomHold: fu?.bloomHold ? fu.bloomHold() : null,
      grid: nf?.layersGrid ?? null, dropped: nf?.dropped ?? null, refused: nf?.refused ?? null, fireRefused: fu?.refused ? fu.refused() : null };
  }, VFX_RE);
  const f = { ...info, png: await page.screenshot() };
  pageOf.set(f, page);
  return f;
}
/** B9 / §6 item 2: the heaviest frame per (config, mode) and its per-pixel layer map, for the heatmap */
const pageOf = new WeakMap(), heaviest = {};
async function heat(cfg, mode, effect, label, f) {
  const k = `${cfg}|${mode}${String(effect).startsWith('heavy-') || String(effect).startsWith('c3-') ? '|' + effect : ''}`, page = pageOf.get(f);
  if (!page || (heaviest[k] && heaviest[k].max >= f.cover.maxLayers)) return;
  const c = await page.evaluate((re) => window.__vfxCover(re, true), VFX_RE);
  heaviest[k] = { cfg, mode, effect, label, max: c.maxLayers, over4: c.over4, at: c.maxAt, map: c.map, W: c.W, H: c.H, png: f.png };
}
/** a heatmap PNG: the frame darkened, each pixel's layers in colour (1 blue, 2 cyan, 3 green, 4 yellow, 5+ magenta) */
async function writeHeat(h) {
  const pg = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const url = await pg.evaluate(async ([b64, map, W, H, title]) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H + 22; const x = c.getContext('2d'), img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 0.45; x.drawImage(img, 0, 22); x.globalAlpha = 1;
    const m = atob(map), d = x.getImageData(0, 22, W, H), P = [null, [40, 90, 255], [40, 200, 255], [60, 220, 60], [240, 220, 30], [255, 0, 255]];
    for (let i = 0; i < W * H; i++) { const n = m.charCodeAt(i); if (!n) continue; const p = P[Math.min(5, n)]; d.data[i * 4] = p[0]; d.data[i * 4 + 1] = p[1]; d.data[i * 4 + 2] = p[2]; d.data[i * 4 + 3] = 255; }
    x.putImageData(d, 0, 22); x.fillStyle = '#fff'; x.font = 'bold 13px sans-serif'; x.fillText(title, 6, 16);
    return c.toDataURL('image/png');
  }, [h.png.toString('base64'), h.map, h.W, h.H, `layers per pixel · ${h.cfg} ${h.mode} · heaviest: ${h.effect} ${h.label} · max ${h.max} · pixels over 4: ${h.over4} · 1 blue 2 cyan 3 green 4 yellow 5+ magenta`]);
  await pg.close();
  fs.writeFileSync(path.join(out, `heat-${h.cfg}-${h.mode}${String(h.effect).startsWith('heavy-') || String(h.effect).startsWith('c3-') ? '-' + h.effect : ''}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
/** a sheet: one row per mode, one column per moment, every frame at its real size (1:1, no scaling) */
async function sheet(name, title, rows, W, H) {
  const cols = rows[0].frames.length, pad = 26, lab = 120;
  const pg = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const url = await pg.evaluate(async ([rows, W, H, cols, pad, lab, title]) => {
    const c = document.createElement('canvas'); c.width = lab + cols * (W + 4); c.height = pad + rows.length * (H + pad); const x = c.getContext('2d');
    x.fillStyle = '#14181f'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = 'bold 15px sans-serif'; x.fillText(title, 8, 18);
    for (let r = 0; r < rows.length; r++) {
      const y = pad + r * (H + pad);
      x.font = 'bold 15px sans-serif'; x.fillStyle = r ? '#7ef0c8' : '#f0c87e'; x.fillText(rows[r].label, 8, y + 40);
      for (let k = 0; k < cols; k++) {
        const f = rows[r].frames[k], img = new Image(); img.src = 'data:image/png;base64,' + f.b64; await img.decode();
        x.drawImage(img, lab + k * (W + 4), y + 18); x.font = '12px sans-serif'; x.fillStyle = '#ddd'; x.fillText(f.label, lab + k * (W + 4) + 4, y + 14);
      }
    }
    return c.toDataURL('image/jpeg', 0.9);
  }, [rows.map((r) => ({ label: r.label, frames: r.frames.map((f) => ({ label: f.label, b64: f.png.toString('base64') })) })), W, H, cols, pad, lab, title]);
  await pg.close();
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
}
const keep = (cfg, mode, effect, label, f) => { const { png, ...rest } = f; report.frames.push({ cfg, mode, effect, label, ...rest }); return { label: `${label} · calls ${f.calls}`, png }; };
/** step one tick at a time (no draw) until the player's hit lands; returns that step ({ tick, ev }) or null */
async function untilHit(page, max) { for (let i = 0; i < max; i++) { const [st] = await step(page, 1, false); if (st.ev.some((e) => e.t === 'hit' && e.by)) return st; } return null; }
/** the first step whose events match */
const find = (evs, fn) => evs.find((s) => s.ev.some(fn));
/** the ult's moments, ticks after the press: the classic three blows (6 / 12 / 18) keep team A's list (T+4 ... T+48); the long rain
 *  (DES-041 §8, main 097be8a: 10 beats to T+105) adds its first beat, every 02-look beat, the big last one, +0.73 s and +48 after it;
 *  the sweep runs to 2 ticks past the last moment */
function ultMoments(beats) {
  if (!Array.isArray(beats) || beats.length <= 3) return { want: new Map([[4, 'T+4 in the air'], [6, 'T+6'], [12, 'T+12'], [18, 'T+18'], [22, '+0.73s'], [24, 'T+24'], [48, 'T+48']]), end: 48 };
  const last = beats[beats.length - 1], want = new Map([[4, 'T+4 in the air']]);
  beats.forEach((h, i) => { if (i === 0 || i % 3 === 2 || i === beats.length - 1) want.set(h + 2, `beat ${i + 1}/${beats.length} T+${h + 2}`); });
  want.set(last + 22, `last +0.73s T+${last + 22}`); want.set(last + 48, `T+${last + 48}`);
  return { want, end: last + 50 };
}
const beatsOf = (s) => s?.ev.find((e) => e.t === 'action-start' && e.kind === 'lumen_loom')?.beats;

// ---- the main set: every effect at its moments, before and after, per config. One page per mode for the skills + the monster's blow
// (they follow each other with time to fade between), one for the stage-1 rock bursts (sand, then grass), one for the frost lake (snow).
async function mainSet(cfg) {
  const shots = {}; let dims = null;
  for (const mode of ['before', 'after']) {
    const add = async (effect, label, f) => { (shots[effect] ??= { before: [], after: [] })[mode].push(keep(cfg, mode, effect, label, f)); await heat(cfg, mode, effect, label, f); };
    {
      const { ctx, page, W, H } = await open(cfg, mode); dims = [W, H];
      await stage(page); await step(page, 30);
      // basic hit (combo step 0): +1 / +4 after the hit
      await page.keyboard.press('j');
      const h = await untilHit(page, 16); let evs;
      if (h) { await stepTo(page, h.tick + 1); await add('basic', '+1t', await frame(page)); await stepTo(page, h.tick + 4); await add('basic', '+4t', await frame(page)); }
      else report.errors.push(`${cfg} ${mode}: no basic hit`);
      await step(page, 40);
      // skill 1 spin: T+6 / T+12
      await page.keyboard.press('1'); evs = await step(page, 3, false);
      let s = find(evs, (e) => e.t === 'action-start' && e.kind === 'spin_slash');
      if (s) { for (const k of [6, 12]) { await stepTo(page, s.tick + k); await add('skill1', `T+${k}`, await frame(page)); } }
      else report.errors.push(`${cfg} ${mode}: no skill 1`);
      await step(page, 40);
      // skill 2 knot: T+14 / T+18
      await page.keyboard.press('2'); evs = await step(page, 3, false);
      s = find(evs, (e) => e.t === 'action-start' && e.kind === 'resonant_knot');
      if (s) { for (const k of [14, 18]) { await stepTo(page, s.tick + k); await add('skill2', `T+${k}`, await frame(page)); } }
      else report.errors.push(`${cfg} ${mode}: no skill 2`);
      await step(page, 40);
      // skill 3 field: one tick at a time; every pulse and its +6 are captured, the first pulse, the last and the last + 6 are kept
      await page.keyboard.press('3');
      let first = null, last = null, lastPlus = null, pend = null, end = false; const pulses = [];
      for (let i = 0; i < 150 && !end; i++) {
        const [st] = await step(page, 1, false);
        if (st.ev.some((e) => e.t === 'field-end')) end = true;
        if (pend !== null && st.tick === pend) { await step(page, 0); lastPlus = await frame(page); pend = null; }
        if (st.ev.some((e) => e.t === 'attack-pulse' && e.kind === 'chime_storm')) {
          pulses.push(st.tick); await step(page, 0); const f = await frame(page);
          if (!first) first = f; last = f; lastPlus = null; pend = st.tick + 6;
        }
      }
      if (pend !== null) { await stepTo(page, pend); lastPlus = await frame(page); }
      report.frames.push({ cfg, mode, effect: 'skill3-pulses', pulses });
      if (first && last && lastPlus) { await add('skill3', 'first pulse', first); await add('skill3', 'last pulse', last); await add('skill3', 'last +6t', lastPlus); }
      else report.errors.push(`${cfg} ${mode}: skill 3 pulses ${pulses.length}`);
      await step(page, 30);
      // the ult (DES-041 rain + DES-045 ult row): in the air, the three blows, +0.73 s, T+24, T+48 (all gone); the bloom hold read each time
      await page.keyboard.press('4'); evs = await step(page, 3, false);
      s = find(evs, (e) => e.t === 'action-start' && e.kind === 'lumen_loom');
      if (s) { // every tick from the press to the end (T+48; the long rain: its last beat +50): what the fire draws and whether the bloom is held; frames at the listed moments
        const { want, end } = ultMoments(beatsOf(s)), sweep = [];
        for (let k = 1; k <= end; k++) {
          await stepTo(page, s.tick + k);
          sweep.push({ k, ...(await page.evaluate(() => ({ fire: window.__fireUlt?.count() ?? 0, hold: window.__fireUlt?.bloomHold?.() ?? null }))) });
          if (want.has(k)) await add('ult', want.get(k), await frame(page));
        }
        report.frames.push({ cfg, mode, effect: 'ult-sweep', beats: beatsOf(s) ?? null, sweep, fireWithoutBloomHold: sweep.filter((x) => x.fire > 0 && x.hold !== true).map((x) => x.k), lastFire: Math.max(0, ...sweep.filter((x) => x.fire > 0).map((x) => x.k)) });
      }
      else report.errors.push(`${cfg} ${mode}: no ult`);
      await step(page, 30);
      // a monster's blow on the player: a resting monster wakes up right in front of the player
      await page.evaluate(() => { const w = window.__synes.world, p = w.player, a = w.actors.find((x) => x.hp >= 50000 && x.alive); if (a) Object.assign(a, { x: p.x, z: p.z - 1.3, state: 'approach', st: 0, atk: '', active: true, hp: 99999 }); });
      let hurt = null;
      for (let i = 0; i < 240 && !hurt; i++) {
        const e1 = await page.evaluate(() => { const w = window.__synes.world; w.player.hp = w.player.maxHp; window.__synesQA.stepTicks(1, false); return { tick: w.tick, hurt: (w.events ?? []).some((e) => e.t === 'hit' && !e.byPlayer) }; });
        if (e1.hurt) hurt = e1.tick;
      }
      if (hurt) { await step(page, 0); await add('hurt', '+0t', await frame(page)); await step(page, 2); await add('hurt', '+2t', await frame(page)); }
      else report.errors.push(`${cfg} ${mode}: no monster blow on the player`);
      await ctx.close();
    }
    // rock / ice bursts: the camp's sand (in front of the player), the meadow's grass (the player moved 6.5 m north), the frost lake's snow
    for (const [q, list] of [['', [['sand', 0], ['grass', 6.5]]], ['&stage=2', [['snow', 0]]]]) {
      const { ctx, page } = await open(cfg, mode, q); await stage(page, []); await step(page, 20);
      for (const [surface, move] of list) {
        if (move) await page.evaluate((m) => { const p = window.__synes.world.player; p.z -= m; }, move);
        await step(page, 10);
        const t0 = await page.evaluate(() => { const w = window.__synes.world, p = w.player; window.__rockBurst?.test({ x: p.x + 0.4, z: p.z - 2.6, r: 1.6, crystal: 0.3 }); return w.tick; });
        for (const k of [2, 9, 24]) { await stepTo(page, t0 + k); await add(`rock-${surface}`, `+${k}t`, await frame(page)); }
        await step(page, 30);
      }
      await ctx.close();
    }
  }
  for (const [effect, m] of Object.entries(shots)) {
    if (!m.before.length || m.before.length !== m.after.length) { report.errors.push(`${cfg} ${effect}: frames before ${m.before.length}, after ${m.after.length}`); if (!m.before.length || !m.after.length) continue; }
    const n = Math.min(m.before.length, m.after.length);
    await sheet(`${effect}-${cfg}`, `DES-045 ${effect} · ${cfg} · seed 3 · same input and ticks`, [{ label: 'before (fx45=0)', frames: m.before.slice(0, n) }, { label: 'after', frames: m.after.slice(0, n) }], dims[0], dims[1]);
  }
}

// ---- B1 (team A review 2026-12-09 §6 item 1): every class's basic hit +1, skill 1 T+6, skill 2 T+14 (+ T+18 for the mage, knight and
// ranger, whose silhouettes changed). Named before / after on the landscape configs, after-only elsewhere; per config one sheet with the
// class names hidden (letters; the key is in report.json, classKey) and, on the landscape configs, 1:1 crops of skill 2 with only the VFX
// drawn over black and over white (atlas edges).
const CLASSES = ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded'];
const LETTERS = ['D', 'A', 'F', 'C', 'E', 'B']; // knight D, barbarian A, mage F, ranger C, rogue E, rogue_hooded B
async function isolated(page, bg, cw0 = 360, ch0 = 240, ahead = 1.6, marker = false) { // only the VFX meshes over a plain background, the canvas only (no HUD), a 1:1 crop round the player
  return page.evaluate(async ([re, bg, cw0, ch0, ahead, marker]) => {
    const v = window.__synes.view, w = window.__synes.world, sc = v.scene, R = new RegExp(re), hid = [];
    sc.traverse((o) => { if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.visible && !R.test(o.name)) { o.visible = false; hid.push(o); } });
    let Col = null; sc.traverse((o) => { if (!Col && o.material?.color?.isColor) Col = o.material.color.constructor; });
    const bgWas = sc.background, fogWas = sc.fog, cc = v.renderer.getClearColor(new Col()), ca = v.renderer.getClearAlpha();
    sc.background = null; sc.fog = null; v.renderer.setClearColor(bg, 1);
    v.render(w, 1, 0);
    const url = v.renderer.domElement.toDataURL('image/png');
    for (const o of hid) o.visible = true; sc.background = bgWas; sc.fog = fogWas; v.renderer.setClearColor(cc, ca); v.render(w, 1, 0);
    const p = w.player, o = { x: 0, y: 0, vis: false }, me = { x: 0, y: 0, vis: false }; v.project(p.x, 1, p.z - ahead, o); v.project(p.x, 0, p.z, me);
    const im = new Image(); im.src = url; await im.decode();
    const k = im.width / innerWidth, cw = cw0, ch = ch0, c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
    x.drawImage(im, (o.x - cw / 2) * k, (o.y - ch / 2) * k, cw * k, ch * k, 0, 0, cw, ch);
    if (marker) { // where the player stands (grey ring) and which way the attack goes (up the screen), class-neutral
      const mx = me.x - (o.x - cw / 2), my = me.y - (o.y - ch / 2); x.strokeStyle = '#888'; x.lineWidth = 2; x.beginPath(); x.arc(mx, my, 7, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.moveTo(mx, my - 12); x.lineTo(mx, my - 26); x.moveTo(mx - 5, my - 21); x.lineTo(mx, my - 26); x.lineTo(mx + 5, my - 21); x.stroke();
    }
    return c.toDataURL('image/png').split(',')[1];
  }, [VFX_RE, bg, cw0, ch0, ahead, marker]);
}
async function classSet() {
  report.classKey = Object.fromEntries(CLASSES.map((c, i) => [LETTERS[i], c]));
  for (const cfg of CONFIGS) {
    const land = cfg.endsWith('land'), named = cfg === 'low-land' || cfg === 'medium-land', modes = named ? ['before', 'after'] : ['after'], hiddenRows = [];
    let dims = null;
    for (const cls of CLASSES) {
      const rows = [];
      for (const mode of modes) {
        const { ctx, page, W, H } = await open(cfg, mode, `&player=${cls}`); dims = [W, H]; const frames = [];
        const shot = async (effect, label) => { const f = await frame(page); frames.push(keep(cfg, mode, `class-${cls}`, label, f)); await heat(cfg, mode, `class-${cls}`, label, f); };
        await stage(page); await step(page, 30);
        await page.keyboard.press('j'); const h = await untilHit(page, 18); let evs;
        if (h) { await stepTo(page, h.tick + 1); await shot('basic', 'basic +1t'); } else report.errors.push(`${cfg} ${cls} ${mode}: no basic hit`);
        await step(page, 40);
        await page.keyboard.press('1'); evs = await step(page, 3, false); let s = find(evs, (e) => e.t === 'action-start' && e.kind === 'spin_slash');
        if (s) { await stepTo(page, s.tick + 6); await shot('skill1', 'skill 1 T+6'); } else report.errors.push(`${cfg} ${cls} ${mode}: no skill 1`);
        await step(page, 40);
        await page.keyboard.press('2'); evs = await step(page, 3, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'resonant_knot');
        if (s) {
          await stepTo(page, s.tick + 14); await shot('skill2', 'skill 2 T+14');
          if (mode === 'after' && land) for (const [bg, name] of [[0x000000, 'black'], [0xffffff, 'white']]) fs.writeFileSync(path.join(out, `crop-${cls}-skill2-${cfg}-${name}.png`), Buffer.from(await isolated(page, bg), 'base64'));
          if (['mage', 'knight', 'ranger'].includes(cls)) { await stepTo(page, s.tick + 18); await shot('skill2', 'skill 2 T+18'); }
        } else report.errors.push(`${cfg} ${cls} ${mode}: no skill 2`);
        rows.push({ label: mode, frames });
        if (mode === 'after') hiddenRows.push({ label: `class ${LETTERS[CLASSES.indexOf(cls)]}`, frames: frames.slice(0, 3) });
        await ctx.close();
      }
      if (named && rows.every((r) => r.frames.length === rows[0].frames.length && r.frames.length)) await sheet(`class-${cls}-${cfg}`, `DES-045 B1 ${cls} · ${cfg} · basic +1, skill 1 T+6, skill 2 T+14${['mage', 'knight', 'ranger'].includes(cls) ? ' / T+18' : ''}`, rows, dims[0], dims[1]);
    }
    hiddenRows.sort((x, y) => x.label.localeCompare(y.label));
    if (hiddenRows.length && hiddenRows.every((r) => r.frames.length === 3)) await sheet(`classes-hidden-${cfg}`, `DES-045 B1 · ${cfg} · which class is which? (key in report.json classKey) · basic +1, skill 1 T+6, skill 2 T+14`, hiddenRows, dims[0], dims[1]);
    console.log(`classes ${cfg} done`);
  }
}

// ---- team A 2026-12-09, the three other classes (REVIEW-teamA-2026-12-09-vfx-silhouettes-3-classes.md §5). The skill 2 hit tick comes from the
// sim's own pulse event (the rogue's ruleset hits at T+10). Every frame is the same seed / input / camera / HUD / tick before and after.
const C3 = ['barbarian', 'rogue', 'rogue_hooded'];
const BASIC_H = { barbarian: 6, rogue: 4, rogue_hooded: 5 }; // step 0's hit tick after the action start (§1), for a miss
/** step tick by tick (no draw) until `fn` matches an event of a step, at most `max` ticks; returns that step or null */
async function until(page, max, fn) { for (let i = 0; i < max; i++) { const [st] = await step(page, 1, false); if (st.ev.some(fn)) return st; } return null; }
/** the four slots at the frames where their main shape shows (§3: H+1 / pulse+1), plus r3's moments (basic +1, skill 1 T+6, skill 2 T+14,
 *  B1 r3 classes report) in the same schedule as r3's class run; `shot(slot, label)` takes the frame */
async function fourSlots(page, shot, r3 = true) {
  await page.keyboard.press('j'); const h = await untilHit(page, 18);
  if (h) { await stepTo(page, h.tick + 1); await shot('basic', 'basic H+1'); } else await shot('basic', 'basic (no hit)');
  await step(page, 40);
  await page.keyboard.press('1'); let evs = await step(page, 3, false), s = find(evs, (e) => e.t === 'action-start' && e.kind === 'spin_slash');
  if (s) { if (r3) { await stepTo(page, s.tick + 6); await shot('skill1-r3', 'skill 1 T+6'); } await stepTo(page, s.tick + 7); await shot('skill1', 'skill 1 T+7 (H1+1)'); await step(page, r3 ? 39 : 40); } else await step(page, 40);
  await page.keyboard.press('2'); evs = await step(page, 3, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'resonant_knot');
  if (s) {
    let p = find(evs, (e) => e.t === 'attack-pulse' && e.kind === 'resonant_knot') ?? await until(page, 30, (e) => e.t === 'attack-pulse' && e.kind === 'resonant_knot');
    const H = p ? p.tick - s.tick : 14, marks = [[H + 1, 'skill2', `skill 2 T+${H + 1} (H+1)`]]; if (r3 && H + 1 !== 14) marks.push([14, 'skill2-r3', 'skill 2 T+14']); marks.sort((a, b) => a[0] - b[0]);
    for (const [k, slot, label] of marks) { await stepTo(page, s.tick + k); await shot(slot, label); }
    await stepTo(page, s.tick + 54);
  } else await step(page, 40);
  await page.keyboard.press('3'); const p3 = await until(page, 150, (e) => e.t === 'attack-pulse' && e.kind === 'chime_storm');
  if (p3) { await stepTo(page, p3.tick + 1); await shot('skill3', 'skill 3 P1+1'); } else await shot('skill3', 'skill 3 (no pulse)');
}
/** §5 "12 slots": per class and config, sand (the camp, in front of the player) and grass (6.5 m north) on stage 1, snow on stage 2;
 *  before / after; a sheet per class and config (rows = surface x mode, columns = the four slots at H+1) */
async function c3Surfaces(cfg) {
  for (const cls of C3) {
    const rows = []; let dims = null;
    for (const [q, list] of [['', ['sand', 'grass']], ['&stage=2', ['snow']]]) for (const mode of ['before', 'after']) {
      const { ctx, page, W, H } = await open(cfg, mode, `&player=${cls}${q}`); dims = [W, H];
      for (const surface of list) {
        const frames = [];
        if (surface === 'grass') { await page.evaluate(() => { const p = window.__synes.world.player; p.z -= 6.5; }); await step(page, 140); }
        await stage(page); await step(page, 30);
        const shot = async (slot, label) => { const f = await frame(page); const k = keep(cfg, mode, `c3-${cls}-${surface}`, label, f); if (!slot.endsWith('-r3')) frames.push(k); await heat(cfg, mode, `c3-${cls}`, `${surface} ${label}`, f); };
        await fourSlots(page, shot, surface === 'sand');
        rows.push({ label: `${surface} ${mode}`, frames });
      }
      await ctx.close();
    }
    rows.sort((a, b) => (a.label < b.label ? -1 : 1));
    if (rows.length && rows.every((r) => r.frames.length === 4)) await sheet(`c3-${cls}-${cfg}`, `DES-045 B1 · ${cls} · ${cfg} · seed 3 · basic H+1, skill 1 H1+1, skill 2 H+1, skill 3 P1+1 · sand / grass / snow · before (fx45=0) / after`, rows, dims[0], dims[1]);
    else report.errors.push(`c3 ${cls} ${cfg}: rows ${rows.map((r) => r.frames.length).join('/')}`);
  }
}
/** a deterministic shuffle (the key goes to report.json) */
const shuffled = (n, seed) => { const a = [...Array(n).keys()]; let x = seed >>> 0; for (let i = n - 1; i > 0; i--) { x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** §3 / §5: the hidden-name test, all six classes x four slots, only the VFX (models and weapons hidden) at 1:1 over black, a grey ring
 *  where the player stands and an arrow the way the attack goes; shuffled tiles NN.png (colour) and NN-bw.png, a colour sheet and a B/W
 *  sheet per config. The answer key is SEALED outside this folder (../blind-key/ANSWER-KEY.sealed.json: base64 + its sha256), so a reader given
 *  this folder cannot see it; nothing here names a class. The three classes' pieces over white (atlas edges) go to ../crops. */
async function c3Blind() {
  const key = {}, crops = path.join(out, '..', 'crops'); fs.mkdirSync(crops, { recursive: true });
  const CW = 420, CH = 280;
  for (const cfg of opt('blind', 'low-land,low06-land,medium-land').split(',')) {
    const tiles = [];
    for (const cls of CLASSES) {
      const { ctx, page } = await open(cfg, 'after', `&player=${cls}`);
      await stage(page); await step(page, 30);
      const shot = async (slot) => {
        if (slot.endsWith('-r3')) return;
        await step(page, 0); const ahead = slot === 'skill3' ? 0 : 1.4; tiles.push({ cls, slot, b64: await isolated(page, 0x000000, CW, CH, ahead, true) });
        if (C3.includes(cls) && cfg.endsWith('land')) fs.writeFileSync(path.join(crops, `crop-${cls}-${slot}-${cfg}-white.png`), Buffer.from(await isolated(page, 0xffffff, CW, CH, ahead, true), 'base64'));
      };
      await fourSlots(page, shot, false);
      await ctx.close();
    }
    const order = shuffled(tiles.length, 4519 + cfg.length * 77), dir = path.join(out, 'tiles', cfg); fs.mkdirSync(dir, { recursive: true });
    key[cfg] = {};
    const named = order.map((ti, n) => { const id = String(n + 1).padStart(2, '0'); key[cfg][id] = `${tiles[ti].cls} ${tiles[ti].slot}`; return { id, b64: tiles[ti].b64 }; });
    for (const bw of [false, true]) {
      const pg = await browser.newPage({ viewport: { width: 400, height: 300 } });
      const res = await pg.evaluate(async ([tiles, CW, CH, bw, title]) => {
        const cols = 6, pad = 22, c = document.createElement('canvas'); c.width = cols * (CW + 6); c.height = 30 + Math.ceil(tiles.length / cols) * (CH + pad); const x = c.getContext('2d');
        x.fillStyle = '#14181f'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = 'bold 15px sans-serif'; x.fillText(title, 8, 20);
        const one = [];
        for (let i = 0; i < tiles.length; i++) {
          const im = new Image(); im.src = 'data:image/png;base64,' + tiles[i].b64; await im.decode();
          const t = document.createElement('canvas'); t.width = CW; t.height = CH; const tx = t.getContext('2d'); if (bw) tx.filter = 'grayscale(1)'; tx.drawImage(im, 0, 0);
          one.push(t.toDataURL('image/png').split(',')[1]);
          const cx = (i % cols) * (CW + 6), cy = 30 + Math.floor(i / cols) * (CH + pad);
          x.drawImage(t, cx, cy + pad - 4); x.fillStyle = '#ddd'; x.font = 'bold 13px sans-serif'; x.fillText('#' + tiles[i].id, cx + 4, cy + 13);
        }
        return { sheet: c.toDataURL('image/jpeg', 0.92).split(',')[1], one };
      }, [named, CW, CH, bw, `DES-045 B1 hidden-name test · ${cfg} · 6 classes x 4 slots (basic, skill 1, skill 2, skill 3), shuffled · which class and which slot? VFX only (models, HUD, icons hidden), 1:1, ${bw ? 'black and white' : 'colour'} · grey ring = the player, arrow = attack way`]);
      await pg.close();
      fs.writeFileSync(path.join(out, `blind-${cfg}${bw ? '-bw' : ''}.jpg`), Buffer.from(res.sheet, 'base64'));
      res.one.forEach((b, i) => fs.writeFileSync(path.join(dir, `${named[i].id}${bw ? '-bw' : ''}.png`), Buffer.from(b, 'base64')));
    }
    console.log(`blind ${cfg} done`);
  }
  const plain = JSON.stringify({ note: 'DES-045 B1 hidden-name test answer key: tile id -> class and slot, per config. Open only after the guesses are written.', key }), kdir = path.join(out, '..', 'blind-key');
  fs.mkdirSync(kdir, { recursive: true });
  fs.writeFileSync(path.join(kdir, 'ANSWER-KEY.sealed.json'), JSON.stringify({ sealed: Buffer.from(plain).toString('base64'), sha256: crypto.createHash('sha256').update(plain).digest('hex'), open: "node -e \"console.log(Buffer.from(require('./ANSWER-KEY.sealed.json').sealed,'base64').toString())\"" }, null, 1));
  fs.writeFileSync(path.join(out, 'README.txt'), 'DES-045 B1 hidden-name test (team A 2026-12-09 §3). For each tile, write the class (one of: knight, barbarian, mage, ranger, rogue, hooded rogue) and the slot (basic attack, skill 1 spin, skill 2 cleave/shot, skill 3 field).\nSheets: blind-<config>.jpg (colour), blind-<config>-bw.jpg (black and white). Single tiles in shuffled order: tiles/<config>/NN.png and NN-bw.png.\nOnly the effects are drawn (no hero model, weapon, HUD, icon or name). Grey ring = where the player stands; arrow = the way the attack goes.\nThe answer key is sealed outside this folder.\n');
}
/** §5 timing frames (low-land, after): basic steps 0..2 at H / H+1 / H+4 (the hooded's kick too), skill 1 T+6 / +7 / +9 / +12 / +13 / +15,
 *  skill 2 H-? (barbarian / hooded T+14 / 15 / 18 / 22, rogue T+10 / 11 / 14 / 18), skill 3 S / P1+1 / Plast+1 / E+6; then a miss of every
 *  slot (no monster in reach), skill 2 with its target dead before the hit, skill 2 cancelled by a dodge at T+5 */
async function c3Timing() {
  const cfg = opt('timing', 'low-land');
  for (const cls of C3) {
    const { ctx, page, W, H: Hh } = await open(cfg, 'after', `&player=${cls}`), rows = [];
    let cur = null; const row = (label) => { cur = { label, frames: [] }; rows.push(cur); };
    const shot = async (label) => { await step(page, 0); const f = await frame(page); cur.frames.push(keep(cfg, 'timing', `c3t-${cls}`, label, f)); };
    await stage(page); await step(page, 30);
    // basic, all three steps: attack pressed every 3 ticks until step 2 has started
    row('basic steps 0-2: H / H+1 / H+4');
    const plan = new Map(), planned = new Set(); let saw2 = false, stp = 0;
    for (let i = 0; i < 90; i++) {
      if (!saw2 && i % 3 === 0) await page.keyboard.press('j');
      const [st] = await step(page, 1, false);
      for (const e of st.ev) if (e.t === 'action-start' && e.kind === 'attack') { stp = e.step ?? 0; if (stp === 2) saw2 = true; }
      if (!planned.has(stp) && st.ev.some((e) => e.t === 'hit' && e.by && e.kind === 'attack')) { planned.add(stp); for (const [k, l] of [[0, 'H'], [1, 'H+1'], [4, 'H+4']]) plan.set(st.tick + k, `step ${stp} ${l}`); }
      if (plan.has(st.tick)) await shot(plan.get(st.tick));
      if (planned.size >= 3 && st.tick >= Math.max(...plan.keys())) break;
    }
    report.frames.push({ cfg, mode: 'timing', effect: `c3t-${cls}-basic`, steps: [...planned] });
    await step(page, 60);
    row('skill 1: T+6 / +7 / +9 / +12 / +13 / +15');
    await page.keyboard.press('1'); let evs = await step(page, 3, false), s = find(evs, (e) => e.t === 'action-start' && e.kind === 'spin_slash');
    if (s) for (const k of [6, 7, 9, 12, 13, 15]) { await stepTo(page, s.tick + k); await shot(`T+${k}`); }
    await step(page, 60);
    row('skill 2: H / H+1 / +4 / +8 from the start (barbarian, hooded T+14; rogue T+10)');
    await page.keyboard.press('2'); evs = await step(page, 3, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'resonant_knot');
    if (s) { const ks = cls === 'rogue' ? [10, 11, 14, 18] : [14, 15, 18, 22]; for (const k of ks) { await stepTo(page, s.tick + k); await shot(`T+${k}`); } }
    await step(page, 40);
    row('skill 3: S / P1+1 / Plast+1 / E+6');
    await page.keyboard.press('3');
    let S = null, P1 = null, Pl = null, E = null;
    for (let i = 0; i < 200 && E === null; i++) {
      const [st] = await step(page, 1, false);
      if (st.ev.some((e) => e.t === 'field-spawn') && S === null) { S = st.tick; await shot('S'); }
      if (st.ev.some((e) => e.t === 'attack-pulse' && e.kind === 'chime_storm')) { Pl = st.tick; if (P1 === null) { P1 = st.tick; await step(page, 1, false); await shot('P1+1'); } }
      if (st.ev.some((e) => e.t === 'field-end')) E = st.tick;
    }
    report.frames.push({ cfg, mode: 'timing', effect: `c3t-${cls}-field`, S, P1, Plast: Pl, E });
    if (E !== null) { await stepTo(page, E + 6); await shot('E+6'); }
    await step(page, 140);
    // misses: every monster far away
    row('misses: basic H+1 / skill 1 T+7 / skill 2 H+1 / skill 3 P1+1');
    await page.evaluate(() => { const w = window.__synes.world, p = w.player; for (const a of w.actors) if (a !== p && a.kind !== 'player') { a.x = p.x + 40; a.z = p.z + 40; a.active = false; } });
    await step(page, 140);
    await page.keyboard.press('j'); evs = await step(page, 2, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'attack');
    if (s) { await stepTo(page, s.tick + BASIC_H[cls] + 1); await shot('basic miss H+1'); }
    await step(page, 40);
    await page.keyboard.press('1'); evs = await step(page, 3, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'spin_slash');
    if (s) { await stepTo(page, s.tick + 7); await shot('skill 1 miss T+7'); }
    await step(page, 140);
    await page.keyboard.press('2'); evs = await step(page, 3, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'resonant_knot');
    if (s) { const p = find(evs, (e) => e.t === 'attack-pulse' && e.kind === 'resonant_knot') ?? await until(page, 30, (e) => e.t === 'attack-pulse' && e.kind === 'resonant_knot'); if (p) { await stepTo(page, p.tick + 1); await shot('skill 2 miss H+1'); } }
    await step(page, 140);
    await page.keyboard.press('3'); const pm = await until(page, 150, (e) => e.t === 'attack-pulse' && e.kind === 'chime_storm');
    if (pm) { await stepTo(page, pm.tick + 1); await shot('skill 3 miss P1+1'); }
    await step(page, 200);
    // skill 2 with its target dead one tick before the hit; skill 2 cancelled by a dodge at T+5
    row('skill 2: target dead before the hit (H+1) / cancelled by a dodge at T+5 (T+15)');
    await stage(page, [[0, -2.2]]); await step(page, 10);
    await page.keyboard.press('2'); evs = await step(page, 1, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'resonant_knot');
    if (s) {
      const Hk = cls === 'rogue' ? 10 : 14; await stepTo(page, s.tick + Hk - 1);
      await page.evaluate(() => { const w = window.__synes.world, p = w.player; const a = w.actors.find((x) => x !== p && x.alive && Math.hypot(x.x - p.x, x.z - p.z) < 3); if (a) { a.hp = 0; a.alive = false; } });
      await stepTo(page, s.tick + Hk + 1); await shot('dead target H+1');
    }
    await step(page, 260); await stage(page, [[0, -2.2]]); await step(page, 10);
    await page.keyboard.press('2'); evs = await step(page, 1, false); s = find(evs, (e) => e.t === 'action-start' && e.kind === 'resonant_knot');
    if (s) {
      await stepTo(page, s.tick + 5); await page.keyboard.press('k'); const ev2 = await step(page, 10, false);
      report.frames.push({ cfg, mode: 'timing', effect: `c3t-${cls}-cancel`, cancelled: ev2.some((x) => x.ev.some((e) => e.t === 'action-cancel' && e.kind === 'resonant_knot')), pulsed: ev2.some((x) => x.ev.some((e) => e.t === 'attack-pulse' && e.kind === 'resonant_knot')) });
      await step(page, 0); await shot('dodge at T+5: T+15');
    }
    for (const r of rows) if (r.frames.length) await sheet(`c3-timing-${cls}-${r.label.split(':')[0].replace(/[^a-z0-9]+/gi, '-')}`, `DES-045 B1 timing · ${cls} · ${cfg} · ${r.label}`, [r], W, Hh);
    await ctx.close();
  }
}

// ---- §6 item 3: the heavy scene, every tick from the press to T+48 (the long rain: its last beat +50): the knight at the boss with skill 3's field down, a rock burst on the
// lock, the boss winding up a warning, the ult. Per tick: the most layers on one pixel (all VFX), pixels over 4, the game grid's count,
// the fire's quads and refusals, the bloom hold; frames at T+4 / 6 / 12 / 18 / +0.73 s / 24 / 48 and the heaviest one's heatmap.
async function heavySet(cfg, cls = 'knight') {
  const { ctx, page } = await open(cfg, 'after', `&player=${cls}&start=boss&ultfeel=0`);
  const ok = await page.evaluate(() => {
    const Q = window.__synesQA, w = window.__synes.world, b = w.boss;
    const put = () => { const p = w.player; p.hp = p.maxHp; p.x = b.x; p.z = b.z + b.r + 3; p.fx = 0; p.fz = -1; };
    for (let i = 0; i < 900; i++) { put(); Q.stepTicks(1, false); if (w.bossStarted) return true; }
    return false;
  });
  if (!ok) { report.errors.push(`heavy ${cfg}: the boss never started`); await ctx.close(); return; }
  await page.keyboard.press('3'); await step(page, 12, false); // the field lands between the knight and the boss
  const found = await page.evaluate(() => {
    const Q = window.__synesQA, w = window.__synes.world, b = w.boss;
    for (let i = 0; i < 900; i++) { const p = w.player; p.hp = p.maxHp; p.x = b.x; p.z = b.z + b.r + 3; Q.stepTicks(1, false); if (w.tele.some((t) => t.owner === b.id)) return w.tick; }
    return -1;
  });
  if (found < 0) { report.errors.push(`heavy ${cfg}: no boss warning`); await ctx.close(); return; }
  await page.evaluate(() => { const w = window.__synes.world, b = w.boss; window.__rockBurst?.test({ x: b.x, z: b.z + b.r + 0.6, r: 1.6, crystal: 0.3 }); });
  await page.keyboard.press('4');
  let { want, end } = ultMoments(null), beats = null; const ticks = [], frames = [];
  for (let k = 1; k <= end; k++) {
    const r = await page.evaluate((re) => {
      const w = window.__synes.world, b = w.boss, p = w.player; p.hp = p.maxHp; p.x = b.x; p.z = b.z + b.r + 3;
      window.__synesQA.stepTicks(1, false); window.__synesQA.stepTicks(0);
      const c = window.__vfxCover(re), nf = window.__ninjaFx?.snapshot(), fu = window.__fireUlt;
      return { tick: w.tick, maxLayers: c.maxLayers, over4: c.over4, coverage: +c.coverage.toFixed(4), grid: nf?.layersGrid ?? null, dropped: nf?.dropped ?? null, fire: fu?.count() ?? 0, fireRefused: fu?.refused?.() ?? null, bloomHold: fu?.bloomHold?.() ?? null, warnings: w.tele.length, windup: w.actors.filter((a) => a.alive && a.state === 'windup').length, fields: (w.ns?.fields ?? w.fields)?.length ?? null, beats: (w.events ?? []).find((e) => e.t === 'action-start' && e.kind === 'lumen_loom')?.beats ?? null };
    }, VFX_RE);
    if (r.beats && !beats) { beats = r.beats; ({ want, end } = ultMoments(beats)); }
    delete r.beats; ticks.push({ k, ...r });
    const hk = cls === 'knight' ? 'heavy' : `heavy-${cls}`, hkey = cls === 'knight' ? `${cfg}|heavy` : `${cfg}|heavy|${hk}`;
    if (want.has(k)) { const f = await frame(page); frames.push(keep(cfg, 'heavy', hk, want.get(k), f)); await heat(cfg, 'heavy', hk, want.get(k), f); }
    else if (r.maxLayers > (heaviest[hkey]?.max ?? -1)) { const f = await frame(page); await heat(cfg, 'heavy', hk, `T+${k}`, f); }
  }
  report.heavy = report.heavy ?? []; report.heavy.push({ cfg, cls, pressAfterWarningTick: found, beats, maxLayers: Math.max(...ticks.map((t) => t.maxLayers)), ticksOver4: ticks.filter((t) => t.maxLayers > 4).map((t) => t.k),
    fireWithoutBloomHold: ticks.filter((t) => t.fire > 0 && t.bloomHold !== true).map((t) => t.k), ticks });
  await sheet(`heavy-${cls === 'knight' ? '' : cls + '-'}${cfg}`, `DES-045 heavy scene · ${cfg} · ${cls} at the boss: skill 3 field + rock burst + boss warning + ult`, [{ label: 'after', frames }], ...(cfg.endsWith('port') ? [390, 844] : [844, 390]));
  await ctx.close();
}

// ---- the Low feel (§5): the held picture time and the shake px at quarter ticks after the hit, from the game's own QA hook
// (__ninjaFx.feelAt), with reduced motion, with the shake menu off, and on Medium (which keeps its own older values)
async function feelSet() {
  for (const [name, init, reduced] of [['low-full', 'full', 'no-preference'], ['low-reduced', 'full', 'reduce'], ['low-shake-off', 'off', 'no-preference'], ['medium-full', 'full', 'no-preference']]) {
    const tier = name.startsWith('medium') ? 'medium' : 'low';
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: reduced });
    await ctx.addInitScript((v) => { try { localStorage.setItem('synes.shake', v); } catch { /* */ } }, init);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push(`feel ${name}: ${e.message}`));
    await page.goto(`${base}?offline&seed=3&q=${tier}&autostart&qafreeze&party=0&qa`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__ninjaFx, null, { timeout: 180000 });
    await stage(page); await step(page, 30);
    const rows = [];
    for (const [key, kind] of [['j', 'attack'], ['1', 'spin_slash'], ['2', 'resonant_knot']]) {
      await page.keyboard.press(key);
      let T = null;
      for (let i = 0; i < 24 && T === null; i++) { const [st] = await step(page, 1, false); if (st.ev.some((e) => e.t === 'hit' && e.by && e.kind === kind)) T = st.tick - 1; }
      if (T === null) { rows.push({ key, kind, hit: null }); await step(page, 40); continue; }
      const q = await page.evaluate((T) => { const out = []; for (let j = 0; j <= 28; j++) { const tt = T + j / 4, f = window.__ninjaFx.feelAt(tt); out.push({ tt, held: f.held, x: +f.x.toFixed(3), y: +f.y.toFixed(3), lowFeel: f.lowFeel }); } return out; }, T);
      rows.push({ key, kind, hit: T, heldTicks: q.filter((s) => s.held < s.tt - 1e-9).length / 4 + 0.25 * (q.some((s) => s.held < s.tt - 1e-9) ? 1 : 0),
        maxShakePx: Math.max(...q.map((s) => Math.max(Math.abs(s.x), Math.abs(s.y)))), shakeTicks: q.filter((s) => Math.abs(s.x) + Math.abs(s.y) > 1e-3).length / 4, samples: q });
      await step(page, 50);
    }
    report.feel.push({ name, tier, reducedMotion: reduced, shakeMenu: init, rows });
    await ctx.close();
  }
}

try {
  if (PARTS.includes('feel')) { await feelSet(); console.log('feel done'); }
  if (PARTS.includes('main')) for (const cfg of CONFIGS) { await mainSet(cfg); console.log(`main ${cfg} done`); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); }
  if (PARTS.includes('classes')) { await classSet(); console.log('classes done'); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); }
  if (PARTS.includes('heavy')) for (const cls of opt('heavycls', 'knight').split(',')) for (const cfg of opt('heavy', 'low-land,medium-land,low-port,medium-port,high-land').split(',')) { await heavySet(cfg, cls); console.log(`heavy ${cls} ${cfg} done`); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); }
  if (PARTS.includes('c3surf')) for (const cfg of CONFIGS) { await c3Surfaces(cfg); console.log(`c3 surfaces ${cfg} done`); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); }
  if (PARTS.includes('c3blind')) { await c3Blind(); console.log('c3 blind done'); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); }
  if (PARTS.includes('c3timing')) { await c3Timing(); console.log('c3 timing done'); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1)); }
} catch (e) { report.errors.push('run: ' + (e?.stack || e)); console.error(e); }
finally {
  // the budget: the heaviest frame per (config, mode) and the after - before change on the same moment
  const byKey = new Map(); for (const f of report.frames) if (f.calls !== undefined) byKey.set(`${f.cfg}|${f.effect}|${f.label}|${f.mode}`, f);
  const budget = [];
  for (const cfg of [...new Set(report.frames.map((f) => f.cfg))]) {
    const after = report.frames.filter((f) => f.cfg === cfg && f.mode === 'after' && f.calls !== undefined), before = report.frames.filter((f) => f.cfg === cfg && f.mode === 'before' && f.calls !== undefined);
    if (!after.length) continue;
    const dCalls = after.map((f) => { const b = byKey.get(`${f.cfg}|${f.effect}|${f.label}|before`); return b ? { effect: f.effect, label: f.label, d: f.calls - b.calls, after: f.calls, before: b.calls } : null; }).filter(Boolean);
    const dCover = after.map((f) => { const b = byKey.get(`${f.cfg}|${f.effect}|${f.label}|before`); return b ? { effect: f.effect, label: f.label, d: f.cover.coverage - b.cover.coverage, after: f.cover.coverage, before: b.cover.coverage } : null; }).filter(Boolean);
    const worst = (arr, k) => arr.reduce((m, x) => (!m || x[k] > m[k] ? x : m), null);
    budget.push({
      cfg,
      callsDeltaMax: worst(dCalls, 'd'), callsMaxAfter: worst(after, 'calls') && { effect: worst(after, 'calls').effect, label: worst(after, 'calls').label, calls: worst(after, 'calls').calls }, callsMaxBefore: worst(before, 'calls')?.calls,
      spriteQuadsMax: Math.max(...after.map((f) => f.sprites ?? 0)), fireQuadsMax: Math.max(0, ...after.map((f) => f.fireQuads ?? 0)), fireQuadsMaxBefore: Math.max(0, ...before.map((f) => f.fireQuads ?? 0)),
      vfxTexAfterMax: Math.max(...after.map((f) => f.tex.vfx)), vfxTexBeforeMax: Math.max(0, ...before.map((f) => f.tex.vfx)), vfxTexList: worst(after, 'calls')?.tex.list,
      coverDeltaMax: worst(dCover, 'd'), layersMaxAfter: Math.max(...after.map((f) => f.cover.maxLayers)), layersMaxBefore: Math.max(0, ...before.map((f) => f.cover.maxLayers)),
    });
  }
  report.budget = budget;
  for (const h of Object.values(heaviest)) { try { await writeHeat(h); } catch (e) { report.errors.push('heat: ' + e.message); } }
  report.heaviest = Object.values(heaviest).map(({ map, png, ...r }) => r);
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  await browser.close(); srv.close();
  console.log(JSON.stringify(budget, null, 1)); console.log(`errors ${report.errors.length}`);
}
