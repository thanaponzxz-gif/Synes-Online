// start-flow-audit.mjs: the way into the game, measured inside the page (owner 2026-12-04 start-flow brief, items 1, 3, 4, 6).
// Extends start-flow-shots.mjs: its times wrapped screenshots (a SwiftShader screenshot can take seconds), so here every time is an
// in-page mark (performance.now) and the pictures come from a separate pass.
//
//   node tools/qa/start-flow-audit.mjs <buildUrl> <outDir> <mode> [--orient landscape|portrait|both] [--runs N] [--throttle none|4g] [--cpu N] [--q offline]
//   modes: timing  cold + reopen times, long tasks, bytes per phase (no pictures)
//          film    screencast filmstrip of cold + reopen, frame brightness (black / blank frames), contact sheet
//          cost    menu idle cost, app switch in the menu and in play, pause menu -> resume, restart (loops, draws, reloads, GPU objects)
//          fail    load failures (blocked files) and what the player sees
//          layout  the real start card on small screens · flicker  blank frames vs the auto resolution step
//          still   one clean stage frame (HUD hidden) · same  seeded, tick-stepped canvas shots to compare two builds (tools/qa/pixeldiff.mjs)
// Phone emulation on a PC (SwiftShader, no GPU): numbers are for comparing builds, NOT phone numbers.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2);
const [base, out, mode = 'timing'] = args;
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const ORIENT = { landscape: [844, 390], portrait: [390, 844] };
const orients = opt('orient', 'both') === 'both' ? ['landscape', 'portrait'] : [opt('orient')];
const runs = +opt('runs', 3), throttle = opt('throttle', 'none'), cpu = +opt('cpu', 1), query = opt('q', 'offline');
const url = `${base.replace(/\/?$/, '/')}?${[query, /(^|&)hub=/.test(query) ? '' : 'hub=0'].filter(Boolean).join('&')}`; // (DES-050: the old start; the town's own times: tools/qa/hub-flow.mjs phase E)
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NET = { '4g': { offline: false, latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 } };

