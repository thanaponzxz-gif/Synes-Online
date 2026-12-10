// Team A reviews 2026-12-08 §4.5 and 2026-12-10 §3.4 (DES-048 §7-8): what the "?" pouch layer costs, the same run with it ON and OFF
// (?pouch=0), on the offline trial vault with the knight bot (stage 1 field, seed 4), the sim frozen and stepped one tick per drawn frame,
// so both runs play the same ticks with the same camera. WebGL and DOM are reported apart:
//   WebGL  draw calls / triangles of EVERY render pass of each tick's frame, which object drew them, textures and geometries held;
//   DOM    nodes attached to the page (by container) and the browser's DOM counters before and after a forced garbage collection,
//          compositor layers (CDP LayerTree) at the frame with the most pouches, JS heap after the collection, the layer's own update time.
// Runs "on" / "off" give the page a seeded Math.random, so the effects' random numbers are the same in both. Runs "offA" / "offB" are the
// control: pouches OFF twice with the browser's own Math.random, which shows how much two identical runs differ by themselves.
// usage (under heavylock): node tools/qa/loot-cost.mjs <baseUrl> <outJson> [--tiers low,medium] [--orients land,port]
//   [--ticks 300] [--medium-ticks 200] [--control low-port] [--case-min 8] [--max-min 25]
// Bounded (see guard.mjs): a browser per case, 90 s per frame, --case-min per case, --max-min for the whole tool (finished cases are
// written, then exit 3). A case that crashes / hangs is recorded with how far it got; a hang or a browser that will not start stops the rest.
// LIMITS: Edge + SwiftShader on a PC: the "GPU" work runs on the CPU, so no number here is a phone's frame time, and there is no GPU
// timer. The layer memory is an estimate from layer sizes (width x height x 4 bytes).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
import { withTimeout, watchdog, killOwnBrowsers, firstLine, JOB_ARG } from './guard.mjs';

const args = process.argv.slice(2), pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [base = 'http://127.0.0.1:8138', outFile = 'qa-output/loot-cost.json'] = pos;
const num = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args[i + 1]); };
const list = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1].split(','); };
const TICKS = num('--ticks', 300), MEDIUM_TICKS = num('--medium-ticks', 200), CASE_MS = num('--case-min', 8) * 60_000, MAX_MS = num('--max-min', 25) * 60_000;
const TIERS = list('--tiers', ['low', 'medium']), ORIENTS = list('--orients', ['land', 'port']), CONTROL = list('--control', ['low-port']);
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const runs = {}, raw = {};
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const savePartial = (extra = {}) => fs.writeFileSync(outFile.replace(/\.json$/, '') + '.partial.json', JSON.stringify({ ticks: TICKS, ...extra, runs }, null, 1));
const stopDog = watchdog(MAX_MS, 'loot-cost', () => savePartial({ watchdog: `stopped at the ${MAX_MS / 60000} min limit` }));
let stopAll = null;

const plan = [];
for (const q of TIERS) for (const orient of ORIENTS) {
  for (const mode of ['on', 'off']) plan.push({ q, orient, mode });
  if (CONTROL.includes(`${q}-${orient}`)) for (const mode of ['offA', 'offB']) plan.push({ q, orient, mode });
}

/** a fixed random stream (mulberry32) in place of Math.random, before any game code runs */
const SEEDED = () => { let s = 0x5eed1234; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** wrap the renderer: calls / triangles of every render() pass and per drawn object, collected while one frame is drawn */
const HOOK = () => {
  const R = window.__synes.view.renderer, M = (window.__meter = { passes: [], by: {}, cur: null });
  const draw = R.renderBufferDirect.bind(R), render = R.render.bind(R);
  R.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    const c = R.info.render.calls, t = R.info.render.triangles;
    draw(camera, scene, geometry, material, object, group);
    const dc = R.info.render.calls - c, dt = R.info.render.triangles - t;
    if (M.cur) { M.cur[0] += dc; M.cur[1] += dt; }
    const name = object.name || object.parent?.name || `${object.type}:${material.type}`;
    M.by[name] = (M.by[name] ?? 0) + dt;
  };
  R.render = (scene, camera) => { const was = M.cur; M.cur = [0, 0]; render(scene, camera); M.passes.push(M.cur); M.cur = was; };
};

