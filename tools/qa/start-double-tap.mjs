// start-double-tap.mjs: three start-flow probes (QA lane, 2026-12-04). Measures only; changes no game file.
//   node tools/qa/start-double-tap.mjs <buildUrl> <outDir> [--only a|b|c] [--q ""]
//   a  double tap on the start button (~120 ms apart): does newRun run twice? (world replaced, #start hidden, errors, ticks)
//   b  (simulated hide by events, not bringToFront) hide the tab between tap and play, then come back: does the game start itself with no "tap to continue" card?
//      (b1 fast local net, b2 4g throttle so the post-tap download is long enough to hide inside it, b3 control: hide during play)
//   c  reload x3 and goto x3 in one context: files really downloaded (transferSize > 0) on the 2nd and 3rd load
// Phone emulation on a PC (SwiftShader): behaviour is comparable, timings are NOT phone numbers. Android / iPhone: NOT TESTED.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2);
const [base, out] = args;
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const only = opt('only', 'abc'), query = opt('q', '');
const url = `${base.replace(/\/?$/, '/')}?${[query, /(^|&)hub=/.test(query) ? '' : 'hub=0'].filter(Boolean).join('&')}`; // (DES-050: the old start, not the town)
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NET4G = { offline: false, latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 };

// in-page probe: runs before the game; no game file is touched
function probe() {
  const P = (window.__dt = { t0: performance.now(), clicks: [], hiddenFlips: 0, worlds: [], synesIds: 0, vis: [], states: [] });
  const now = () => +(performance.now() - P.t0).toFixed(0);
  addEventListener('click', (e) => { const b = e.target?.closest?.('#btn-start'); if (b) P.clicks.push([now(), b.disabled ? 'disabled' : 'enabled', b.textContent.trim()]); }, true);
  document.addEventListener('visibilitychange', () => P.vis.push([now(), document.visibilityState, window.__synes?.state ?? 'menu']));
  let lastS = null, lastW = null, hid = false, lastSt = null;
  const poll = () => {
    const s = window.__synes; // newRun builds a NEW __synes object each time it finishes
    if (s && s !== lastS) { lastS = s; P.synesIds++; }
    if (s && s.world && s.world !== lastW) { lastW = s.world; P.worlds.push([now(), s.world.tick, s.world.seed ?? null]); }
    const st = s?.state ?? 'menu'; if (st !== lastSt) { lastSt = st; P.states.push([now(), st]); }
    const el = document.querySelector('#start'); if (el) { const h = el.classList.contains('hidden'); if (h !== hid) { hid = h; if (h) P.hiddenFlips++; } }
  };
  setInterval(poll, 5);
}
const INIT = `(${probe.toString()})();`;
async function newCtx() {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(INIT);
  return ctx;
}
async function newPage(ctx) {
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  return { page, errors };
}
const readyFn = () => { const b = document.querySelector('#btn-start'); return !!b && !b.disabled && b.textContent.includes('แตะ') && !!document.querySelector('#pick-wrap:not(.hidden)'); };
const ui = (page) => page.evaluate(() => {
  const vis = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.classList.contains('show'); };
  const s = window.__synes;
  return { state: s?.state ?? 'menu', tick: s?.world?.tick ?? null, startHidden: document.querySelector('#start')?.classList.contains('hidden'), hudShown: !document.querySelector('#hud')?.classList.contains('hidden'),
    resumeTap: vis('#resume-tap'), paused: vis('#paused'), vis: document.visibilityState, btn: document.querySelector('#btn-start')?.textContent.trim() };
});
// headless bringToFront does NOT hide the page (visibilityState stays 'visible'), so the hide is simulated: visibilityState/hidden + visibilitychange only (an app switch on a phone). NO pagehide/pageshow: that is the separate bfcache case, and it disposes fx assets (crabBoss.ts:85 etc.).
// Real browsers also stop rAF when hidden: that is browser behaviour and is NOT measured here (headless). No CDP freeze (Page.setWebLifecycleState) used.
const hide = (page) => page.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
});
const show = (page) => page.evaluate(() => {
  delete document.visibilityState; delete document.hidden;
  document.dispatchEvent(new Event('visibilitychange'));
});
const center = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const res = {};

// ---------------------------------------------------------------- a: double tap
async function modeA() {
  const runs = [];
  for (const gap of [120, 60]) {
    const ctx = await newCtx(); const { page, errors } = await newPage(ctx);
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(readyFn, null, { timeout: 120000, polling: 100 }); await sleep(1000);
    const [x, y] = await center(page, '#btn-start');
    await page.evaluate(() => window.__dt.mark0 = performance.now() - window.__dt.t0);
    await page.touchscreen.tap(x, y); await sleep(gap); await page.touchscreen.tap(x, y);
    const t0 = Date.now();
    let playing = true; try { await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 60000, polling: 50 }); } catch { playing = false; }
    const tPlay = Date.now() - t0;
    await sleep(5000); // the first 5 s: a late second newRun would replace the world here
    const a = await ui(page); await sleep(1000); const b = await ui(page);
    await page.screenshot({ path: path.join(out, `double-tap-gap${gap}.png`) });
    const dt = await page.evaluate(() => ({ ...window.__dt }));
    runs.push({ gapMs: gap, playing, msTapToPlaying: tPlay, clicks: dt.clicks, clicksCount: dt.clicks.length, startHiddenFlips: dt.hiddenFlips, newRunsFinished: dt.synesIds, worldReplacements: dt.worlds.length - 1,
      worlds: dt.worlds, states: dt.states, tickAfter5s: a.tick, tickAfter6s: b.tick, tickAdvancing: b.tick > a.tick, errors: errors.slice(0, 8) });
    console.log('a gap', gap, 'clicks', dt.clicks.length, 'newRuns', dt.synesIds, 'worlds', dt.worlds.length, 'tick', a.tick, '->', b.tick, 'errors', errors.length);
    await ctx.close();
  }
  res.a = runs;
}