// ---------------------------------------------------------------- in-page instrumentation (runs before the game's own scripts)
function instrument() {
  const T = (window.__audit = { marks: {}, lt: [], btn: [], gl: { ctx: 0, draws: 0 }, frames: 0, cbs: 0, hist: {}, timers: 0, vis: [], audio: [] });
  const now = () => performance.now();
  const mark = (k) => { if (T.marks[k] === undefined) T.marks[k] = +now().toFixed(1); };
  T.mark = mark;
  try { performance.setResourceTimingBufferSize(4000); } catch { /* old browser */ }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) T.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch { /* no longtask API */ }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) T.marks[e.name] = +e.startTime.toFixed(1); }).observe({ type: 'paint', buffered: true }); } catch { /* no paint API */ }
  const raf = window.requestAnimationFrame.bind(window);
  let lastT = -1, per = 0;
  // callbacks per animation frame: 1 = one loop; 2+ in steady state = a second loop
  window.requestAnimationFrame = function (cb) {
    return raf(function (t) {
      if (t !== lastT) { if (lastT >= 0) T.hist[per] = (T.hist[per] || 0) + 1; lastT = t; per = 0; T.frames++; }
      per++; T.cbs++;
      try { return cb(t); } finally { const s = window.__synes; if (s && s.state === 'playing') mark('playing'); }
    });
  };
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) { const c = gc.call(this, type, ...a); if (c && /webgl/i.test(type) && !this.__auditGl) { this.__auditGl = 1; T.gl.ctx++; } return c; };
  for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (P) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const o = P.prototype[f]; if (!o) continue;
    P.prototype[f] = function (...a) { T.gl.draws++; if (T.marks.tap !== undefined && T.marks.firstDraw === undefined) T.marks.firstDraw = +now().toFixed(1); return o.apply(this, a); };
  }
  const si = window.setInterval; window.setInterval = function (...a) { T.timers++; return si.apply(this, a); };
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) { const W = class extends AC { constructor(...a) { super(...a); T.audio.push(this); } }; window.AudioContext = W; window.webkitAudioContext = W; }
  document.addEventListener('visibilitychange', () => T.vis.push([+now().toFixed(0), document.visibilityState]));
  addEventListener('pointerdown', (e) => { if (e.target?.closest?.('#btn-start')) mark('tapdown'); }, true);
  addEventListener('click', (e) => { if (e.target?.closest?.('#btn-start')) mark('tap'); }, true);
  let mo = null;
  const watch = () => {
    const b = document.querySelector('#btn-start'), s = document.querySelector('#start'), hud = document.querySelector('#hud');
    if (b) { const st = (b.disabled ? 'off:' : 'on:') + b.textContent.trim(); if (!T.btn.length || T.btn[T.btn.length - 1][1] !== st) T.btn.push([+now().toFixed(1), st]); }
    if (s && s.classList.contains('hidden')) mark('startHidden');
    if (hud && !hud.classList.contains('hidden')) mark('hudShown');
    if (document.querySelector('#pick-wrap:not(.hidden)')) mark('pickShown');
    const lb = document.querySelector('#load-bar'); if (lb && lb.style.width === '100%') mark('bar100');
    if (T.marks.playing !== undefined && now() - T.marks.playing > 3000 && mo) { mo.disconnect(); mo = null; } // stop watching once in play
  };
  const start = () => { mark('dcl'); watch(); mo = new MutationObserver(watch); mo.observe(document.documentElement, { subtree: true, attributes: true, childList: true, characterData: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  T.reset = () => { T.frames = 0; T.cbs = 0; T.hist = {}; T.gl.draws = 0; T.lt = []; T.t0 = now(); };
  T.snap = () => {
    const v = window.__synes?.view?.renderer?.info;
    return { ms: Math.round(now() - (T.t0 || 0)), frames: T.frames, cbs: T.cbs, hist: { ...T.hist }, draws: T.gl.draws, glctx: T.gl.ctx, intervals: T.timers, longtasks: T.lt.slice(),
      audio: T.audio.map((a) => a.state), vis: document.visibilityState, state: window.__synes?.state ?? 'menu', resources: performance.getEntriesByType('resource').length,
      gpu: v ? { calls: v.render.calls, tris: v.render.triangles, geometries: v.memory.geometries, textures: v.memory.textures, programs: v.programs?.length ?? null } : null,
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null };
  };
  T.resources = () => performance.getEntriesByType('resource').map((e) => ({ n: e.name.replace(location.origin, ''), s: Math.round(e.startTime), e: Math.round(e.responseEnd),
    tr: e.transferSize, enc: e.encodedBodySize, dec: e.decodedBodySize, i: e.initiatorType }));
}
const INIT = `(${instrument.toString()})();`;

async function newCtx(orient) {
  const [w, h] = ORIENT[orient];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(INIT);
  return ctx;
}
async function newPage(ctx) {
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  const cdp = await ctx.newCDPSession(page);
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (NET[throttle]) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', NET[throttle]); }
  return { page, cdp, errors };
}
// ready = the start button enabled with its start text (v1 'แตะเพื่อเริ่มผจญภัย', v2 'เริ่มผจญภัย'; not a loading / retry text)
const readyFn = () => { const b = document.querySelector('#btn-start'); return !!b && !b.disabled && /เริ่มผจญภัย/.test(b.textContent) && !/โหลด|ลองใหม่/.test(b.textContent) && !!document.querySelector('#pick-wrap:not(.hidden)'); };
const playingFn = () => window.__audit?.marks.playing !== undefined && window.__audit?.marks.firstDraw !== undefined;

function phases(m, btn, res) {
  const ready = [...btn].reverse().find(([t, s]) => s.startsWith('on:') && (m.tap === undefined || t < m.tap))?.[0] ?? null;
  const cut = [['beforeReady', 0, ready ?? Infinity], ['menuIdle', ready ?? Infinity, m.tap ?? Infinity], ['tapToPlay', m.tap ?? Infinity, m.playing ?? Infinity], ['play5s', m.playing ?? Infinity, (m.playing ?? Infinity) + 5000]];
  const ph = {};
  for (const [k, a, b] of cut) {
    const r = res.filter((x) => x.s >= a && x.s < b);
    ph[k] = { files: r.length, wireKB: Math.round(r.reduce((s, x) => s + x.tr, 0) / 1024), decodedKB: Math.round(r.reduce((s, x) => s + x.dec, 0) / 1024), cached: r.filter((x) => x.tr === 0).length,
      glb: r.filter((x) => /\.(glb|gltf)$/.test(x.n)).length, js: r.filter((x) => /\.js$/.test(x.n)).length, img: r.filter((x) => /\.(png|webp|jpg)$/.test(x.n)).length };
  }
  return { ready, ph };
}
const ltSum = (lt, a, b) => { const r = lt.filter(([s]) => s >= a && s < b); return { n: r.length, ms: r.reduce((s, [, d]) => s + d, 0), max: r.reduce((s, [, d]) => Math.max(s, d), 0) }; };

/** one open of the link: wait until the start button is final, idle 1 s, tap, wait until the first played frame + 3 s */
async function openOnce(page, label, { tapDelay = 1000 } = {}) {
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(readyFn, null, { timeout: 240000, polling: 50 });
  await sleep(tapDelay);
  await page.tap('#btn-start');
  await page.waitForFunction(playingFn, null, { timeout: 240000, polling: 50 });
  await sleep(3000);
  const r = await page.evaluate(() => ({ m: window.__audit.marks, btn: window.__audit.btn, lt: window.__audit.lt, res: window.__audit.resources(), perf: { ...window.__synes.perf }, origin: performance.timeOrigin,
    nav: (() => { const n = performance.getEntriesByType('navigation')[0]; return n ? { tr: n.transferSize, resp: Math.round(n.responseEnd), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) } : null; })() }));
  const { ready, ph } = phases(r.m, r.btn, r.res);
  const m = r.m;
  return { label, url, marks: m, btn: r.btn, readyFinal: ready, nav: r.nav, phases: ph,
    derived: { // ms, all in the page's own clock
      firstPaint: m['first-contentful-paint'] ?? m['first-paint'] ?? null, pickShown: m.pickShown ?? null, readyFinal: ready,
      tapToStartHidden: m.startHidden - m.tap, tapToHud: m.hudShown - m.tap, tapToFirstDraw: m.firstDraw - m.tap, tapToPlaying: m.playing - m.tap,
      hudVisibleButDead: m.playing - m.hudShown, // the buttons show, presses do nothing
      hudOverEmptyCanvas: m.firstDraw - m.hudShown, // the buttons show over a blank picture
      longTasksBeforeReady: ltSum(r.lt, 0, ready ?? 1e9), longTasksTapToPlay: ltSum(r.lt, m.tap, m.playing), longTasksFirst3sPlay: ltSum(r.lt, m.playing, m.playing + 3000) },
    gamePerf: r.perf };
}

// ---------------------------------------------------------------- modes
async function modeTiming() {
  const all = [];
  for (const orient of orients) for (let i = 1; i <= runs; i++) {
    const ctx = await newCtx(orient); const { page, errors } = await newPage(ctx);
    const cold = await openOnce(page, `${orient} cold #${i}`);
    const warm = await openOnce(page, `${orient} reopen #${i}`);
    all.push({ orient, run: i, cold, warm, errors: errors.slice(0, 20) });
    console.log(orient, i, 'cold ready', cold.readyFinal, 'tap->play', cold.derived.tapToPlaying, '| reopen ready', warm.readyFinal, 'tap->play', warm.derived.tapToPlaying);
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, `timing-${throttle}-cpu${cpu}.json`), JSON.stringify(all, null, 1));
}

