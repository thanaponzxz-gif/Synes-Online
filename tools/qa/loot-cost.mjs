// Team A review 2026-12-08 §4.5 (DES-048 §7-8): what the "?" pouch layer costs, the same run with it ON and OFF (?pouch=0), Low +
// Medium x landscape + portrait, on the offline trial vault with the knight bot (stage 1 field, seed 4), the sim frozen and stepped one
// tick per drawn frame so both runs play exactly the same ticks. Per run: the layer's own update time per frame (mean / p95 / p99 /
// max, and on frames with a pouch drawn), the draw calls / triangles of every frame (the pouch is DOM: they must be equal tick for tick),
// the DOM counters and JS heap (CDP Memory.getDOMCounters, performance.memory), and the compositor layers (CDP LayerTree) at the frame
// with the most pouches drawn: their count and the area they hold (width x height x 4 bytes, an estimate of their backing memory).
// usage (under heavylock): node tools/qa/loot-cost.mjs <baseUrl> <outJson> [--ticks 600]
// Each case gets its own browser; a case that crashes is recorded (with how far it got) and the others still run.
// LIMITS: Edge + SwiftShader on a PC (CPU numbers are this PC's, not a phone's); the layer memory is an estimate from layer sizes.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const args = process.argv.slice(2), pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [base = 'http://127.0.0.1:8138', outFile = 'qa-output/loot-cost.json'] = pos;
const ti = args.indexOf('--ticks'), TICKS = ti < 0 ? 600 : Number(args[ti + 1]);
const firstLine = (m) => String(m).split(/\r?\n/)[0];
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const runs = {};
{
  for (const q of ['low', 'medium']) for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]]) for (const mode of ['on', 'off']) {
    const name = `${q}-${orient}-${mode}`;
    const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const frames = []; let best = { pouches: -1 };
    try {
    const cdp = await ctx.newCDPSession(page);
    let layers = []; cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers; });
    const qs = new URLSearchParams({ offline: '', qa: '', qafreeze: '', autostart: '', bot: '1', player: 'knight', q, seed: '4', ...(mode === 'off' ? { pouch: '0' } : {}), nc: String(Date.now()) });
    await page.goto(`${base}/?${qs}`);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.lootCost, null, { timeout: 180000 });
    await cdp.send('LayerTree.enable');
    await page.evaluate(() => window.__synesQA.lootCost(true));
    for (let k = 0; k < TICKS; k++) {
      const f = await page.evaluate(async () => {
        if (window.__synes.state !== 'playing') return null;
        window.__synesQA.stepTicks(1);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const info = window.__synes.view.renderer.info.render;
        return { tick: window.__synes.world.tick, calls: info.calls, tris: info.triangles, pouches: [...document.querySelectorAll('#loot-drops .ldrop')].filter((e) => !e.hidden).length };
      });
      if (!f) break;
      frames.push(f);
      if (f.pouches > best.pouches) {
        await page.waitForTimeout(30);
        const pouchLayers = layers.filter((l) => l.width >= 20 && l.width <= 32 && l.height >= 20 && l.height <= 32);
        best = { ...f, layers: layers.length, layerArea: layers.reduce((n, l) => n + (l.drawsContent ? l.width * l.height : 0), 0), pouchLayers: pouchLayers.length, pouchLayerBytes: pouchLayers.reduce((n, l) => n + l.width * l.height * 4, 0) };
      }
    }
    const cost = await page.evaluate(() => window.__synesQA.lootCost());
    const dom = await cdp.send('Memory.getDOMCounters').catch(() => null);
    const heap = await page.evaluate(() => performance.memory ? { used: performance.memory.usedJSHeapSize, total: performance.memory.totalJSHeapSize } : null);
    runs[name] = { q, orient, mode, frames: frames.length, framesWithPouch: frames.filter((f) => f.pouches).length, cost, dom, heap, atMostPouches: best, errors, perTick: frames.map((f) => [f.tick, f.calls, f.tris, f.pouches]) };
    console.log(`${name}: frames ${frames.length}, with pouch ${runs[name].framesWithPouch}, update mean ${cost.msMean.toFixed(4)} ms p95 ${cost.p95.toFixed(4)} max ${cost.max.toFixed(3)}, drawn-frame mean ${cost.drawnMsMean.toFixed(4)}, nodes ${cost.nodes}, dom ${JSON.stringify(dom)}, layers@max ${best.layers} pouchLayers ${best.pouchLayers} (${best.pouchLayerBytes} B), errors ${errors.length}`);
    } catch (e) {
      runs[name] = { q, orient, mode, frames: frames.length, failedAtFrame: frames.length, failure: firstLine(e.message), errors: [...errors, firstLine(e.message)], perTick: frames.map((f) => [f.tick, f.calls, f.tris, f.pouches]) };
      console.log(`${name}: FAILED at frame ${frames.length}: ${runs[name].failure}`);
    }
    await ctx.close().catch(() => {}); await browser.close().catch(() => {});
    // kept after every case, so a run cut short by the job's time limit still leaves its finished cases
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile.replace(/\.json$/, '') + '.partial.json', JSON.stringify(Object.fromEntries(Object.entries(runs).map(([k, r]) => [k, { ...r, perTick: undefined }])), null, 1));
  }
}
// on vs off, same tick: the WebGL draw calls / triangles must not differ (the pouch is DOM)
const compare = {};
for (const q of ['low', 'medium']) for (const orient of ['land', 'port']) {
  const on = runs[`${q}-${orient}-on`], off = runs[`${q}-${orient}-off`]; if (!on?.cost || !off?.cost) continue;
  const offBy = new Map(off.perTick.map(([t, c, tr]) => [t, [c, tr]]));
  let same = 0, diffCalls = 0, diffTris = 0, maxDCalls = 0;
  for (const [t, c, tr] of on.perTick) { const o = offBy.get(t); if (!o) continue; same++; if (o[0] !== c) { diffCalls++; maxDCalls = Math.max(maxDCalls, Math.abs(o[0] - c)); } if (o[1] !== tr) diffTris++; }
  compare[`${q}-${orient}`] = { ticksCompared: same, framesWithDifferentCalls: diffCalls, maxCallDifference: maxDCalls, framesWithDifferentTriangles: diffTris,
    updateMsMean: { on: on.cost.msMean, off: off.cost.msMean }, updateP95: { on: on.cost.p95, off: off.cost.p95 }, domNodes: { on: on.dom?.nodes, off: off.dom?.nodes }, pouchDomNodes: { on: on.cost.nodes, off: off.cost.nodes },
    jsHeapUsed: { on: on.heap?.used, off: off.heap?.used }, layersAtMostPouches: { on: on.atMostPouches.layers, off: off.atMostPouches.layers }, pouchLayerBytes: on.atMostPouches.pouchLayerBytes };
}
for (const r of Object.values(runs)) delete r.perTick;
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({ method: 'same seed + bot, frozen sim stepped one tick per drawn frame, ON vs OFF (?pouch=0)', ticks: TICKS, compare, runs }, null, 2));
console.log(JSON.stringify(compare, null, 1));
process.exitCode = Object.values(runs).some((r) => r.errors.length) ? 1 : 0;
