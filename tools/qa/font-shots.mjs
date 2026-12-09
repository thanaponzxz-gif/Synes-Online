// font-shots.mjs: the Thai UI font candidates (owner 2026-12-07, src/ui/uiFont.ts) side by side: the same build, scene, seed and
// sim steps with ?font= system (the old stack) / a (Kanit) / b (Prompt) / c (Chakra Petch), landscape 844x390 and portrait 390x844, Low tier.
// "default" = no ?font at all (Kanit since the owner picked A, 2026-12-07); "system" sends ?font=system.
//   node tools/qa/font-shots.mjs <url> <outDir> [fonts=system,a,b,c] [orients=landscape,portrait]
//   node tools/qa/font-shots.mjs <url> <outDir> --timing <runs> [fonts]     (tap-to-play only: real time, no shots)
//     add --net <downKbps>,<rttMs> to throttle the network for the timing runs (Chromium emulation, cache off), e.g. --net 9000,150
// Screens per font x orientation: start · hud (a fight, sim frozen and stepped with the test bot) · objective (crop of the objective
// box + tip line) · pause (the pause / settings menu) · result (the result card after a win) · bag + shop (the offline trial vault
// after that win). Each screen gets a layout check: text cut by its box (overflow / ellipsis), button text outside its button, and
// Thai marks above / below a clipping box (canvas-measured ink of the element's own text vs its line box). One sheet per screen
// (the four fonts side by side) is drawn by the browser itself from the PNGs. LIMITS: Edge + SwiftShader, not a phone.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2);
const timingAt = args.indexOf('--timing'); const timingRuns = timingAt === -1 ? 0 : +args[timingAt + 1];
const netAt = args.indexOf('--net'); const NET = netAt === -1 ? null : args[netAt + 1].split(',').map(Number);
const pos = args.filter((_, i) => !(timingAt !== -1 && (i === timingAt || i === timingAt + 1)) && !(netAt !== -1 && (i === netAt || i === netAt + 1)));
const [url, out = 'font-shots', fontsArg = 'system,a,b,c', orientsArg = 'landscape,portrait'] = pos;
const FONTS = fontsArg.split(','); const ORIENTS = orientsArg.split(',');
const SIZE = { landscape: [844, 390], portrait: [390, 844] };
const NAME = { default: 'ค่าเริ่มต้น (Kanit)', system: 'system-ui (เดิม)', a: 'A · Kanit', b: 'B · Prompt', c: 'C · Chakra Petch' };
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const base = url.replace(/\/?$/, '/');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fontQ = (f) => (f === 'default' ? '' : `&font=${f}`);

async function open(vw, vh, q) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => performance.setResourceTimingBufferSize?.(5000)); // the boot fetches more than the default 250 entries
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  if (NET) { // a slow phone network: every byte the boot fetches shares it, so a font that competed with the game would show here
    const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET[1], downloadThroughput: (NET[0] * 1000) / 8, uploadThroughput: (NET[0] * 1000) / 8 / 4 });
  }
  await page.goto(`${base}?offline&q=low&seed=3&player=knight${q}&nc=${Date.now()}`);
  return { ctx, page, errors };
}
const startReady = (page) => page.waitForFunction(() => { const b = document.querySelector('#btn-start'); return b && !b.disabled && /เริ่ม/.test(b.textContent); }, null, { timeout: 240000 });
const fontsSettled = (page) => page.evaluate(async () => { await (window.__uiFont ?? Promise.resolve(null)); await document.fonts.ready;
  return { picked: document.documentElement.dataset.uiFont ?? 'system', faces: [...document.fonts].filter((f) => /SynesUi/.test(f.family)).map((f) => `${f.family} ${f.weight}:${f.status}`), body: getComputedStyle(document.body).fontFamily.split(',')[0] }; });