async function lumaOf(evalPage, b64) {
  return evalPage.evaluate(async (b) => {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b; await img.decode();
    const W = 96, H = Math.max(1, Math.round((96 * img.height) / img.width));
    const c = new OffscreenCanvas(W, H), g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    const stat = (x0, y0, x1, y1) => { let s = 0, s2 = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4, l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; s += l; s2 += l * l; n++; } const m = s / n; return [+m.toFixed(1), +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(1)]; };
    const all = stat(0, 0, W, H), mid = stat(Math.round(W * 0.3), Math.round(H * 0.3), Math.round(W * 0.7), Math.round(H * 0.7));
    return { w: img.width, h: img.height, mean: all[0], sd: all[1], midMean: mid[0], midSd: mid[1] };
  }, b64);
}

async function modeFilm() {
  const report = [];
  const evalCtx = await browser.newContext(); const evalPage = await evalCtx.newPage(); await evalPage.goto('about:blank');
  for (const orient of orients) {
    const ctx = await newCtx(orient); const { page, cdp, errors } = await newPage(ctx);
    for (const kind of ['cold', 'reopen']) {
      const frames = [];
      const onFrame = async (f) => { frames.push({ ts: f.metadata.timestamp * 1000, data: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch { /* closed */ } };
      cdp.on('Page.screencastFrame', onFrame);
      const [w, h] = ORIENT[orient];
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: w * 2, maxHeight: h * 2, everyNthFrame: 1 });
      const r = await openOnce(page, `${orient} ${kind}`);
      await cdp.send('Page.stopScreencast'); cdp.off('Page.screencastFrame', onFrame);
      // frame times in the page clock
      const origin = await page.evaluate(() => performance.timeOrigin);
      const fr = frames.map((f) => ({ ...f, t: Math.round(f.ts - origin) }));
      const dir = path.join(out, `film-${orient}-${kind}`); fs.mkdirSync(dir, { recursive: true });
      const rows = [];
      for (let i = 0; i < fr.length; i++) {
        const L = await lumaOf(evalPage, fr[i].data);
        const dur = i + 1 < fr.length ? fr[i + 1].t - fr[i].t : null;
        rows.push({ i, t: fr[i].t, dur, ...L, dark: L.mean < 25, flat: L.midSd < 6 });
      }
      // key frames: the first frame at or after each mark, plus every dark / flat frame after the tap
      const m = r.marks, keys = [['dcl', m.dcl], ['first paint', m['first-contentful-paint'] ?? m['first-paint']], ['picker shows', m.pickShown], ['ready', r.readyFinal], ['tap', m.tap],
        ['tap+100ms', m.tap + 100], ['card hidden', m.startHidden], ['first 3D draw', m.firstDraw], ['playing', m.playing], ['playing+1s', m.playing + 1000], ['playing+2.5s', m.playing + 2500]];
      const pick = new Map();
      for (const [lbl, t] of keys) { if (t == null || Number.isNaN(t)) continue; const f = rows.find((x) => x.t >= t) ?? rows[rows.length - 1]; if (f) pick.set(f.i, [...(pick.get(f.i) ?? []), lbl]); }
      for (const x of rows) if (x.t >= (m.tap ?? 1e9) && x.t <= (m.playing ?? 0) + 500 && (x.dark || x.flat) && !pick.has(x.i)) pick.set(x.i, [x.dark ? 'dark' : 'blank']);
      const keyFrames = [...pick.entries()].sort((a, b) => a[0] - b[0]).map(([i, lbls]) => {
        const f = fr[i], name = `${String(i).padStart(4, '0')}_${f.t}ms.jpg`; fs.writeFileSync(path.join(dir, name), Buffer.from(f.data, 'base64'));
        return { i, file: path.join(path.basename(dir), name), t: f.t, labels: lbls, mean: rows[i].mean, midSd: rows[i].midSd, dark: rows[i].dark, flat: rows[i].flat };
      });
      const badAfterTap = rows.filter((x) => x.t >= (m.tap ?? 1e9) && x.t < (m.playing ?? 0) && (x.dark || x.flat));
      report.push({ orient, kind, marks: m, readyFinal: r.readyFinal, derived: r.derived, frames: rows.length, keyFrames,
        darkOrBlankAfterTap: { frames: badAfterTap.length, ms: badAfterTap.reduce((s, x) => s + (x.dur ?? 0), 0), list: badAfterTap.map((x) => [x.t, x.dur, x.mean, x.midSd]) },
        luma: rows.map((x) => [x.t, x.mean, x.midSd]) });
      console.log(orient, kind, 'frames', rows.length, 'dark/blank after tap', badAfterTap.length);
      // contact sheet
      const cells = keyFrames.map((k) => `<figure><img src="data:image/jpeg;base64,${fr[k.i].data}"><figcaption>${(k.t / 1000).toFixed(2)} s · ${k.labels.join(' / ')}${k.dark ? ' · DARK' : ''}${k.flat ? ' · BLANK' : ''}</figcaption></figure>`).join('');
      const cols = orient === 'landscape' ? 4 : 6;
      const html = `<html><body style="margin:0;background:#111;color:#eee;font:13px system-ui"><h3 style="margin:8px 10px">${orient} · ${kind} · in-page clock (ms from navigation)</h3><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;padding:6px">${cells}</div><style>figure{margin:0}img{width:100%;display:block;border:1px solid #333}figcaption{padding:2px 0 6px}</style></body></html>`;
      const sheetPage = await evalCtx.newPage(); await sheetPage.setViewportSize({ width: 1600, height: 900 }); await sheetPage.setContent(html); await sheetPage.waitForTimeout(300);
      await sheetPage.screenshot({ path: path.join(out, `sheet-${orient}-${kind}.png`), fullPage: true }); await sheetPage.close();
    }
    report.push({ orient, errors: errors.slice(0, 20) });
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, 'film.json'), JSON.stringify(report, null, 1));
  await evalCtx.close();
}