for (const { q, orient, mode } of plan) {
  if (stopAll) break;
  const [vw, vh] = orient === 'land' ? [844, 390] : [390, 844];
  const name = `${q}-${orient}-${mode}`, ticks = q === 'medium' ? MEDIUM_TICKS : TICKS, pouchesOn = mode === 'on', seeded = mode === 'on' || mode === 'off';
  const errors = [], frames = []; let best = { pouches: -1 };
  let browser = null, ctx = null;
  const t0 = Date.now();
  try {
    browser = await withTimeout(chromium.launch({ args: [...LAUNCH_ARGS, JOB_ARG], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) }), 60_000, 'browser launch');
    ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    if (seeded) await page.addInitScript(SEEDED);
    const cdp = await ctx.newCDPSession(page);
    let layers = []; cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers; });
    const qs = new URLSearchParams({ offline: '', qa: '', qafreeze: '', autostart: '', bot: '1', player: 'knight', q, seed: '4', ...(pouchesOn ? {} : { pouch: '0' }), nc: String(Date.now()) });
    await withTimeout(page.goto(`${base}/?${qs}`), 120_000, 'page load');
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.lootCost, null, { timeout: 180000 });
    await cdp.send('LayerTree.enable');
    await page.evaluate(HOOK);
    await page.evaluate(() => window.__synesQA.lootCost(true));
    for (let k = 0; k < ticks; k++) {
      if (Date.now() - t0 > CASE_MS) { errors.push(`TIME-LIMIT at frame ${k}`); break; }
      const f = await withTimeout(page.evaluate(async () => {
        if (window.__synes.state !== 'playing') return null;
        const M = window.__meter; M.passes = []; M.by = {};
        const t = performance.now();
        window.__synesQA.stepTicks(1); // one sim tick + one drawn frame
        const ms = performance.now() - t;
        const out = { tick: window.__synes.world.tick, passes: M.passes.map((p) => [...p]), by: { ...M.by }, ms };
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        return { ...out, pouches: [...document.querySelectorAll('#loot-drops .ldrop')].filter((e) => !e.hidden).length };
      }), 90_000, `frame ${k}`);
      if (!f) break;
      frames.push(f);
      if (f.pouches > best.pouches) {
        await page.waitForTimeout(30);
        const pouchLayers = layers.filter((l) => l.width >= 20 && l.width <= 32 && l.height >= 20 && l.height <= 32);
        best = { tick: f.tick, pouches: f.pouches, layers: layers.length, pouchLayers: pouchLayers.length, pouchLayerBytes: pouchLayers.reduce((n, l) => n + l.width * l.height * 4, 0) };
      }
    }
    const cost = await withTimeout(page.evaluate(() => window.__synesQA.lootCost()), 60_000, 'cost read');
    const countersBefore = await cdp.send('Memory.getDOMCounters').catch(() => null);
    await withTimeout(cdp.send('HeapProfiler.collectGarbage'), 60_000, 'garbage collection');
    const countersAfter = await cdp.send('Memory.getDOMCounters').catch(() => null);
    const held = await withTimeout(page.evaluate(() => {
      const count = (el) => el.getElementsByTagName('*').length + 1, by = {};
      const add = (k, el) => { by[k] = (by[k] ?? 0) + count(el); };
      for (const el of document.body.children) {
        if (el.id === 'hud') for (const c of el.children) add(`#hud>${c.id || String(c.className) || c.tagName}`, c);
        else add(el.id || String(el.className) || el.tagName, el);
      }
      const i = window.__synes.view.renderer.info;
      return { attached: document.getElementsByTagName('*').length, byContainer: by, textures: i.memory.textures, geometries: i.memory.geometries, heapUsed: performance.memory?.usedJSHeapSize ?? null };
    }), 60_000, 'page counters');
    const msAll = frames.map((f) => f.ms).sort((a, b) => a - b);
    runs[name] = { q, orient, mode, seededRandom: seeded, status: 'OK', minutes: +((Date.now() - t0) / 60000).toFixed(1), frames: frames.length, framesWithPouch: frames.filter((f) => f.pouches).length,
      webgl: { passesPerFrame: Math.max(...frames.map((f) => f.passes.length)), maxCalls: Math.max(...frames.map((f) => f.passes.reduce((n, p) => n + p[0], 0))), textures: held.textures, geometries: held.geometries },
      cpu: { frameMsMean: msAll.reduce((a, b) => a + b, 0) / msAll.length, frameMsP95: msAll[Math.floor(msAll.length * 0.95)], pouchUpdateMsMean: cost.msMean, pouchUpdateMsP95: cost.p95, pouchUpdateMsMax: cost.max, pouchDrawnFrameMsMean: cost.drawnMsMean },
      dom: { pouchNodes: cost.nodes, attached: held.attached, byContainer: held.byContainer, countersBeforeGc: countersBefore, countersAfterGc: countersAfter, heapUsedAfterGc: held.heapUsed },
      compositorAtMostPouches: best, errors };
    raw[name] = frames;
    console.log(`${name}: frames ${frames.length}, with pouch ${runs[name].framesWithPouch}, passes/frame ${runs[name].webgl.passesPerFrame}, max calls ${runs[name].webgl.maxCalls}, textures ${held.textures}, frame ${runs[name].cpu.frameMsMean.toFixed(1)} ms, pouch update ${cost.msMean.toFixed(4)} ms, DOM attached ${held.attached}, counters ${countersBefore?.nodes} -> after GC ${countersAfter?.nodes}, layers ${best.layers} (pouch ${best.pouchLayers}), errors ${errors.length}`);
  } catch (e) {
    const hung = /^TIMEOUT/.test(e.message);
    runs[name] = { q, orient, mode, status: hung ? 'HUNG' : 'FAILED', frames: frames.length, failure: firstLine(e.message), errors: [...errors, firstLine(e.message)] };
    raw[name] = frames;
    if (hung || !browser) stopAll = `a page stopped answering (${firstLine(e.message)})`;
    console.log(`${name}: ${runs[name].status} at frame ${frames.length}: ${runs[name].failure}`);
  } finally {
    if (ctx) await withTimeout(ctx.close(), 15_000, 'context close').catch(() => {});
    if (browser) await withTimeout(browser.close(), 15_000, 'browser close').catch(() => {});
  }
  savePartial(stopAll ? { stopped: stopAll } : {}); // after every case: a run cut short still leaves its finished cases
}
stopDog();
if (stopAll) { console.log(`STOPPED: ${stopAll}`); killOwnBrowsers(); }