/** the layout check on whatever is on screen now (visible text only) */
const layoutCheck = (page, scope) => page.evaluate((scope) => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } return r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  const name = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '')) + ` "${e.textContent.trim().slice(0, 24)}"`;
  const root = document.querySelector(scope) ?? document.body;
  const els = [...root.querySelectorAll('*')].filter((e) => !/^(SCRIPT|STYLE|CANVAS|svg|path|SELECT|OPTION)$/i.test(e.tagName) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && vis(e));
  const cut = [], btnOut = [], marks = []; const g = document.createElement('canvas').getContext('2d');
  for (const e of els) {
    const s = getComputedStyle(e);
    const clipsX = s.overflowX !== 'visible' || s.textOverflow === 'ellipsis', clipsY = s.overflowY !== 'visible';
    if ((clipsX && e.scrollWidth > e.clientWidth + 1) || (clipsY && e.scrollHeight > e.clientHeight + 1)) cut.push(`${name(e)} ${e.scrollWidth}x${e.scrollHeight} > ${e.clientWidth}x${e.clientHeight}`);
    const btn = e.closest('button');
    if (btn) { const b = btn.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); if (t.width && (t.left < b.left - 1 || t.right > b.right + 1 || t.top < b.top - 1 || t.bottom > b.bottom + 1)) btnOut.push(`${name(btn)} text ${Math.round(t.left)}-${Math.round(t.right)} x ${Math.round(t.top)}-${Math.round(t.bottom)} vs button ${Math.round(b.left)}-${Math.round(b.right)} x ${Math.round(b.top)}-${Math.round(b.bottom)}`); }
    // Thai marks: the ink of this element's own text against its line box, when this box (or a near parent) clips vertically
    let clipper = null; for (let x = e, i = 0; x && i < 3; x = x.parentElement, i++) if (getComputedStyle(x).overflowY !== 'visible') { clipper = x; break; }
    if (!clipper) continue;
    const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(); if (!text) continue;
    g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const m = g.measureText(text);
    const lh = s.lineHeight === 'normal' ? m.fontBoundingBoxAscent + m.fontBoundingBoxDescent : parseFloat(s.lineHeight);
    const half = (lh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2, rg = document.createRange(); rg.selectNodeContents(e);
    const rects = [...rg.getClientRects()]; if (!rects.length) continue;
    const lineTop = rects[0].top, baseline = lineTop + half + m.fontBoundingBoxAscent, lineBottom = rects[rects.length - 1].bottom;
    const inkTop = baseline - m.actualBoundingBoxAscent, inkBottom = (rects.length > 1 ? lineBottom - lh + half + m.fontBoundingBoxAscent : baseline) + m.actualBoundingBoxDescent;
    const c = clipper.getBoundingClientRect(), cs = getComputedStyle(clipper);
    const top = c.top + parseFloat(cs.borderTopWidth), bottom = c.bottom - parseFloat(cs.borderBottomWidth);
    const up = top - inkTop, down = inkBottom - bottom;
    if (up > 0.5 || down > 0.5) marks.push(`${name(e)} ink ${up > 0.5 ? `${up.toFixed(1)} px above` : ''}${down > 0.5 ? ` ${down.toFixed(1)} px below` : ''} its clipping box ${name(clipper).split(' ')[0]}`);
  }
  return { texts: els.length, cut, btnOut, marks };
}, scope);

async function shot(page, file, r, key, scope, clip) {
  await page.screenshot({ path: path.join(out, file), ...(clip ? { clip } : {}) });
  r[key] = { file, ...(await layoutCheck(page, scope)) };
}
const step = async (page, js, until, ms, ticks = 12) => { const t0 = Date.now(); while (Date.now() - t0 < ms) {
  const done = await page.evaluate(({ js, until, ticks }) => { const w = window.__synes.world; new Function('w', js)(w); window.__synesQA.stepTicks(ticks); return new Function('w', `return (${until})(w)`)(w); }, { js, until, ticks });
  if (done) return true; } return false; };

const res = { url: base, at: new Date().toISOString(), net: NET ? { downKbps: NET[0], rttMs: NET[1] } : null, fonts: {}, timing: {} };