async function modeCost() {
  const res = {};
  for (const orient of orients) {
    const ctx = await newCtx(orient); const { page, cdp, errors } = await newPage(ctx);
    const steps = []; const step = async (name, extra = {}) => { const s = await page.evaluate(() => window.__audit.snap()); steps.push({ name, ...s, ...extra }); console.log(orient, name, JSON.stringify({ frames: s.frames, hist: s.hist, draws: s.draws, state: s.state, vis: s.vis, res: s.resources, gpu: s.gpu })); return s; };
    const window_ = async (name, ms, extra) => { await page.evaluate(() => window.__audit.reset()); await sleep(ms); return step(name, extra); };
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(readyFn, null, { timeout: 240000, polling: 50 }); await sleep(1500);
    const menuRes = await page.evaluate(() => window.__audit.resources());
    fs.writeFileSync(path.join(out, `cost-${orient}-loaded-before-tap.json`), JSON.stringify(menuRes, null, 1));
    await window_('menu idle 3 s', 3000);
    await page.screenshot({ path: path.join(out, `cost-${orient}-1-menu.png`) });
    // app switch: a headless tab is never really hidden (another tab in front left visibilityState 'visible'), so the switch is
    // emulated: document.hidden + visibilitychange (the game's own handlers run). Headless keeps rAF running (a CDP freeze did not stop
    // it either), so 'frames while hidden' here is NOT what a phone does: a hidden page gets no rAF in browsers. pagehide is left out:
    // pagehide(persisted) makes crabBoss/hymarFx/mageGrandFx/rockBurstFx dispose their assets (a bfcache case, tested separately)
    const hide = async () => {
      await page.evaluate(() => { const T = window.__audit; T.preHide = { frames: T.frames, draws: T.gl.draws, res: performance.getEntriesByType('resource').length };
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
        T.atHide = { state: window.__synes?.state ?? 'menu', audio: T.audio.map((a) => a.state) }; });
      await sleep(150); // let the handlers' promises (audio suspend) settle before the freeze
      await page.evaluate(() => { window.__audit.afterHide = { state: window.__synes?.state ?? 'menu', audio: window.__audit.audio.map((a) => a.state) }; });
    };
    const show = async () => {
      return page.evaluate(() => { const T = window.__audit, during = { frames: T.frames - T.preHide.frames, draws: T.gl.draws - T.preHide.draws };
        delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));
        return { duringHidden: during, atHide: T.atHide, afterHide: T.afterHide }; });
    };
    await page.evaluate(() => window.__audit.reset());
    await hide(); await sleep(3000); const mh = await show();
    await step('menu hidden 3 s (emulated app switch)', mh);
    await sleep(1000);
    await window_('menu back 3 s', 3000);
    // play
    await page.tap('#btn-start');
    await page.waitForFunction(playingFn, null, { timeout: 240000, polling: 50 }); await sleep(3000);
    await window_('play 3 s', 3000);
    // app switch during play
    await page.evaluate(() => window.__audit.reset());
    await hide(); await sleep(3000); const ph = await show();
    await step('play hidden 3 s (emulated app switch)', ph);
    await sleep(800);
    await page.screenshot({ path: path.join(out, `cost-${orient}-2-back-from-app-switch.png`) });
    const resumeShown = await page.evaluate(() => getComputedStyle(document.querySelector('#resume-tap')).display !== 'none' && document.querySelector('#resume-tap').classList.contains('show'));
    await step('back from app switch (before tap)', { resumeTapShown: resumeShown });
    if (resumeShown) { const t0 = Date.now(); await page.tap('#btn-resume2'); await page.waitForFunction(() => window.__synes.state === 'playing', null, { timeout: 30000, polling: 20 }); steps.push({ name: 'resume tap -> playing (wall ms, includes tool)', ms: Date.now() - t0 }); }
    await sleep(1500);
    await window_('play after return 3 s', 3000);
    // pause menu, then resume
    await page.tap('#btn-pause'); await sleep(1500);
    await window_('pause menu open 3 s', 3000);
    await page.screenshot({ path: path.join(out, `cost-${orient}-3-pause-menu.png`) });
    await page.tap('#btn-resume'); await sleep(1500);
    await window_('play after pause menu 3 s', 3000);
    // restart from the pause menu
    const resBefore = await page.evaluate(() => performance.getEntriesByType('resource').length);
    await page.tap('#btn-pause'); await sleep(800);
    await page.evaluate(() => { window.__audit.marks.restartTap = performance.now(); });
    await page.tap('#btn-restart');
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world?.tick > 3, null, { timeout: 120000, polling: 20 });
    const restartMs = await page.evaluate(() => Math.round(performance.now() - window.__audit.marks.restartTap));
    await sleep(2000);
    await window_('play after restart 3 s', 3000, { restartTapToPlayingMs: restartMs, newFilesOnRestart: (await page.evaluate(() => window.__audit.resources())).slice(resBefore).map((x) => x.n) });
    res[orient] = { steps, errors: errors.slice(0, 20) };
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, 'cost.json'), JSON.stringify(res, null, 1));
}

