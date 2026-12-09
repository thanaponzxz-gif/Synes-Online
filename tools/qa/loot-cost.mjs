// Team A review 2026-12-08 §4.5 (DES-048 §7-8): what the "?" pouch layer costs, the same run with it ON and OFF (?pouch=0), on the
// offline trial vault with the knight bot (stage 1 field, seed 4), the sim frozen and stepped one tick per drawn frame so both runs play
// exactly the same ticks. Per run: the layer's own update time per frame (mean / p95 / p99 / max, and on frames with a pouch drawn), the
// draw calls / triangles of every frame (the pouch is DOM: they must be equal tick for tick), the DOM counters and JS heap (CDP
// Memory.getDOMCounters, performance.memory), and the compositor layers (CDP LayerTree) at the frame with the most pouches drawn: their
// count and the area they hold (width x height x 4 bytes, an estimate of their backing memory).
// usage (under heavylock): node tools/qa/loot-cost.mjs <baseUrl> <outJson> [--ticks 300] [--tiers low,medium] [--orients land,port]
//   [--case-min 8] [--max-min 20]
// Bounded (see guard.mjs): a browser per case, 90 s per frame, --case-min per case, --max-min for the whole tool (finished cases are
// written, then exit 3). A case that crashes / hangs is recorded with how far it got; a hang or a browser that will not start stops the rest.
// LIMITS: Edge + SwiftShader on a PC (CPU numbers are this PC's, not a phone's); the layer memory is an estimate from layer sizes.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
import { withTimeout, watchdog, killOwnBrowsers, firstLine, JOB_ARG } from './guard.mjs';

const args = process.argv.slice(2), pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [base = 'http://127.0.0.1:8138', outFile = 'qa-output/loot-cost.json'] = pos;
const num = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args[i + 1]); };
const list = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1].split(','); };
const TICKS = num('--ticks', 300), CASE_MS = num('--case-min', 8) * 60_000, MAX_MS = num('--max-min', 20) * 60_000;
const TIERS = list('--tiers', ['low', 'medium']), ORIENTS = list('--orients', ['land', 'port']);
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const runs = {};
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const partial = () => Object.fromEntries(Object.entries(runs).map(([k, r]) => [k, { ...r, perTick: undefined }]));
const savePartial = (extra = {}) => fs.writeFileSync(outFile.replace(/\.json$/, '') + '.partial.json', JSON.stringify({ ticks: TICKS, ...extra, runs: partial() }, null, 1));
const stopDog = watchdog(MAX_MS, 'loot-cost', () => savePartial({ watchdog: `stopped at the ${MAX_MS / 60000} min limit` }));
const t00 = Date.now();
let stopAll = null;