if (timingRuns) {
  // tap-to-play: page open -> start button ready, tap -> first frame of play (real time, no freezing), N runs per font, landscape
  for (const f of FONTS) {
    const rows = res.timing[f] = [];
    for (let i = 0; i < timingRuns; i++) {
      const { ctx, page, errors } = await open(844, 390, fontQ(f));
      await startReady(page); const ready = await page.evaluate(() => performance.now());
      await sleep(400); const tap = await page.evaluate(() => performance.now());
      await page.click('#btn-start');
      await page.waitForFunction(() => window.__synes?.perf?.firstPlayFrameMs > 0, null, { timeout: 120000 });
      const p = await page.evaluate(() => window.__synes.perf); const fs2 = await fontsSettled(page);
      // what the boot downloaded before the start button was ready, and when the UI font files finished (resource timing)
      const net = await page.evaluate((ready) => { const rs = performance.getEntriesByType('resource');
        const kb = (l) => Math.round(l.reduce((t, r) => t + (r.transferSize || r.encodedBodySize || 0), 0) / 1024);
        const font = rs.filter((r) => /font_ui_/.test(r.name));
        return { kbBeforeReady: kb(rs.filter((r) => r.responseEnd <= ready)), fontKb: kb(font), fontDoneMs: font.length ? Math.round(Math.max(...font.map((r) => r.responseEnd))) : null }; }, ready);
      rows.push({ readyMs: Math.round(ready), gameReadyMs: Math.round(p.readyMs), tapToPlayMs: Math.round(p.firstPlayFrameMs - tap), ...net, picked: fs2.picked, body: fs2.body, fonts: fs2.faces, errors });
      await ctx.close();
    }
    const med = (k) => { const v = rows.map((r) => r[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    res.timing[f + ':median'] = { readyMs: med('readyMs'), tapToPlayMs: med('tapToPlayMs'), kbBeforeReady: med('kbBeforeReady'), fontDoneMs: med('fontDoneMs') };
    console.log(f, JSON.stringify(res.timing[f + ':median']));
  }
  fs.writeFileSync(path.join(out, 'timing.json'), JSON.stringify(res, null, 1));
  await browser.close(); process.exit(0);
}

for (const f of FONTS) for (const o of ORIENTS) {
  const [vw, vh] = SIZE[o], r = res.fonts[`${f}-${o}`] = {}, tag = `${o}-${f}`;
  // the start screen from a plain load (?bot starts the game by itself, so it gets its own load below)
  const { ctx, page, errors } = await open(vw, vh, `${fontQ(f)}&hunt=0`);
  await startReady(page); r.font = await fontsSettled(page); await sleep(300);
  await shot(page, `start-${tag}.png`, r, 'start', '#start');
  await page.goto(`${base}?offline&q=low&seed=3&player=knight${fontQ(f)}&hunt=0&qafreeze&bot=1&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 240000 }); await fontsSettled(page);
  // a fight: the bot walks into the first group (fixed number of stepped ticks, same for every font)
  await page.evaluate(() => window.__synesQA.stepTicks(60)); await sleep(200);
  await shot(page, `objective-full-${tag}.png`, r, 'objectiveFull', '#hud');
  const box = await page.evaluate(() => { const rs = ['#objective', '#hint', '#banner'].map((s) => document.querySelector(s)).filter((e) => e && e.getBoundingClientRect().width > 4 && getComputedStyle(e).opacity !== '0' && getComputedStyle(e).display !== 'none').map((e) => e.getBoundingClientRect());
    if (!rs.length) return null; const l = Math.min(...rs.map((x) => x.left)), t = Math.min(...rs.map((x) => x.top)), rr = Math.max(...rs.map((x) => x.right)), b = Math.max(...rs.map((x) => x.bottom));
    return { x: Math.max(0, l - 12), y: Math.max(0, t - 12), width: Math.min(innerWidth, rr + 12) - Math.max(0, l - 12), height: Math.min(innerHeight, b + 12) - Math.max(0, t - 12) }; });
  if (box) await shot(page, `objective-${tag}.png`, r, 'objective', '#hud', box); else r.objective = { missing: true };
  await page.evaluate(() => window.__synesQA.stepTicks(240)); await sleep(200);
  await shot(page, `hud-${tag}.png`, r, 'hud', '#hud');
  // pause / settings menu
  await page.click('#btn-pause'); await page.waitForFunction(() => document.querySelector('#paused')?.classList.contains('show') || getComputedStyle(document.querySelector('#paused')).display !== 'none', null, { timeout: 10000 }).catch(() => {});
  await sleep(400); await shot(page, `pause-${tag}.png`, r, 'pause', '#paused');
  await page.evaluate(() => { const c = document.querySelector('#paused .card'); if (c) c.scrollTop = c.scrollHeight; }); await sleep(200);
  await shot(page, `pause2-${tag}.png`, r, 'pause2', '#paused');
  await page.evaluate(() => { const c = document.querySelector('#paused .card'); if (c) c.scrollTop = 0; });
  await page.click('#btn-resume'); await sleep(300);
  // a win: to the boss, boss to 1 HP, attack (all stepped, the same for every font)
  const hp = 'w.player.hp = w.player.maxHp = 99999;';
  r.bossStart = await step(page, `${hp} if (!w.bossStarted) { const b = w.boss; w.player.x = b.x; w.player.z = b.z + 7; }`, '(w) => w.bossStarted', 60000);
  r.win = await step(page, `${hp} w.boss.hp = Math.min(w.boss.hp, 1); const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' }));`, '(w) => w.finished', 90000, 4);
  await page.evaluate(() => window.__synesQA.unfreeze());
  await page.waitForFunction(() => document.querySelector('#victory')?.classList.contains('show'), null, { timeout: 30000 }).catch(() => {});
  await sleep(2500);
  await shot(page, `result-${tag}.png`, r, 'result', '#victory');
  // the bag + shop (the offline trial vault after this run)
  await page.waitForFunction(() => !document.querySelector('#btn-bag')?.classList.contains('hidden'), null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => document.querySelector('#btn-bag')?.click()); await page.waitForFunction(() => !document.querySelector('#vault')?.classList.contains('hidden'), null, { timeout: 20000 }).catch(() => {});
  await sleep(600); await shot(page, `bag-${tag}.png`, r, 'bag', '#vault');
  await page.evaluate(() => document.querySelector('#vault .v-tabs button[data-tab="shop"]')?.click()); await sleep(400);
  await page.evaluate(() => document.querySelector('#vault [data-sel^="shop:"]')?.click()); await sleep(400);
  await shot(page, `shop-${tag}.png`, r, 'shop', '#vault');
  r.fontEnd = await fontsSettled(page); r.errors = errors;
  console.log(tag, JSON.stringify({ win: r.win, font: r.fontEnd.body, issues: Object.fromEntries(Object.entries(r).filter(([, v]) => v && v.cut).map(([k, v]) => [k, v.cut.length + v.btnOut.length + v.marks.length])), errors: errors.length }));
  await ctx.close();
}

// sheets: per screen and orientation, the fonts side by side, drawn by the browser from the PNGs
const screens = ['start', 'hud', 'objective', 'pause', 'pause2', 'result', 'bag', 'shop'];
const sheetPage = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
for (const s of screens) for (const o of ORIENTS) {
  const cells = FONTS.map((f) => ({ f, file: path.join(out, `${s}-${o}-${f}.png`) })).filter((c) => fs.existsSync(c.file));
  if (cells.length < 2) continue;
  const cols = o === 'landscape' && s !== 'objective' ? 2 : cells.length;
  const issues = (f) => { const v = res.fonts[`${f}-${o}`]?.[s]; if (!v || !v.cut) return ''; const n = v.cut.length + v.btnOut.length + v.marks.length; return n ? `ตรวจพบ ${n} จุด (ดู json)` : 'ไม่พบข้อความล้น/สระถูกตัด'; };
  const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#111;color:#fff;font:600 22px system-ui"><div style="display:grid;grid-template-columns:repeat(${cols},max-content);gap:10px;padding:10px">${cells.map((c) =>
    `<figure style="margin:0"><figcaption style="padding:4px 0 6px">${NAME[c.f] ?? c.f} <small style="color:#aaa;font-weight:400">${issues(c.f)}</small></figcaption><img src="${pathToFileURL(path.resolve(c.file)).href}" style="display:block;outline:1px solid #444"></figure>`).join('')}</div></body>`;
  const tmp = path.join(out, `_sheet.html`); fs.writeFileSync(tmp, html);
  await sheetPage.goto(pathToFileURL(path.resolve(tmp)).href); await sheetPage.waitForFunction(() => [...document.images].every((i) => i.complete));
  const dim = await sheetPage.evaluate(() => { const g = document.querySelector('div'); return { w: g.scrollWidth, h: g.scrollHeight }; });
  await sheetPage.setViewportSize({ width: dim.w, height: dim.h });
  await sheetPage.screenshot({ path: path.join(out, `SHEET-${s}-${o}.png`), fullPage: true });
  fs.rmSync(tmp);
}
fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify(res, null, 1));
await browser.close();