async function modeFail() {
  const cases = [
    ['kit-glb', '**/assets/models/synes_kit.glb', 'the main scene kit file fails'],
    ['hero-glb', '**/assets/models/kaykit/adv/**', 'the character model files fail'],
    ['lazy-js', /\/assets\/kaykit-[^/]+\.js$/, 'one code chunk (character picker) fails'],
    ['monsters-after-tap', '**/assets/models/monlib/**', 'the monster models fail (they load after the tap)'],
    ['all-assets', '**/assets/**', 'the connection drops right after the page (no files at all)'],
  ];
  const res = [];
  const orient = orients[0];
  for (const [id, pat, what] of cases) {
    const ctx = await newCtx(orient); const { page, errors } = await newPage(ctx);
    let blocked = 0; await page.route(pat, (r) => { blocked++; return r.abort('failed'); });
    await page.goto(url, { waitUntil: 'commit' });
    let ready = true; try { await page.waitForFunction(readyFn, null, { timeout: 20000, polling: 100 }); } catch { ready = false; }
    const seen1 = await page.evaluate(() => ({ btn: document.querySelector('#btn-start')?.textContent.trim(), disabled: document.querySelector('#btn-start')?.disabled, card: document.querySelector('#start .card')?.innerText.slice(0, 400), bar: document.querySelector('#load-bar')?.style.width }));
    await page.screenshot({ path: path.join(out, `fail-${id}-1.png`) });
    let after = null;
    if (ready) {
      await page.tap('#btn-start');
      let playing = true; try { await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 25000, polling: 100 }); } catch { playing = false; }
      await sleep(2500);
      after = { playing, btn: await page.evaluate(() => document.querySelector('#btn-start')?.textContent.trim()), startHidden: await page.evaluate(() => document.querySelector('#start').classList.contains('hidden')), draws: await page.evaluate(() => window.__audit.gl.draws) };
      await page.screenshot({ path: path.join(out, `fail-${id}-2-after-tap.png`) });
    }
    // not ready: look again after 32 s (the 30 s stall notice / the page watchdog when no code arrived)
    let seen2 = null;
    if (!ready) { await sleep(12500); seen2 = await page.evaluate(() => ({ btn: document.querySelector('#btn-start')?.textContent.trim(), disabled: document.querySelector('#btn-start')?.disabled })); await page.screenshot({ path: path.join(out, `fail-${id}-3-at-32s.png`) }); }
    res.push({ id, what, blockedRequests: blocked, readyWithin20s: ready, seen: seen1, seenAt32s: seen2, afterTap: after, retryButton: /ลองใหม่|retry/i.test((seen1.card ?? '') + (seen2?.btn ?? '')), errors: errors.slice(0, 8) });
    console.log(id, 'ready', ready, 'btn', seen1.btn, 'at32s', JSON.stringify(seen2), 'afterTap', JSON.stringify(after));
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, 'fail.json'), JSON.stringify(res, null, 1));
}