for (const q of TIERS) for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]].filter(([o]) => ORIENTS.includes(o))) for (const mode of ['on', 'off']) {
  if (stopAll) break;
  const name = `${q}-${orient}-${mode}`;
  const errors = [], frames = []; let best = { pouches: -1 };
  let browser = null, ctx = null;
  try {
    browser = await withTimeout(chromium.launch({ args: [...LAUNCH_ARGS, JOB_ARG], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) }), 60_000, 'browser launch');
  } catch (e) {
    runs[name] = { q, orient, mode, status: 'LAUNCH-FAILED', failure: firstLine(e.message), errors: [firstLine(e.message)] }; stopAll = `the browser would not start (${firstLine(e.message).slice(0, 160)})`;
    console.log(`${name}: LAUNCH-FAILED ${firstLine(e.message)}`); savePartial({ stopped: stopAll }); break;
  }
  const t0 = Date.now();
  try {
    ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    const cdp = await ctx.newCDPSession(page);
    let layers = []; cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers; });
    const qs = new URLSearchParams({ offline: '', qa: '', qafreeze: '', autostart: '', bot: '1', player: 'knight', q, seed: '4', ...(mode === 'off' ? { pouch: '0' } : {}), nc: String(Date.now()) });
    await withTimeout(page.goto(`${base}/?${qs}`), 120_000, 'page load');
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.lootCost, null, { timeout: 180000 });
    await cdp.send('LayerTree.enable');
    await page.evaluate(() => window.__synesQA.lootCost(true));
    for (let k = 0; k < TICKS; k++) {
      if (Date.now() - t0 > CASE_MS) { errors.push(`TIME-LIMIT at frame ${k}`); break; }
      const f = await withTimeout(page.evaluate(async () => {
        if (window.__synes.state !== 'playing') return null;
        window.__synesQA.stepTicks(1);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const info = window.__synes.view.renderer.info.render;
        return { tick: window.__synes.world.tick, calls: info.calls, tris: info.triangles, pouches: [...document.querySelectorAll('#loot-drops .ldrop')].filter((e) => !e.hidden).length };
      }), 90_000, `frame ${k}`);
      if (!f) break;
      frames.push(f);
      if (f.pouches > best.pouches) {
        await page.waitForTimeout(30);
        const pouchLayers = layers.filter((l) => l.width >= 20 && l.width <= 32 && l.height >= 20 && l.height <= 32);
        best = { ...f, layers: layers.length, layerArea: layers.reduce((n, l) => n + (l.drawsContent ? l.width * l.height : 0), 0), pouchLayers: pouchLayers.length, pouchLayerBytes: pouchLayers.reduce((n, l) => n + l.width * l.height * 4, 0) };
      }
    }
    const cost = await withTimeout(page.evaluate(() => window.__synesQA.lootCost()), 60_000, 'cost read');
    const dom = await cdp.send('Memory.getDOMCounters').catch(() => null);
    const heap = await page.evaluate(() => performance.memory ? { used: performance.memory.usedJSHeapSize, total: performance.memory.totalJSHeapSize } : null);
    runs[name] = { q, orient, mode, status: 'OK', minutes: +((Date.now() - t0) / 60000).toFixed(1), frames: frames.length, framesWithPouch: frames.filter((f) => f.pouches).length, cost, dom, heap, atMostPouches: best, errors, perTick: frames.map((f) => [f.tick, f.calls, f.tris, f.pouches]) };
    console.log(`${name}: frames ${frames.length}, with pouch ${runs[name].framesWithPouch}, update mean ${cost.msMean.toFixed(4)} ms p95 ${cost.p95.toFixed(4)} max ${cost.max.toFixed(3)}, drawn-frame mean ${cost.drawnMsMean.toFixed(4)}, nodes ${cost.nodes}, dom ${JSON.stringify(dom)}, layers@max ${best.layers} pouchLayers ${best.pouchLayers} (${best.pouchLayerBytes} B), errors ${errors.length}`);
  } catch (e) {
    const hung = /^TIMEOUT/.test(e.message);
    runs[name] = { q, orient, mode, status: hung ? 'HUNG' : 'FAILED', frames: frames.length, failedAtFrame: frames.length, failure: firstLine(e.message), errors: [...errors, firstLine(e.message)], perTick: frames.map((f) => [f.tick, f.calls, f.tris, f.pouches]) };
    if (hung) stopAll = `a page stopped answering (${firstLine(e.message)})`;
    console.log(`${name}: ${runs[name].status} at frame ${frames.length}: ${runs[name].failure}`);
  } finally {
    if (ctx) await withTimeout(ctx.close(), 15_000, 'context close').catch(() => {});
    await withTimeout(browser.close(), 15_000, 'browser close').catch(() => {});
  }
  savePartial(stopAll ? { stopped: stopAll } : {}); // after every case: a run cut short still leaves its finished cases
}
stopDog();
if (stopAll) { console.log(`STOPPED: ${stopAll}`); killOwnBrowsers(); }
// on vs off, same tick: the WebGL draw calls / triangles must not differ (the pouch is DOM)
const compare = {};
for (const q of TIERS) for (const orient of ORIENTS) {
  const on = runs[`${q}-${orient}-on`], off = runs[`${q}-${orient}-off`]; if (!on?.cost || !off?.cost) continue;
  const offBy = new Map(off.perTick.map(([t, c, tr]) => [t, [c, tr]]));
  let same = 0, diffCalls = 0, diffTris = 0, maxDCalls = 0;
  for (const [t, c, tr] of on.perTick) { const o = offBy.get(t); if (!o) continue; same++; if (o[0] !== c) { diffCalls++; maxDCalls = Math.max(maxDCalls, Math.abs(o[0] - c)); } if (o[1] !== tr) diffTris++; }
  compare[`${q}-${orient}`] = { ticksCompared: same, framesWithDifferentCalls: diffCalls, maxCallDifference: maxDCalls, framesWithDifferentTriangles: diffTris,
    updateMsMean: { on: on.cost.msMean, off: off.cost.msMean }, updateP95: { on: on.cost.p95, off: off.cost.p95 }, domNodes: { on: on.dom?.nodes, off: off.dom?.nodes }, pouchDomNodes: { on: on.cost.nodes, off: off.cost.nodes },
    jsHeapUsed: { on: on.heap?.used, off: off.heap?.used }, layersAtMostPouches: { on: on.atMostPouches.layers, off: off.atMostPouches.layers }, pouchLayerBytes: on.atMostPouches.pouchLayerBytes };
}
for (const r of Object.values(runs)) delete r.perTick;
fs.writeFileSync(outFile, JSON.stringify({ method: 'same seed + bot, frozen sim stepped one tick per drawn frame, ON vs OFF (?pouch=0)', ticks: TICKS, ...(stopAll ? { stopped: stopAll } : {}), compare, runs }, null, 2));
console.log(JSON.stringify(compare, null, 1));
process.exitCode = Object.values(runs).some((r) => r.status !== 'OK' || r.errors?.length) ? 1 : 0;