/** two runs, tick by tick: calls and triangles of every pass, and the objects behind any triangle difference */
function diff(a, b) {
  const A = raw[a], B = raw[b];
  if (!A?.length || !B?.length) return null;
  const by = new Map(B.map((f) => [f.tick, f]));
  let ticks = 0, diffCalls = 0, maxExtraCalls = 0, diffTris = 0, maxTris = 0;
  const objects = {};
  const sum = (x, i) => x.passes.reduce((n, p) => n + p[i], 0);
  for (const f of A) {
    const o = by.get(f.tick); if (!o) continue; ticks++;
    const samePasses = f.passes.length === o.passes.length;
    if (!samePasses || f.passes.some((p, i) => p[0] !== o.passes[i][0])) { diffCalls++; maxExtraCalls = Math.max(maxExtraCalls, sum(f, 0) - sum(o, 0)); }
    if (!samePasses || f.passes.some((p, i) => p[1] !== o.passes[i][1])) {
      diffTris++; maxTris = Math.max(maxTris, Math.abs(sum(f, 1) - sum(o, 1)));
      for (const k of new Set([...Object.keys(f.by), ...Object.keys(o.by)])) { const d = (f.by[k] ?? 0) - (o.by[k] ?? 0); if (d) { const e = (objects[k] ??= { frames: 0, maxTriangles: 0 }); e.frames++; e.maxTriangles = Math.max(e.maxTriangles, Math.abs(d)); } }
    }
  }
  return { ticksCompared: ticks, framesWithDifferentCalls: diffCalls, maxExtraCalls, framesWithDifferentTriangles: diffTris, maxTriangleDifference: maxTris, objectsThatDiffer: objects };
}
const containers = (a, b) => { const A = runs[a]?.dom?.byContainer ?? {}, B = runs[b]?.dom?.byContainer ?? {}, out = {}; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) { const d = (A[k] ?? 0) - (B[k] ?? 0); if (d) out[k] = d; } return out; };
const compare = {}, control = {};
for (const q of TIERS) for (const orient of ORIENTS) {
  const k = `${q}-${orient}`, on = runs[`${k}-on`], off = runs[`${k}-off`];
  if (on?.status === 'OK' && off?.status === 'OK') compare[k] = { webgl: { ...diff(`${k}-on`, `${k}-off`), textures: { on: on.webgl.textures, off: off.webgl.textures }, geometries: { on: on.webgl.geometries, off: off.webgl.geometries } },
    dom: { attached: { on: on.dom.attached, off: off.dom.attached }, attachedDifferenceByContainer: containers(`${k}-on`, `${k}-off`), countersBeforeGc: { on: on.dom.countersBeforeGc?.nodes, off: off.dom.countersBeforeGc?.nodes }, countersAfterGc: { on: on.dom.countersAfterGc?.nodes, off: off.dom.countersAfterGc?.nodes },
      layers: { on: on.compositorAtMostPouches.layers, off: off.compositorAtMostPouches.layers }, pouchLayerBytes: on.compositorAtMostPouches.pouchLayerBytes, heapUsedAfterGc: { on: on.dom.heapUsedAfterGc, off: off.dom.heapUsedAfterGc } },
    cpu: { frameMsMean: { on: on.cpu.frameMsMean, off: off.cpu.frameMsMean }, pouchUpdateMsMean: { on: on.cpu.pouchUpdateMsMean, off: off.cpu.pouchUpdateMsMean } } };
  if (CONTROL.includes(k) && runs[`${k}-offA`]?.status === 'OK' && runs[`${k}-offB`]?.status === 'OK') control[k] = { what: 'pouches off twice, unseeded Math.random', webgl: diff(`${k}-offA`, `${k}-offB`),
    domAttached: [runs[`${k}-offA`].dom.attached, runs[`${k}-offB`].dom.attached], domCountersBeforeGc: [runs[`${k}-offA`].dom.countersBeforeGc?.nodes, runs[`${k}-offB`].dom.countersBeforeGc?.nodes], domCountersAfterGc: [runs[`${k}-offA`].dom.countersAfterGc?.nodes, runs[`${k}-offB`].dom.countersAfterGc?.nodes] };
}
fs.writeFileSync(outFile, JSON.stringify({ method: 'same seed + bot, frozen sim stepped one tick per drawn frame; on / off with a seeded Math.random, offA / offB unseeded control', ticks: TICKS, mediumTicks: MEDIUM_TICKS, ...(stopAll ? { stopped: stopAll } : {}), compare, control, runs }, null, 2));
console.log(JSON.stringify({ compare, control }, null, 1));
process.exitCode = Object.values(runs).some((r) => r.status !== 'OK' || r.errors?.length) ? 1 : 0;