/** the real start card on small screens: smallest text, start button size / place, whether it needs scrolling */
async function modeLayout() {
  const sizes = [[844, 390], [667, 375], [640, 360], [390, 844], [360, 800], [375, 667]];
  const res = [];
  for (const [w, h] of sizes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(readyFn, null, { timeout: 240000, polling: 100 }); await sleep(500);
    const r = await page.evaluate(() => {
      const vis = (el) => { const s = getComputedStyle(el), b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
      const texts = [];
      for (const el of document.querySelectorAll('#start *')) {
        if (!vis(el)) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
        texts.push({ sel: el.id ? '#' + el.id : el.className ? '.' + String(el.className).split(' ')[0] : el.tagName.toLowerCase(), px: parseFloat(getComputedStyle(el).fontSize), text: el.textContent.trim().slice(0, 30) });
      }
      const btn = document.querySelector('#btn-start').getBoundingClientRect(), st = document.querySelector('#start');
      const picks = [...document.querySelectorAll('#pick button')].map((b) => b.getBoundingClientRect()).map((b) => ({ w: Math.round(b.width), h: Math.round(b.height) }));
      return { minText: texts.reduce((m, t) => Math.min(m, t.px), 99), small: texts.filter((t) => t.px < 13), btn: { x: Math.round(btn.x), y: Math.round(btn.y), w: Math.round(btn.width), h: Math.round(btn.height), bottomInView: btn.bottom <= innerHeight },
        needsScroll: st.scrollHeight > st.clientHeight + 1, cardHeight: Math.round(document.querySelector('#start .card').getBoundingClientRect().height), vh: innerHeight, pickMinH: Math.min(...picks.map((p) => p.h)) };
    });
    await page.screenshot({ path: path.join(out, `layout-${w}x${h}.png`) });
    res.push({ size: `${w}x${h}`, ...r }); console.log(w, h, JSON.stringify({ minText: r.minText, btn: r.btn, needsScroll: r.needsScroll }));
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, 'layout.json'), JSON.stringify(res, null, 1));
}