// ---------------------------------------------------------------- b: hide the tab between tap and play
async function hideRun(label, { throttle, hideAfterMs, hideForMs, hideInPlay }) {
  const ctx = await newCtx(); const { page, errors } = await newPage(ctx);
  if (throttle) { const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', NET4G); }
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(readyFn, null, { timeout: 240000, polling: 100 }); await sleep(800);
  const [x, y] = await center(page, '#btn-start');
  await page.touchscreen.tap(x, y);
  if (hideInPlay) { await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 120000, polling: 50 }); await sleep(2500); } else await sleep(hideAfterMs);
  const atHide = await ui(page);
  await hide(page); await sleep(400);
  const whileHidden1 = await ui(page);
  await sleep(hideForMs);
  const whileHidden2 = await ui(page);
  await show(page); await sleep(1500);
  const back1 = await ui(page); await sleep(2500); const back2 = await ui(page);
  await page.screenshot({ path: path.join(out, `hide-${label}.png`) });
  const dt = await page.evaluate(() => ({ ...window.__dt }));
  const r = { label, throttle: !!throttle, hideAfterMs: hideInPlay ? 'in play' : hideAfterMs, atHide, whileHidden1, whileHidden2, back1, back2, states: dt.states, vis: dt.vis, errors: errors.slice(0, 8),
    // the finding to confirm: hidden before state became playing, and back in with the game running and no resume card
    hiddenWhileStillMenu: atHide.state === 'menu' && atHide.startHidden === true,
    playingWithoutResumeCard: back2.state === 'playing' && !back2.resumeTap && !back2.paused, resumeCardShownOnReturn: back2.resumeTap };
  console.log('b', label, 'atHide', atHide.state, 'hiddenState', whileHidden2.state, 'back', back2.state, 'resumeCard', back2.resumeTap, 'tick', back1.tick, '->', back2.tick);
  await ctx.close();
  return r;
}
async function modeB() {
  res.b = [];
  res.b.push(await hideRun('b1-fast-net-hide-150ms', { throttle: false, hideAfterMs: 150, hideForMs: 4000 }));
  res.b.push(await hideRun('b2-4g-hide-300ms', { throttle: true, hideAfterMs: 300, hideForMs: 12000 }));
  res.b.push(await hideRun('b3-control-hide-in-play', { throttle: false, hideInPlay: true, hideForMs: 3000 }));
}

// ---------------------------------------------------------------- c: reloads in one context
const summarize = (rs) => {
  const real = rs.filter((e) => e.transferSize > 0);
  return { total: rs.length, downloaded: real.length, downloadedKB: Math.round(real.reduce((s, e) => s + e.transferSize, 0) / 1024),
    over2KB: real.filter((e) => e.transferSize > 2048).length, cache0: rs.filter((e) => e.transferSize === 0).length,
    revalidations: real.filter((e) => e.transferSize <= 2048).length,
    bigOnes: real.filter((e) => e.transferSize > 2048).map((e) => [e.name.replace(/^https?:\/\/[^/]+/, ''), Math.round(e.transferSize / 1024)]).slice(0, 12) };
};
async function loadAndMeasure(page, how) {
  const t0 = Date.now();
  if (how === 'first') await page.goto(url, { waitUntil: 'commit' }); else if (how === 'reload') await page.reload({ waitUntil: 'commit' }); else await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(readyFn, null, { timeout: 240000, polling: 100 });
  const ms = Date.now() - t0; await sleep(1000);
  const rs = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => ({ name: e.name, transferSize: e.transferSize, enc: e.encodedBodySize })));
  return { how, msToReadyWallClock: ms, ...summarize(rs) };
}
async function modeC() {
  const ctx = await newCtx(); const { page, errors } = await newPage(ctx);
  const rows = [];
  rows.push(await loadAndMeasure(page, 'first'));
  for (let i = 0; i < 3; i++) rows.push(await loadAndMeasure(page, 'reload'));
  for (let i = 0; i < 3; i++) rows.push(await loadAndMeasure(page, 'goto'));
  res.c = { rows, errors: errors.slice(0, 8), note: 'transferSize>0 = something crossed the network (a 304 revalidation counts, ~300 B); over2KB = a real body download' };
  for (const r of rows) console.log('c', r.how, 'files', r.total, 'net', r.downloaded, 'over2KB', r.over2KB, 'KB', r.downloadedKB);
  await ctx.close();
}

try {
  if (only.includes('a')) await modeA();
  if (only.includes('b')) await modeB();
  if (only.includes('c')) await modeC();
} finally {
  fs.writeFileSync(path.join(out, 'double-tap.json'), JSON.stringify({ url, ...res }, null, 1));
  await browser.close();
}
