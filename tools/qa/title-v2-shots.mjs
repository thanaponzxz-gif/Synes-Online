// title-v2-shots.mjs: start screen v2 + loading screen as a phone sees them (owner mockup 2026-12-07), next to the mockup.
// Shots: start (picked class) and loading (mid-way) for 844x390 and 390x844, the old card (?title=v1); numbers: tap -> loading screen
// on screen, the loading % over time (it must follow the real loading and reach 100 only at the first drawn frame), image bytes.
//   node tools/qa/title-v2-shots.mjs <buildUrl> <outDir> [mockup.png] [--cpu 4] [--hold]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const args = process.argv.slice(2);
const ci = args.indexOf('--cpu'); const cpu = ci >= 0 ? +args.splice(ci, 2)[1] : 1;
const hi = args.indexOf('--hold'); const hold = hi >= 0 ? (args.splice(hi, 1), true) : false; // hold the monster files 3 s (photograph the loading mid-way; times then include the hold)
const [base, out, mockup] = args;
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const url = (q) => `${base.replace(/\/?$/, '/')}?${[q, 'hub=0'].filter(Boolean).join('&')}`; // (DES-050: the old start, not the town)
const ready = () => { const b = document.querySelector('#btn-start'); return !!b && !b.disabled && !!document.querySelector('#pick-wrap:not(.hidden)'); };
const res = {};
for (const [name, w, h] of [['landscape', 844, 390], ['portrait', 390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => {
    const T = (window.__t2 = { trace: [], tap: 0, shown: 0, painted: 0 });
    addEventListener('pointerdown', (e) => { if (e.target?.closest?.('#btn-start')) T.tap = performance.now(); }, true);
    const watch = () => { const L = window.__loading2; if (L && !T.shown) { T.shown = L.shownAt; requestAnimationFrame(() => { T.painted = performance.now(); }); }
      if (L) { const v = Math.round(L.value() * 100); if (!T.trace.length || T.trace[T.trace.length - 1][1] !== v) T.trace.push([Math.round(performance.now()), v]); }
      const el = document.querySelector('#loading'); if (el && T.shown && !T.hidden && el.classList.contains('hidden')) T.hidden = performance.now();
      if (!T.hidden) requestAnimationFrame(watch); };
    requestAnimationFrame(watch);
  });
  // the loading screen is photographed mid-way: the monster files are held 3 s (the PC loads in well under a second; a phone does not)
  if (hold) await ctx.route('**/assets/models/monlib/**', async (r) => { await sleep(3000); await r.continue(); });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  if (cpu > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.goto(url(''), { waitUntil: 'commit' });
  await page.waitForFunction(ready, null, { timeout: 240000, polling: 100 }); await sleep(900);
  await page.screenshot({ path: path.join(out, `v2-${name}-1-start.png`) });
  // menu cost: running animations (CSS / Web Animations) and WebGL draw calls while the start screen waits 2 s
  const menu = await page.evaluate(async () => { const gl = document.querySelector('#game').getContext('webgl2'); let draws = 0; const o = gl.drawElements.bind(gl); gl.drawElements = (...a) => { draws++; return o(...a); }; await new Promise((r) => setTimeout(r, 2000)); return { animations: document.getAnimations().filter((x) => x.playState === 'running').length, draws }; });
  // another class picked (the hero / plate / chip change), then back
  await page.tap('#pick button[data-id="mage"]'); await sleep(500);
  await page.screenshot({ path: path.join(out, `v2-${name}-2-start-mage.png`) });
  await page.tap('#pick button[data-id="knight"]'); await sleep(400);
  // the loading screen from the frames the page really produced (a plain screenshot waits for a new frame, which on a busy page is
  // already the scene): screencast from the tap to the hide, keep the last frame before the first scene frame
  const cdp = await ctx.newCDPSession(page); const frames = [];
  cdp.on('Page.screencastFrame', async (f) => { frames.push({ ts: f.metadata.timestamp * 1000, data: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch { /* closed */ } });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w * 2, maxHeight: h * 2, everyNthFrame: 1 });
  await page.tap('#btn-start');
  await page.waitForFunction(() => window.__t2.painted > 0, null, { timeout: 20000, polling: 10 });
  await page.waitForFunction(() => window.__t2.hidden > 0, null, { timeout: 240000, polling: 50 });
  await cdp.send('Page.stopScreencast');
  const tl = await page.evaluate(() => ({ origin: performance.timeOrigin, shown: window.__t2.shown, first: window.__synes?.perf?.firstPlayFrameMs ?? 0 }));
  const during = frames.map((f) => ({ ...f, t: f.ts - tl.origin })).filter((f) => f.t > tl.shown + 20 && f.t < tl.first);
  const pickF = during[during.length - 1] ?? during[0];
  if (pickF) fs.writeFileSync(path.join(out, `v2-${name}-3-loading.jpg`), Buffer.from(pickF.data, 'base64'));
  await sleep(700);
  await page.screenshot({ path: path.join(out, `v2-${name}-4-first-play.png`) });
  const t = await page.evaluate(() => ({ ...window.__t2, first: window.__synes?.perf?.firstPlayFrameMs ?? 0, imgs: performance.getEntriesByType('resource').filter((e) => /assets\/ui\/(title|result)\//.test(e.name)).map((e) => [e.name.replace(location.origin, ''), e.transferSize, e.decodedBodySize]) }));
  res[name] = { menu, tapToShownMs: +(t.shown - t.tap).toFixed(1), tapToPaintedMs: +(t.painted - t.tap).toFixed(1), tapToFirstFrameMs: Math.round(t.first - t.tap), loadingHiddenAfterFirstFrameMs: Math.round(t.hidden - t.first),
    trace: t.trace.map(([at, v]) => [Math.round(at - t.tap), v]), images: t.imgs, errors: errors.slice(0, 8) };
  console.log(name, JSON.stringify({ ...res[name], trace: res[name].trace.slice(0, 14) }));
  // the old card behind ?title=v1
  const p1 = await ctx.newPage(); await p1.goto(url('title=v1'), { waitUntil: 'commit' }); await p1.waitForFunction(ready, null, { timeout: 240000, polling: 100 }); await sleep(600);
  await p1.screenshot({ path: path.join(out, `v1-${name}-start.png`) });
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'title-v2.json'), JSON.stringify(res, null, 1));
// side-by-side sheet: the owner's mockup (two panels) over our landscape start + loading
if (mockup && fs.existsSync(mockup)) {
  const b64 = (f) => fs.existsSync(f) ? fs.readFileSync(f).toString('base64') : '';
  const html = `<body style="margin:0;background:#111;color:#ddd;font:14px system-ui;padding:10px"><div>Owner mockup 2026-12-07 (12 Twilight Violet): start | loading</div>
  <img src="data:image/png;base64,${b64(mockup)}" style="width:1600px;display:block;margin:6px 0 14px">
  <div>Game, start screen v2 + loading screen, 844x390 (phone landscape, 2x)</div>
  <div style="display:flex;gap:10px;margin-top:6px"><img src="data:image/png;base64,${b64(path.join(out, 'v2-landscape-1-start.png'))}" style="width:795px"><img src="data:image/jpeg;base64,${b64(path.join(out, 'v2-landscape-3-loading.jpg'))}" style="width:795px"></div>
  <div style="margin-top:14px">Portrait 390x844: start | loading | old card (?title=v1, landscape)</div>
  <div style="display:flex;gap:10px;margin-top:6px;align-items:flex-start"><img src="data:image/png;base64,${b64(path.join(out, 'v2-portrait-1-start.png'))}" style="width:300px"><img src="data:image/jpeg;base64,${b64(path.join(out, 'v2-portrait-3-loading.jpg'))}" style="width:300px"><img src="data:image/png;base64,${b64(path.join(out, 'v1-landscape-start.png'))}" style="width:795px"></div></body>`;
  const sp = await (await browser.newContext({ viewport: { width: 1640, height: 1000 } })).newPage();
  await sp.setContent(html); await sleep(400); await sp.screenshot({ path: path.join(out, 'compare-mockup.png'), fullPage: true });
}
await browser.close();