/** one clean frame of stage 1 (HUD hidden) per orientation: a stand-in background for start-screen mockups, not new art */
async function modeStill() {
  for (const orient of orients) {
    const ctx = await newCtx(orient); const { page } = await newPage(ctx);
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(readyFn, null, { timeout: 240000, polling: 100 }); await sleep(500);
    await page.tap('#btn-start');
    await page.waitForFunction(() => window.__synes?.perf?.firstPlayFrameMs > 0, null, { timeout: 240000, polling: 50 }); await sleep(3500);
    await page.addStyleTag({ content: '#hud,#btn-bag,#loot-toast,#objective,#hint,#banner,#floaters,.overlay{visibility:hidden!important}' });
    await sleep(400);
    await page.screenshot({ path: path.join(out, `scene-${orient}.png`) });
    console.log('still', orient); await ctx.close();
  }
}

/** blank frames after play starts vs the auto-resolution step (view.setPixelRatio resizes = clears the canvas after the frame was drawn) */
async function modeFlicker() {
  const res = [];
  const evalCtx = await browser.newContext(); const evalPage = await evalCtx.newPage(); await evalPage.goto('about:blank');
  for (const orient of orients) for (const extra of ['', 'manual-low']) {
    const ctx = await newCtx(orient);
    // control: the player picked "ต่ำ" in the pause menu (saved choice) = no auto-resolution steps
    if (extra) await ctx.addInitScript(() => { try { localStorage.setItem('synes.quality', 'low'); } catch { /* blocked */ } });
    const { page, cdp } = await newPage(ctx);
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(readyFn, null, { timeout: 240000, polling: 100 }); await sleep(500);
    await page.tap('#btn-start');
    await page.waitForFunction(() => window.__synes?.perf?.firstPlayFrameMs > 0, null, { timeout: 240000, polling: 20 });
    await page.evaluate(() => { const v = window.__synes.view, o = v.setPixelRatio.bind(v); window.__audit.pr = []; v.setPixelRatio = (r) => { window.__audit.pr.push([Math.round(performance.now()), r]); return o(r); }; });
    const frames = []; const onFrame = async (f) => { frames.push({ ts: f.metadata.timestamp * 1000, data: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch { /* closed */ } };
    cdp.on('Page.screencastFrame', onFrame);
    const [w, h] = ORIENT[orient];
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 50, maxWidth: w, maxHeight: h, everyNthFrame: 1 });
    await sleep(9000);
    await cdp.send('Page.stopScreencast'); cdp.off('Page.screencastFrame', onFrame);
    const info = await page.evaluate(() => ({ origin: performance.timeOrigin, pr: window.__audit.pr, first: window.__synes.perf.firstPlayFrameMs, ratio: window.__synes.view.pixelRatio }));
    const rows = [];
    for (const f of frames) { const L = await lumaOf(evalPage, f.data); rows.push({ t: Math.round(f.ts - info.origin), mean: L.mean, midSd: L.midSd }); }
    const blanks = rows.filter((x) => x.midSd < 6).map((x) => x.t);
    const near = blanks.map((t) => info.pr.some(([p]) => Math.abs(p - t) < 120));
    res.push({ orient, query: extra || '(auto quality)', firstFrame: Math.round(info.first), ratioNow: info.ratio, setPixelRatioCalls: info.pr, frames: rows.length, blankFrames: blanks, blankWithin120msOfRatioChange: near });
    console.log(orient, extra || 'auto', 'ratio calls', JSON.stringify(info.pr), 'blank', JSON.stringify(blanks), 'near', JSON.stringify(near));
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, 'flicker.json'), JSON.stringify(res, null, 1));
  await evalCtx.close();
}

