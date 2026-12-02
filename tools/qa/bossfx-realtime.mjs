// W2-G round 2 / BP4 + BP8: REAL-TIME boss fight (no qafreeze, no stepping: the game's own loop at the browser's frame rate), recorded as a
// Playwright video, with a timeline of what happened when: sim events, the sync hooks (window event `synes-bossfx-hook` AND the hooks
// object), the frame the boss model hid, the frame the result card got `.show`, and rAF frame pacing. The fight is driven the same way as
// bossfx-shots.mjs (QA state edits only: HP 99999, stand behind the pillar for a stun, boss HP 500 for phase 2, HP 1 for the last hit).
// Usage: node tools/qa/bossfx-realtime.mjs <base> <outDir> <tier> <gpu|sw> <on|off> [w=844] [h=390] [tag=]
// Video has no sound (sound + video together: tools/qa/av-record.mjs from the audio lane). Video-relative time = timeline `t` (s since page
// creation, +- about 0.3 s: the page starts recording slightly before the first script line).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5305', out = 'tools/qa/out/bossfx-rt', tier = 'medium', dev = 'gpu', mode = 'on', wArg = '844', hArg = '390', tag = ''] = process.argv.slice(2);
const W = +wArg, H = +hArg, ON = mode === 'on';
fs.mkdirSync(out, { recursive: true });
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: dev === 'gpu' ? ['--ignore-gpu-blocklist', '--enable-precise-memory-info'] : LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const vdir = path.join(out, `_v_${tier}_${dev}_${mode}${tag}`);
// No ffmpeg on this PC (Playwright recordVideo needs it and nothing may be downloaded): the page is captured with the DevTools screencast
// (JPEG frames of the whole page, HUD included, with their timestamps) and replayed in real time into a MediaRecorder to make the webm.
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); page.setDefaultTimeout(240000);
const t0 = Date.now();
const framesDir = path.join(vdir, 'frames'); fs.mkdirSync(framesDir, { recursive: true });
const cdp = await ctx.newCDPSession(page); const shots = []; let nShot = 0;
cdp.on('Page.screencastFrame', (e) => { const n = ++nShot; fs.writeFileSync(path.join(framesDir, 'f' + String(n).padStart(5, '0') + '.jpg'), Buffer.from(e.data, 'base64')); shots.push({ n, ts: e.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(() => {
  window.__tl = []; window.__frames = []; window.__t0 = performance.now();
  const mark = (k, extra) => window.__tl.push({ t: +((performance.now() - window.__t0) / 1000).toFixed(3), k, ...extra });
  window.__mark = mark;
  window.addEventListener('synes-bossfx-hook', (e) => mark('hook-event', e.detail));
  let last = performance.now(); const loop = (n) => { window.__frames.push(+(n - last).toFixed(1)); last = n; if (window.__frames.length > 20000) window.__frames.shift(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
await page.goto(`${base}/?offline&seed=11&start=boss&q=${tier}&autostart${ON ? '&bossfx=v2' : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__synes?.world && window.__synes.state === 'playing', null, { timeout: 120000 });
const info = await page.evaluate(() => {
  const S = window.__synes, w = S.world; let renderer = 'n/a';
  try { const gl = S.view.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); renderer = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'masked'; } catch (e) { renderer = 'err'; }
  // timeline taps: sim events (with the sim tick), boss visibility, result card
  const orig = S.view.onEvents.bind(S.view);
  S.view.onEvents = (evs, ww) => { for (const e of evs) if (['boss-start', 'boss-phase', 'stun', 'victory', 'pillar-break', 'death'].includes(e.t) && (e.t !== 'stun' || e.id === ww.boss.id) && (e.t !== 'death' || e.id === ww.boss.id)) window.__mark('sim-' + e.t, { tick: ww.tick }); return orig(evs, ww); };
  const fx = window.__synesBossFx;
  if (fx) for (const h of ['onIntroStart', 'onIntroPeak', 'onPhaseShift', 'onStunStart', 'onVictoryStart', 'onVictoryPeak']) fx.hooks[h] = () => window.__mark('hook-cb', { hook: h });
  let bossHid = false, cardShown = false, cardOp = false;
  const poll = () => {
    const root = S.view.actorNode(w.boss.id)?.parent; const dead = !w.boss.alive;
    if (dead && root && !root.visible && !bossHid) { bossHid = true; window.__mark('boss-model-hidden', {}); }
    const v = document.getElementById('victory'); if (v && v.classList.contains('show') && !cardShown) { cardShown = true; window.__mark('result-card-show', {}); }
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
  window.__drive = null; // per-frame QA edits
  const drive = () => { if (window.__drive) window.__drive(w); requestAnimationFrame(drive); }; requestAnimationFrame(drive);
  return { renderer, ua: navigator.userAgent.slice(0, 60), fx: !!fx };
});
const set = (src) => page.evaluate((s) => { window.__drive = new Function('w', s); }, src);
const until = (pred, ms, what) => page.waitForFunction(`(${pred})(window.__synes.world)`, null, { timeout: ms, polling: 50 }).catch((e) => { console.log('timeout waiting for', what); throw e; });
const T = () => page.evaluate(() => +((performance.now() - window.__t0) / 1000).toFixed(3));
const marks = {};
const hpFix = 'w.player.hp = w.player.maxHp = 99999;';
// intro
await set(`${hpFix} if (!w.bossStarted) { w.player.x = -2; w.player.z = -70; }`);
await until('(w) => w.bossStarted', 30000, 'boss start');
await set(hpFix); // let the intro run for real
await page.waitForTimeout(3500);
// lure a charge into the near-right pillar, stun
await set(`${hpFix} w.player.x = 5.4; w.player.z = -68.7; w.player.fx = -0.6; w.player.fz = -0.8;`);
await until('(w) => w.boss.state === "stunned"', 60000, 'stun');
marks.stunSeen = await T();
await page.evaluate(() => { window.__synes.world.boss.hp = 500; });
await page.waitForTimeout(1800);
await set(hpFix);
await until('(w) => w.phase === 2', 40000, 'phase 2');
await page.waitForTimeout(4500); // roar + shift, then a few seconds of phase 2 (violet environment)
// victory: boss HP 1, stand in front of it and attack
await page.evaluate(() => { window.__synes.world.boss.hp = 1; });
await set(`${hpFix} const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; if (!window.__j || performance.now() - window.__j > 260) { window.__j = performance.now(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })); }`);
await until('(w) => w.finished', 40000, 'victory');
await set('');
await page.waitForTimeout(5500); // result card + whatever stays after it (BP5)
const data = await page.evaluate(() => {
  const f = window.__frames.slice(5), s = [...f].sort((a, b) => a - b), pct = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { tl: window.__tl, frames: { n: f.length, medianMs: pct(0.5), p95Ms: pct(0.95), p99Ms: pct(0.99), maxMs: s[s.length - 1], fpsMedian: +(1000 / pct(0.5)).toFixed(1) }, fired: window.__synesBossFx?.fired ?? null, w: window.__synes.world.finished };
});
const shot = path.join(out, `E_final_${tier}_${dev}_${mode}${tag}.png`); await page.screenshot({ path: shot });
const timeOrigin = await page.evaluate(() => performance.timeOrigin + window.__t0); // epoch ms of the timeline's t = 0
await cdp.send('Page.stopScreencast').catch(() => {}); await ctx.close();
const dest = path.join(out, `E_realtime_${W}x${H}_${tier}_${dev}_${mode}${tag}.webm`);
const vinfo = await assemble(framesDir, shots, W, H, dest, timeOrigin);
fs.rmSync(vdir, { recursive: true, force: true });
// derived numbers
const tl = data.tl, at = (k, f = (x) => true) => tl.find((x) => x.k === k && f(x))?.t;
const d = {
  video: path.basename(dest), videoInfo: vinfo, renderer: info.renderer, tier, dev, mode, viewport: `${W}x${H}`, fx: info.fx, frames: data.frames, video: path.basename(dest), marks,
  intro: { sim: at('sim-boss-start'), peakHookEvent: at('hook-event', (x) => x.hook === 'onIntroPeak'), startHookEvent: at('hook-event', (x) => x.hook === 'onIntroStart') },
  victory: { sim: at('sim-victory'), startHook: at('hook-event', (x) => x.hook === 'onVictoryStart'), peakHook: at('hook-event', (x) => x.hook === 'onVictoryPeak'), bossHidden: at('boss-model-hidden'), resultCard: at('result-card-show') },
  phase: { sim: at('sim-boss-phase'), hook: at('hook-event', (x) => x.hook === 'onPhaseShift') },
  stun: { sim: at('sim-stun'), hook: at('hook-event', (x) => x.hook === 'onStunStart') },
};
const dlt = (a, b) => (a === undefined || b === undefined ? null : +(b - a).toFixed(3));
d.derived = {
  introPeakAfterStart_s: dlt(d.intro.startHookEvent, d.intro.peakHookEvent), victoryPeakAfterVictory_s: dlt(d.victory.startHook, d.victory.peakHook),
  bossHiddenAfterVictory_s: dlt(d.victory.sim, d.victory.bossHidden), resultCardAfterVictory_s: dlt(d.victory.sim, d.victory.resultCard),
  hookEventVsCallbackSame: tl.filter((x) => x.k === 'hook-cb').map((x) => x.hook).join() === tl.filter((x) => x.k === 'hook-event').filter((x) => x.hook !== 'onIntroStart' || true).map((x) => x.hook).join(),
  hookEvents: tl.filter((x) => x.k === 'hook-event').map((x) => [x.hook, x.t, x.t_ ?? null]), hookCallbacks: tl.filter((x) => x.k === 'hook-cb').map((x) => [x.hook, x.t]),
};
d.timeline = tl; d.fired = data.fired; d.wallSec = (Date.now() - t0) / 1000;
fs.writeFileSync(path.join(out, `E_realtime_${W}x${H}_${tier}_${dev}_${mode}${tag}.json`), JSON.stringify(d, null, 1));
console.log(JSON.stringify({ renderer: d.renderer, frames: d.frames, intro: d.intro, victory: d.victory, derived: { ...d.derived, hookEvents: undefined, hookCallbacks: undefined } }));
await browser.close();

/** replay the saved JPEG frames in real time into a canvas + MediaRecorder (in a throw-away page) and save the webm. Video time 0 = the first frame;
 *  the timeline's `t` maps to video time  t - videoT0  (returned as videoT0, seconds). */
async function assemble(dir, shots, W, H, dest, timelineEpochMs) {
  if (!shots.length) return { error: 'no frames' };
  const files = shots.map((x) => 'f' + String(x.n).padStart(5, '0') + '.jpg'), ts0 = shots[0].ts;
  fs.writeFileSync(path.join(dir, 'frames.js'), 'window.FR = ' + JSON.stringify(shots.map((x, i) => ({ f: files[i], t: +(x.ts - ts0).toFixed(4) }))) + ';');
  fs.writeFileSync(path.join(dir, 'assemble.html'), '<!doctype html><meta charset="utf-8"><body style="margin:0"><canvas id="c" width="' + W + '" height="' + H + '"></canvas><script src="frames.js"></script>');
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
  const pg = await b.newPage({ viewport: { width: W, height: H } }); pg.setDefaultTimeout(600000);
  await pg.goto('file:///' + path.resolve(dir, 'assemble.html').split(path.sep).join('/'));
  const info = await pg.evaluate(async () => {
    const cv = document.getElementById('c'), g = cv.getContext('2d'), mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 5000000 }), chunks = []; mr.ondataavailable = (e) => e.data.size && chunks.push(e.data); mr.start(500);
    const imgs = []; const load = (f) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = f; });
    for (const fr of window.FR) imgs.push(await load(fr.f));
    const t0 = performance.now(); let k = 0;
    await new Promise((done) => { const tick = () => { const now = (performance.now() - t0) / 1000; while (k < imgs.length && window.FR[k].t <= now) { if (imgs[k]) g.drawImage(imgs[k], 0, 0); k++; } if (k >= imgs.length) { setTimeout(done, 400); return; } requestAnimationFrame(tick); }; tick(); });
    await new Promise((r) => { mr.onstop = r; mr.stop(); });
    const blob = new Blob(chunks, { type: 'video/webm' }); window.__blob = blob;
    return { mime, bytes: blob.size, frames: window.FR.length, seconds: window.FR[window.FR.length - 1].t };
  });
  const fd = fs.openSync(dest, 'w'); let off = 0;
  while (off < info.bytes) { const n = Math.min(3000000, info.bytes - off); const b64 = await pg.evaluate(async ([i, n]) => { const u = new Uint8Array(await window.__blob.slice(i, i + n).arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 0x8000) s += String.fromCharCode(...u.subarray(k, k + 0x8000)); return btoa(s); }, [off, n]); fs.writeSync(fd, Buffer.from(b64, 'base64')); off += n; }
  fs.closeSync(fd); await b.close();
  return { ...info, videoT0_s: +((ts0 * 1000 - timelineEpochMs) / 1000).toFixed(3), note: 'timeline t = videoT + videoT0_s  (video time 0 = first captured frame)' };
}