/** the same picture before / after a change: renderer Math.random seeded, sim frozen (?qafreeze) and stepped by ticks, the 3D canvas only
 *  (the HUD is DOM with real-time CSS fades). Compare two outDirs with tools/qa/pixeldiff.mjs. Scenes: stage 1 camp, stage 1 boss, stage 2 */
async function modeSame() {
  const scenes = [['camp', ''], ['boss', '&start=boss'], ['frost', '&stage=2']];
  for (const orient of orients) for (const [name, extra] of scenes) {
    const ctx = await newCtx(orient);
    await ctx.addInitScript(() => { let a = 12345; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
    const page = await ctx.newPage();
    await page.goto(`${base.replace(/\/?$/, '/')}?offline&seed=1&autostart&qafreeze&party=0&player=knight${extra}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 240000, polling: 100 });
    await page.evaluate(() => window.__synesQA.stepTicks(0)); await sleep(300);
    for (const [k, n] of [['a', 30], ['b', 90]]) {
      await page.evaluate((m) => { for (let i = 0; i < m; i++) window.__synesQA.stepTicks(1, false); window.__synesQA.stepTicks(0); }, n);
      await sleep(250);
      await page.locator('canvas').first().screenshot({ path: path.join(out, `${orient}-${name}-${k}.png`) });
    }
    console.log('same', orient, name); await ctx.close();
  }
}

try {
  if (mode === 'same') await modeSame(); else if (mode === 'flicker') await modeFlicker(); else if (mode === 'still') await modeStill(); else if (mode === 'layout') await modeLayout(); else if (mode === 'timing') await modeTiming(); else if (mode === 'film') await modeFilm(); else if (mode === 'cost') await modeCost(); else if (mode === 'fail') await modeFail();
  else throw new Error('mode? timing | film | cost | fail');
} finally { await browser.close(); }
