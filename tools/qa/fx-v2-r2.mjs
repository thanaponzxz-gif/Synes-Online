// REQ-020 round 2, work package A (VFX v2 revision, DES-023 §1): measurements on the real browser. Picture / numbers only, nothing here touches the sim.
//   renderer : print the WebGL UNMASKED_RENDERER of the launch profile (gpu | sw)
//   budget   : whole-frame calls / tris, flag off vs `fx=v2` (same seed, tick, camera, tier), per effect (DES-007 §3.4 ceilings Low 56 / Medium 60 are reported next to them)
//   timing   : the sim + the player's animated pose per tick, flag off / off again (control) / v2 / v2 with every opt-in flag: must be identical
//   px       : the hit picture's spark group alone (`__fxV2.only('spark')`): projected bbox in CSS px against DES-007 §8.4.5 (18 / 24 px)
//   colour   : reserved orange #FF7A1A / red #FF3355 (hue +-15 deg, S >= 0.6, V >= 0.5) outside the telegraph mask, classified 1..4, on grass / sand / boss arena
//   shots    : boss telegraphs over the effects, per-pixel telegraph visibility, full-size evidence frames
//   sheet    : the CX-V kit contact sheet (each piece alone, where it is used, an in-game crop)
//   lab      : the VFX Lab: console / network errors (the 404), the lab effects at the busiest tick
// Usage: node tools/qa/fx-v2-r2.mjs <base url> <out dir> <mode> <gpu|sw> [tiers a,b,c] [more]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5301', out = 'tools/qa/out/fx-v2-r2', mode = 'renderer', gpuArg = 'sw', tiersArg = 'medium', more = ''] = process.argv.slice(2);
const TIERS = tiersArg.split(',');
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const GPU_ARGS = ['--ignore-gpu-blocklist', '--enable-precise-memory-info'];
const VIEW = { width: 844, height: 390 };
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const save = (file, buf) => fs.writeFileSync(path.join(out, file), buf);
const saveData = (file, d) => save(file, Buffer.from(d.split(',')[1], 'base64'));
const saveJson = (file, o) => save(file, JSON.stringify(o, null, 1));

const browser = await chromium.launch({ args: gpuArg === 'gpu' ? GPU_ARGS : LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const errors = [];
let RENDERER = '?';
async function open(query, tier, opts = {}) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, ...(opts.video ? { recordVideo: { dir: opts.video, size: VIEW } } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(([t, seeded]) => {
    try { localStorage.setItem('synes.quality', t); } catch { /* storage blocked */ }
    if (seeded) { let s = 0x9e3779b9; Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  }, [tier, opts.seeded !== false]);
  await page.goto(`${base}/?${query}`, { waitUntil: 'load' });
  return { ctx, page };
}
const rendererOf = (page) => page.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
const GAME = (tier, extra = '', start = '') => `ruleset=ninja-roam-1&offline&autostart&seed=7&placeholder&qafreeze&q=${tier}${start}${extra}`;
const SCENES = { field: '', sand: '&stage=3', boss: '&start=boss' };

// the effects (the same inputs as the independent QA lane's qa-safety.mjs; `n` = ticks watched)
const EFFECTS = [
  { name: 'combo', start: 'KeyJ', kind: 'attack', n: 40, near: 1.6, presses: [6, 17], cap: [18, 18, 24] },
  { name: 'dodge', start: 'KeyK', kind: 'dodge', n: 20, near: 3.5 },
  { name: 'skill1', start: 'Digit1', kind: 'echo_needle', n: 30, near: 3.0, cap: [24] },
  { name: 'skill2A', start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'A', cap: [24] },
  { name: 'skill2B', start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'B', cap: [24] },
  { name: 'skill2C', start: 'Digit2', kind: 'chime_storm', n: 100, near: 1.6, storm: 'C', cap: [24] },
  { name: 'skill3', start: 'Digit3', kind: 'resonant_knot', n: 40, near: 1.8, cap: [24] },
  { name: 'ult', start: 'ult', kind: 'lumen_loom', n: 50, near: 2.0, cap: [24] },
];
const pick = (names) => (names ? EFFECTS.filter((e) => names.split(',').includes(e.name)) : EFFECTS);

// in-page helpers shared by the modes
const HELPERS = () => {
  const S = window.__synes, QA = window.__synesQA;
  const press = (code) => { if (code === 'ult') document.querySelector('#btn-ult').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); else { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); } };
  // put the player in front of the nearest enemy (a picture test, not a rules test: identical in every run)
  const place = (near, boss, lat = 0) => {
    const w = S.world, p = w.player;
    const e = w.actors.filter((a) => a.kind !== 'player' && a.alive && (boss ? a.kind === 'prismback' : a.kind !== 'prismback')).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (e) { e.hp = e.maxHp = 99999; p.x = e.x + lat; p.z = e.z + near; } p.fx = 0; p.fz = -1; if (e && lat) { const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz); p.fx = dx / l; p.fz = dz / l; } p.hp = p.maxHp; QA.stepTicks(2); // lat: stand to the side so the hero does not cover the hit (the camera looks along -z)
    return !!e;
  };
  const info = () => { const r = S.view.renderer.info; return { calls: r.render.calls, tris: r.render.triangles }; };
  window.__r2 = { press, place, info };
};

// ---------------------------------------------------------------- renderer
if (mode === 'renderer') {
  const { ctx, page } = await open(GAME('medium'), 'medium');
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 120000 });
  RENDERER = await rendererOf(page);
  console.log('RENDERER', RENDERER);
  saveJson(`renderer-${gpuArg}.json`, { profile: gpuArg, args: gpuArg === 'gpu' ? GPU_ARGS : LAUNCH_ARGS, UNMASKED_RENDERER_WEBGL: RENDERER, isReal: gpuArg === 'gpu' ? !/swiftshader|llvmpipe|software/i.test(RENDERER) : false });
  await ctx.close();
}

// ---------------------------------------------------------------- budget
if (mode === 'budget') {
  // DES-007 §3.4 whole-frame ceilings (the player VFX share on top of the frame: Low +3 / Medium +5, and the whole frame Low 56 / Medium 60 draw calls)
  const CEIL = { low: 56, medium: 60 }, DELTA_CEIL = { low: 3, medium: 5 };
  const BASE = EFFECTS.filter((e) => e.name !== 'skill2B' && e.name !== 'skill2C');
  const rows = {};
  for (const tier of TIERS) {
    const runs = {};
    for (const flag of (process.env.FLAGS || 'off,off2,v2,v2B,v2C').split(',')) { // FLAGS=off,v2 for a short SwiftShader run
      const v2 = flag.startsWith('v2');
      const q = GAME(tier, flag === 'off' || flag === 'off2' ? '' : `&fx=v2${flag === 'v2B' ? '&storm=B' : flag === 'v2C' ? '&storm=C' : ''}`);
      const { ctx, page } = await open(q, tier);
      await page.waitForFunction((v) => window.__synes?.state === 'playing' && window.__synesQA && (!v || window.__fxV2), v2, { timeout: 120000 });
      await page.evaluate(HELPERS);
      if (RENDERER === '?') RENDERER = await rendererOf(page);
      await page.evaluate(() => window.__synesQA.stepTicks(30));
      runs[flag] = {};
      for (const E of BASE) {
        const r = await page.evaluate(async (E) => {
          const w = window.__synes.world, QA = window.__synesQA, H = window.__r2, rows = [];
          H.place(E.near, false); H.press(E.start); QA.stepTicks(1);
          if (!w.ns.action || w.ns.action.kind !== E.kind) return { err: `did not start (${w.ns.action?.kind})` };
          for (let k = 0; k < E.n; k++) {
            if (E.presses && E.presses.includes(k)) H.press('KeyJ');
            const i = H.info(), sn = window.__fxV2?.snapshot(); let same = null;
            if (sn) { const c = window.__fxV2.calls(); same = { dCalls: c.withFx.calls - c.without.calls, dTris: c.withFx.tris - c.without.tris, callsWith: c.withFx.calls, callsWithout: c.without.calls }; }
            rows.push({ k, calls: i.calls, tris: i.tris, fx: sn ? sn.tris : 0, same });
            QA.stepTicks(1);
          }
          QA.stepTicks(60);
          return { rows };
        }, E);
        if (r.err) { check(`${tier} ${flag} ${E.name}: started`, false, r.err); continue; }
        runs[flag][E.name] = r.rows;
        if ((flag === 'v2B' || flag === 'v2C') && E.name === 'skill2A') break; // B / C: only the storm differs
      }
      if (v2) { const sn = await page.evaluate(() => window.__fxV2.snapshot()); runs[flag].__snap = { maxTris: sn.maxTris, cap: sn.cap, refused: sn.refused }; }
      await ctx.close();
    }
    const eff = {};
    const mk = (name, offS, onS, offS2) => {
      if (!offS || !onS) return;
      let dcCross = -99, dtCross = -1e9, offMaxCalls = 0, onMaxCalls = 0, offMaxTris = 0, onMaxTris = 0, fxMax = 0, sameC = -99, sameT = -1e9, noiseC = 0, noiseT = 0, kC = 0;
      offS.forEach((o, i) => {
        const v = onS[i]; if (!v) return;
        if (v.calls - o.calls > dcCross) { dcCross = v.calls - o.calls; kC = i; } dtCross = Math.max(dtCross, v.tris - o.tris);
        offMaxCalls = Math.max(offMaxCalls, o.calls); onMaxCalls = Math.max(onMaxCalls, v.calls); offMaxTris = Math.max(offMaxTris, o.tris); onMaxTris = Math.max(onMaxTris, v.tris); fxMax = Math.max(fxMax, v.fx);
        if (v.same) { sameC = Math.max(sameC, v.same.dCalls); sameT = Math.max(sameT, v.same.dTris); }
        const o2 = offS2?.[i]; if (o2) { noiseC = Math.max(noiseC, Math.abs(o2.calls - o.calls)); noiseT = Math.max(noiseT, Math.abs(o2.tris - o.tris)); }
      });
      eff[name] = { sameFrameDeltaCallsMax: sameC, sameFrameDeltaTrisMax: sameT, crossRunDeltaCallsMax: dcCross, atK: kC, crossRunDeltaTrisMax: dtCross, controlNoiseCallsMax: noiseC, controlNoiseTrisMax: noiseT, offMaxCalls, onMaxCalls, offMaxTris, onMaxTris, fxTrisMax: fxMax, ceilingCalls: CEIL[tier] ?? null, deltaCeiling: DELTA_CEIL[tier] ?? null, baselineOverCeiling: CEIL[tier] ? offMaxCalls > CEIL[tier] : null, withFxOverCeiling: CEIL[tier] ? onMaxCalls > CEIL[tier] : null, sameFrameWithinDeltaCeiling: DELTA_CEIL[tier] != null ? sameC <= DELTA_CEIL[tier] : null };
    };
    for (const E of BASE) mk(E.name, runs.off[E.name], runs.v2[E.name], runs.off2?.[E.name]);
    mk('skill2B', runs.off.skill2A, runs.v2B?.skill2A, runs.off2?.skill2A); mk('skill2C', runs.off.skill2A, runs.v2C?.skill2A, runs.off2?.skill2A);
    rows[tier] = { effects: eff, snaps: Object.fromEntries(Object.entries(runs).filter(([f]) => f.startsWith('v2')).map(([f, r]) => [f, r.__snap])), series: runs };
    for (const [n, v] of Object.entries(eff)) console.log(tier.padEnd(6), n.padEnd(8), `same-frame delta calls ${v.sameFrameDeltaCallsMax} tris ${v.sameFrameDeltaTrisMax} · cross-run calls ${v.crossRunDeltaCallsMax} (control noise ${v.controlNoiseCallsMax}) · frame calls off ${v.offMaxCalls} / on ${v.onMaxCalls} · fx ${v.fxTrisMax}/${v.ceilingCalls ?? '-'}${v.baselineOverCeiling ? ' BASELINE-OVER-CEILING' : ''}`);
  }
  saveJson(`budget-${gpuArg}.json`, { renderer: RENDERER, profile: gpuArg, note: 'same-frame delta = the same frame drawn with and without the fx-v2 mesh (the flag cost itself); cross-run = flag-on run minus flag-off run at the same tick (the default game has its own clock-driven effects: controlNoise = off minus a second off run); absolute calls are the WHOLE frame: the game is already over the DES-007 ceilings (an existing baseline violation, not PASS)', tiers: Object.fromEntries(Object.entries(rows).map(([t, r]) => [t, { effects: r.effects, snaps: r.snaps }])) });
  saveJson(`budget-${gpuArg}-series.json`, { renderer: RENDERER, profile: gpuArg, tiers: Object.fromEntries(Object.entries(rows).map(([t, r]) => [t, r.series])) });
  for (const [t, r] of Object.entries(rows)) {
    for (const [f, sn] of Object.entries(r.snaps)) check(`${t} ${f}: the batch never refused triangles`, sn.refused === 0, `max ${sn.maxTris} / cap ${sn.cap}`);
    for (const [n, v] of Object.entries(r.effects)) check(`${t} ${n}: the fx-v2 batch itself costs at most +1 draw call in the same frame`, v.sameFrameDeltaCallsMax <= 1, `+${v.sameFrameDeltaCallsMax} calls, +${v.sameFrameDeltaTrisMax} tris`);
  }
}

// ---------------------------------------------------------------- timing
if (mode === 'timing') {
  const tier = TIERS[0];
  const variants = { off: '', off2: '', v2: '&fx=v2', v2all: '&fx=v2&storm=B&streaks=1&fxhooks=1' };
  const logs = {};
  for (const [name, extra] of Object.entries(variants)) {
    const { ctx, page } = await open(GAME(tier, extra), tier);
    await page.waitForFunction((v2) => window.__synes?.state === 'playing' && window.__synesQA && (!v2 || window.__fxV2), name.startsWith('v2'), { timeout: 120000 });
    await page.evaluate(HELPERS);
    if (RENDERER === '?') RENDERER = await rendererOf(page);
    logs[name] = await page.evaluate(async () => {
      const S = window.__synes, w = S.world, QA = window.__synesQA, H = window.__r2, rows = [];
      const snap = (tag) => {
        const a = w.ns.action, p = w.player, hp = w.actors.map((x) => Math.round(x.hp * 1000) / 1000).join(','), model = S.view.playerModel(w);
        let pose = 0; if (model) { model.updateMatrixWorld(true); model.traverse((o) => { pose += o.matrixWorld.elements[12] * 1.3 + o.matrixWorld.elements[13] * 1.7 + o.matrixWorld.elements[14] * 2.3; }); }
        rows.push([tag, w.tick, a ? `${a.kind}/${a.step ?? 0}/${a.start}` : '-', Math.round(p.x * 1e4) / 1e4, Math.round(p.z * 1e4) / 1e4, Math.round(p.hp * 1e3) / 1e3, hp, Math.round(pose * 1e3) / 1e3, (w.ns.cd ? JSON.stringify(w.ns.cd) : '')].join('|'));
      };
      QA.stepTicks(30);
      const plan = [['KeyJ', 40, [6, 17]], ['KeyK', 20, []], ['Digit1', 30, []], ['Digit3', 40, []], ['Digit2', 100, []], ['ult', 50, []]];
      for (const [key, n, presses] of plan) {
        H.place(1.7, false); H.press(key); QA.stepTicks(1);
        for (let k = 0; k < n; k++) { if (presses.includes(k)) H.press('KeyJ'); snap(`${key}:${k}`); QA.stepTicks(1); }
        QA.stepTicks(50);
      }
      return rows;
    });
    await ctx.close();
  }
  const eq = (a, b) => { let first = -1; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { first = i; break; } return first; };
  const cmp = {};
  for (const n of ['off2', 'v2', 'v2all']) { const i = eq(logs.off, logs[n]); cmp[n] = { identicalTo: 'off', rows: logs[n].length, firstDifference: i, ...(i >= 0 ? { off: logs.off[i], other: logs[n][i] } : {}) }; }
  // the sim columns alone (without the pose number, which reads the animation mixer's clock)
  const simOnly = (r) => r.split('|').filter((_, i) => i !== 7).join('|');
  for (const n of ['off2', 'v2', 'v2all']) { const a = logs.off.map(simOnly), b = logs[n].map(simOnly); const i = eq(a, b); cmp[n].simOnlyFirstDifference = i; if (i >= 0) { cmp[n].simOnlyOff = a[i]; cmp[n].simOnlyOther = b[i]; } }
  saveJson(`timing-${gpuArg}.json`, { renderer: RENDERER, profile: gpuArg, tier, rows: logs.off.length, compare: cmp });
  for (const n of ['v2', 'v2all']) check(`timing: sim + hit markers identical, flag off vs ${n}`, cmp[n].simOnlyFirstDifference === -1, JSON.stringify(cmp[n]).slice(0, 200));
  console.log('control (off vs off again):', JSON.stringify(cmp.off2).slice(0, 220));
  saveJson(`timing-${gpuArg}-rows.json`, logs);
}

// ---------------------------------------------------------------- px (spark group size)
if (mode === 'px') {
  const res = {};
  for (const tier of TIERS) for (const E of pick(process.env.PXEFF || 'combo,skill1,skill2A,skill3,ult')) for (const [near, lat] of (process.env.PXQUICK ? [[E.near, 0], [E.near, 1.5]] : [[1.1, 0], [E.near, 0], [3.4, 0], [E.near, 1.5], [1.1, -1.5]])) {
    const { ctx, page } = await open(GAME(tier, '&fx=v2'), tier); // a new page per run: the skills' cooldowns start fresh
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA && window.__fxV2, null, { timeout: 120000 });
    await page.evaluate(HELPERS);
    if (RENDERER === '?') RENDERER = await rendererOf(page);
    await page.evaluate(() => { window.__synesQA.stepTicks(30); window.__fxV2.only('spark'); });
    const r = await page.evaluate(async ([E, near, lat]) => {
      const S = window.__synes, w = S.world, v = S.view, QA = window.__synesQA, H = window.__r2, cv = v.renderer.domElement, W = cv.width, Hh = cv.height;
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = Hh; const g = c2.getContext('2d', { willReadFrequently: true });
      const grab = () => { g.drawImage(cv, 0, 0); return g.getImageData(0, 0, W, Hh).data; };
      const fxm = v.scene.getObjectByName('fx-v2');
      H.place(near, false, lat); H.press(E.start); QA.stepTicks(1);
      if (!w.ns.action || w.ns.action.kind !== E.kind) return { err: `did not start (${w.ns.action?.kind})` };
      const per = []; let fxFrames = 0;
      for (let k = 0; k < E.n; k++) {
        if (E.presses && E.presses.includes(k)) H.press('KeyJ');
        const a = w.ns.action, step = a && a.kind === 'attack' ? a.step ?? 0 : 0;
        fxm.visible = true; v.renderer.render(v.scene, v.camera); const fxT = window.__fxV2.snapshot().tris; if (fxT > 0) fxFrames++; const on = grab().slice();
        const obr = v.scene.onBeforeRender; v.scene.onBeforeRender = () => {}; fxm.visible = false; v.renderer.render(v.scene, v.camera); const off = grab(); v.scene.onBeforeRender = obr; fxm.visible = true;
        // the pixels the spark groups change (threshold sum|dRGB| > 12), grouped into one cluster per hit: a 4 px dilation joins the sparks of one hit, and the bbox of the largest cluster is that hit's size
        const m = new Uint8Array(W * Hh); let n = 0;
        for (let i = 0; i < W * Hh; i++) { const j = i * 4; if (Math.abs(on[j] - off[j]) + Math.abs(on[j + 1] - off[j + 1]) + Math.abs(on[j + 2] - off[j + 2]) > 12) { m[i] = 1; n++; } }
        if (n) {
          const D = 4, dil = new Uint8Array(W * Hh);
          for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) for (let dy = -D; dy <= D; dy++) for (let dx = -D; dx <= D; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < Hh && xx >= 0 && xx < W) dil[yy * W + xx] = 1; }
          const lab = new Int32Array(W * Hh); let nl = 0, best = null;
          for (let i0 = 0; i0 < W * Hh; i0++) {
            if (!dil[i0] || lab[i0]) continue;
            nl++; const st = [i0]; lab[i0] = nl; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, cnt = 0;
            while (st.length) {
              const i = st.pop(), x = i % W, y = (i / W) | 0;
              if (m[i]) { cnt++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
              for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < W && yy >= 0 && yy < Hh) { const k2 = yy * W + xx; if (dil[k2] && !lab[k2]) { lab[k2] = nl; st.push(k2); } } }
            }
            if (cnt && (!best || Math.max(x1 - x0, y1 - y0) > Math.max(best.w, best.h))) best = { w: x1 - x0 + 1, h: y1 - y0 + 1, n: cnt };
          }
          if (best) per.push({ k, step, w: best.w, h: best.h, n, clusters: nl, fxT });
        }
        QA.stepTicks(1);
      }
      return { per, fxFrames, css: cv.clientWidth / 844 };
    }, [E, near, lat]);
    await ctx.close();
    if (r.err) { check(`px ${tier} ${E.name} near ${near}: started`, false, r.err); continue; }
    // the cap for each step: combo 1 / 2 = 18 px, combo 3 / skills / ult = 24 px (DES-007 §8.4.5); the bbox of any frame of any hit counts
    const rows = r.per.map((p) => ({ ...p, cap: E.name === 'combo' ? E.cap[p.step] ?? 24 : 24 }));
    const worst = rows.reduce((m, p) => (Math.max(p.w, p.h) / p.cap > m.ratio ? { ratio: Math.max(p.w, p.h) / p.cap, ...p } : m), { ratio: 0 });
    (res[tier] ||= {})[`${E.name}@${near}${lat ? '/lat' + lat : ''}`] = { frames: rows.length, fxFrames: r.fxFrames, worst, maxW: Math.max(0, ...rows.map((p) => p.w)), maxH: Math.max(0, ...rows.map((p) => p.h)), rows };
    console.log(tier.padEnd(6), E.name.padEnd(8), 'near', String(near).padEnd(4), 'lat', String(lat).padEnd(4), `frames ${rows.length} (fx on ${r.fxFrames})  worst bbox ${worst.w ?? 0} x ${worst.h ?? 0} px (cap ${worst.cap ?? '-'}) step ${worst.step ?? '-'} @k${worst.k ?? '-'}`);
  }
  saveJson(`px-${gpuArg}.json`, { renderer: RENDERER, profile: gpuArg, viewport: VIEW, S: 1, note: 'bbox of the largest cluster of pixels the spark group changes (fx-v2 on minus off, `only(spark)`), threshold sum|dRGB| > 12, 4 px dilation to join the sparks of one hit; all frames of every hit; the ninja-fx batch is in both frames and cancels', res });
  for (const [t, d] of Object.entries(res)) {
    for (const [k, v] of Object.entries(d)) check(`px ${t} ${k}: within its cap (${v.frames} frames measured)`, Math.max(v.maxW, v.maxH) <= (v.worst.cap ?? 24), `${v.maxW} x ${v.maxH} px, cap ${v.worst.cap ?? '-'}`);
    // every group must really have been measured at least once (a hit with the spark in view: standing to the side, the hero does not cover it)
    for (const name of new Set(Object.keys(d).map((k) => k.split('@')[0]))) { const m = Object.entries(d).filter(([k]) => k.split('@')[0] === name).reduce((a, [, v]) => a + v.frames, 0); if (name === 'skill1') check(`px ${t} skill1: v2 draws NO spark on a needle hit (DES-007 §8.4.5: the needle's own point from ninja-fx only; ${m} v2 frames)`, m === 0); else check(`px ${t} ${name}: a spark group was actually measured (hits happened, ${m} frames)`, m > 0); }
  }
}

// ---------------------------------------------------------------- colour (reserved orange / red)
if (mode === 'colour') {
  const sceneNames = (more || 'field,sand,boss').split(',');
  const effNames = process.env.EFFS || 'combo,dodge,skill1,skill2A,skill2B,skill2C,skill3,ult';
  const summary = {};
  for (const tier of TIERS) for (const scene of sceneNames) for (const E of pick(effNames)) {
    const boss = scene === 'boss';
    const { ctx, page } = await open(GAME(tier, `&fx=v2${E.storm ? '&storm=' + E.storm : ''}`) + SCENES[scene], tier);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA && window.__fxV2, null, { timeout: 120000 });
    await page.evaluate(HELPERS);
    if (RENDERER === '?') RENDERER = await rendererOf(page);
    const r = await page.evaluate(async ([E, boss]) => {
      const S = window.__synes, w = S.world, v = S.view, QA = window.__synesQA, H = window.__r2, cv = v.renderer.domElement, W = cv.width, Hh = cv.height, N = W * Hh;
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = Hh; const g = c2.getContext('2d', { willReadFrequently: true });
      const grab = () => { g.drawImage(cv, 0, 0); return g.getImageData(0, 0, W, Hh).data.slice(); };
      QA.stepTicks(30); H.place(E.near, boss);
      const p = w.player, e = w.actors.filter((a) => a.kind !== 'player' && a.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      // a circle telegraph (r 3.2), 1.5 m ahead of the player, kept alive by the harness (QA injection, not a sim change)
      const T = { id: w.nextId++, owner: e ? e.id : 0, atk: { id: 'hop', nameTh: 'qa', shape: 'circle', windup: 1, dmg: 0, r: 3.2, tipTh: '' }, enemyTh: 'qa', shape: 'circle', x: p.x, z: p.z - 1.5, dx: 0, dz: -1, r: 3.2, w: 0, cos: 0, t: 9, total: 9, area: false };
      w.tele.push(T);
      H.press(E.start); QA.stepTicks(1);
      if (!w.ns.action || w.ns.action.kind !== E.kind) return { err: `did not start (${w.ns.action?.kind})` };
      const fxm = v.scene.getObjectByName('fx-v2');
      const reserved = (d, i) => { const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dl = mx - mn; if (mx < 0.5 || dl / mx < 0.6) return 0; let h; if (mx === r) h = 60 * (((gg - b) / dl + 6) % 6); else if (mx === gg) h = 60 * ((b - r) / dl + 2); else h = 60 * ((r - gg) / dl + 4); return (Math.abs(h - 24) <= 15 || Math.min(Math.abs(h - 348), 360 - Math.abs(h - 348)) <= 15) ? 1 : 0; };
      const hsv = (d, i) => { const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dl = mx - mn; let h = 0; if (dl > 0) { if (mx === r) h = 60 * (((gg - b) / dl + 6) % 6); else if (mx === gg) h = 60 * ((b - r) / dl + 2); else h = 60 * ((r - gg) / dl + 4); } return [h, mx ? dl / mx : 0, mx]; };
      const bandDist = (h) => Math.min(Math.abs(h - 24), 360 - Math.abs(h - 24), Math.abs(h - 348), 360 - Math.abs(h - 348)) - 15; // degrees outside the band (<= 0: inside)
      const renderWith = (fxOn, tele, only) => {
        const was = fxm.visible; const obr = v.scene.onBeforeRender; if (!fxOn) v.scene.onBeforeRender = () => {}; fxm.visible = fxOn; const hasT = w.tele.includes(T); if (!tele && hasT) w.tele.splice(w.tele.indexOf(T), 1); if (tele && !hasT) w.tele.push(T);
        const bg = v.scene.background, fog = v.scene.fog, vis = [];
        if (only) { for (const c of v.scene.children) { vis.push([c, c.visible]); if (c !== fxm) c.visible = false; } v.scene.background = null; v.scene.fog = null; v.renderer.setClearColor(0x000000, 1); }
        if (only) v.renderer.render(v.scene, v.camera); else v.render(w, 1, 0); const d = grab(); v.scene.onBeforeRender = obr;
        for (const [c, s] of vis) c.visible = s; v.scene.background = bg; v.scene.fog = fog; fxm.visible = was; if (!w.tele.includes(T)) w.tele.push(T);
        return d;
      };
      const rows = []; let worst = null;
      for (let k = 0; k < E.n; k++) {
        if (E.presses && E.presses.includes(k)) H.press('KeyJ');
        T.t = 9; if (!w.tele.includes(T)) w.tele.push(T);
        const a = renderWith(true, true, false), b = renderWith(false, true, false), c = renderWith(false, false, false);
        // the telegraph mask: where the telegraph itself changes the frame (no fx), dilated by 2 px
        const m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = (Math.abs(b[i * 4] - c[i * 4]) + Math.abs(b[i * 4 + 1] - c[i * 4 + 1]) + Math.abs(b[i * 4 + 2] - c[i * 4 + 2])) > 6 ? 1 : 0;
        const md = new Uint8Array(N); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < Hh && xx >= 0 && xx < W) md[yy * W + xx] = 1; }
        const ra = new Uint8Array(N), rb = new Uint8Array(N); let sa = 0, sb = 0, outA = 0, outB = 0;
        for (let i = 0; i < N; i++) { ra[i] = reserved(a, i * 4); rb[i] = reserved(b, i * 4); if (!md[i]) { outA += ra[i]; outB += rb[i]; } }
        let t2 = 0, t3 = 0, t3v = 0, t3s = 0, t3h = 0, t4 = 0, base = 0, gone = 0; const marks = [];
        let d = null;
        for (let i = 0; i < N; i++) {
          if (md[i]) continue;
          if (rb[i]) { base++; if (!ra[i]) gone++; continue; }
          if (!ra[i]) continue;
          if (!d) d = renderWith(true, false, true); // the effect alone over black (only if something is new in this frame)
          const x = i % W, y = (i / W) | 0; let nb = 0;
          for (let dy = -1; dy <= 1 && !nb; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < Hh && xx >= 0 && xx < W && rb[yy * W + xx]) { nb = 1; break; } }
          let nearMask = 0; for (let dy = -3; dy <= 3 && !nearMask; dy += 3) for (let dx = -3; dx <= 3; dx += 3) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < Hh && xx >= 0 && xx < W && m[yy * W + xx]) { nearMask = 1; break; } }
          const own = reserved(d, i * 4);
          // 2 = the effect's own colour is in the band; 4 = within one pixel of an existing reserved pixel / near the telegraph edge (a measurement edge effect); 3 = a normal material lit / blended into the band by the effect
          // 3 is split by what the effect changed in an existing pixel: 3v = a dark band-hue material (V < 0.5) lit to V >= 0.5; 3s = saturation crossed 0.6; 3h = the hue moved into the band by more than 2.5 deg.
          // 4 also takes a pixel whose base hue is within 4 deg of the band edge and moved <= 2.5 deg (an 8-bit rounding flip at the edge of the rule)
          const hb = hsv(b, i * 4), ha = hsv(a, i * 4), dh = Math.min(Math.abs(ha[0] - hb[0]), 360 - Math.abs(ha[0] - hb[0]));
          const edgeFlip = !own && dh <= 2.5 && bandDist(hb[0]) <= 4 && bandDist(hb[0]) > -4;
          const sub = hb[2] < 0.5 && bandDist(hb[0]) <= 0 ? 'v' : hb[1] < 0.6 && bandDist(hb[0]) <= 0 ? 's' : 'h';
          const cls = own ? 2 : (nb || nearMask || edgeFlip) ? 4 : 3;
          if (cls === 2) t2++; else if (cls === 3) { t3++; if (sub === 'v') t3v++; else if (sub === 's') t3s++; else t3h++; } else t4++;
          if (marks.length < 600) marks.push([x, y, cls, a[i * 4], a[i * 4 + 1], a[i * 4 + 2], b[i * 4], b[i * 4 + 1], b[i * 4 + 2], d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
        }
        let tb = 0, ta = 0, chg = 0, mk = 0;
        for (let i = 0; i < N; i++) if (m[i]) { mk++; chg += Math.abs(a[i * 4] - b[i * 4]) + Math.abs(a[i * 4 + 1] - b[i * 4 + 1]) + Math.abs(a[i * 4 + 2] - b[i * 4 + 2]); if (rb[i]) { tb++; if (ra[i]) ta++; } }
        const row = { teleBandKept: tb ? +(ta / tb).toFixed(4) : null, teleBandPx: tb, teleMeanChange: mk ? +(chg / mk / 3).toFixed(2) : 0, k, tick: w.tick, baseline: base, new2: t2, new3: t3, new3v: t3v, new3s: t3s, new3h: t3h, new4: t4, gone, outOn: outA, outOff: outB, mask: md.reduce((s, x) => s + x, 0), fxTris: window.__fxV2.snapshot().tris };
        rows.push(row);
        const score = t2 * 1000 + t3 * 10 + t4;
        if (score > 0 && (!worst || score > worst.score)) worst = { score, k, marks, png: cv.toDataURL('image/jpeg', 0.9) };
        QA.stepTicks(1);
      }
      return { rows, worst: worst ? { k: worst.k, marks: worst.marks, png: worst.png } : null };
    }, [E, boss]);
    if (r.err) { console.log(tier, scene, E.name, r.err); await ctx.close(); continue; }
    const mx = (f) => Math.max(0, ...r.rows.map((x) => x[f]));
    const kept = r.rows.filter((x) => x.teleBandKept !== null).map((x) => x.teleBandKept), sm = { baselineMax: mx('baseline'), new2Max: mx('new2'), new3Max: mx('new3'), new4Max: mx('new4'), new2Sum: r.rows.reduce((s, x) => s + x.new2, 0), new3Sum: r.rows.reduce((s, x) => s + x.new3, 0), new3vSum: r.rows.reduce((s, x) => s + x.new3v, 0), new3sSum: r.rows.reduce((s, x) => s + x.new3s, 0), new3hSum: r.rows.reduce((s, x) => s + x.new3h, 0), new4Sum: r.rows.reduce((s, x) => s + x.new4, 0), teleBandKeptMin: kept.length ? Math.min(...kept) : null, teleMeanChangeMax: mx('teleMeanChange'), goneMax: mx('gone'), ticks: r.rows.length, maskMax: mx('mask') };
    (summary[tier] ||= {})[`${scene}/${E.name}`] = sm;
    console.log(tier.padEnd(6), scene.padEnd(5), E.name.padEnd(8), JSON.stringify(sm));
    if (r.worst) { saveData(`colour-${gpuArg}-${tier}-${scene}-${E.name}-k${r.worst.k}.jpg`, r.worst.png); saveJson(`colour-${gpuArg}-${tier}-${scene}-${E.name}-k${r.worst.k}-marks.json`, r.worst.marks); }
    saveJson(`colour-${gpuArg}-${tier}-${scene}-${E.name}-rows.json`, r.rows);
    await ctx.close();
  }
  saveJson(`colour-${gpuArg}-summary-${tiersArg.replace(/,/g, '_')}-${(more || 'all').replace(/,/g, '_')}.json`, { renderer: RENDERER, profile: gpuArg, rule: 'hue 24 deg or 348 deg +-15, S >= 0.6, V >= 0.5, outside the telegraph mask (dilated 2 px), no tolerance', classes: { baseline: '1: reserved px that exist with the fx batch hidden', new2: '2: new px whose effect-only colour (over black) is itself in the band', new3: '3: new px whose effect-only colour is outside the band: an existing material pushed into the band by the blended light', new4: '4: new px next to an existing reserved px or the telegraph edge: a measurement / classification edge effect' }, summary });
}

// ---------------------------------------------------------------- restart: GPU resources and the batch after pause -> restart, with every flag on
if (mode === 'restart') {
  const tier = TIERS[0], rounds = Number(more) || 6, flags = '&fx=v2&storm=B&streaks=1&fxhooks=1';
  const { ctx, page } = await open(`ruleset=ninja-roam-1&offline&autostart&seed=4&placeholder&debug&q=${tier}&qafreeze${flags}`, tier);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__fxV2, null, { timeout: 120000 });
  await page.evaluate(HELPERS);
  RENDERER = await rendererOf(page);
  const rows = [];
  for (let n = 0; n <= rounds; n++) {
    if (n) {
      await page.evaluate(() => { window.__old = window.__synes.world; });
      await page.click('#btn-pause'); await page.click('#btn-restart');
      await page.waitForFunction(() => window.__synes.world !== window.__old, null, { timeout: 90000 });
      await page.evaluate(() => { window.__old = null; window.__synesQA.stepTicks(60); });
    }
    // use the effects every round (ult, skill 2, skill 3, a combo), so the batch, the kit and the streaks are all in play before the numbers are read
    const m = await page.evaluate(async () => {
      const QA = window.__synesQA, H = window.__r2, S = window.__synes;
      for (const [key, ticks] of [['KeyJ', 20], ['Digit3', 40], ['Digit2', 60], ['ult', 50]]) { H.place(1.8, false); H.press(key); QA.stepTicks(ticks); QA.stepTicks(60); }
      const i = S.view.renderer.info, sn = window.__fxV2.snapshot();
      return { ...i.memory, programs: i.programs?.length, fxTris: sn.tris, fxRefused: sn.refused, fxMax: sn.maxTris, storm: sn.aoe, streaks: sn.streaks, heap: performance.memory ? performance.memory.usedJSHeapSize : null };
    });
    rows.push(m); console.log(`round ${n}`, JSON.stringify(m));
  }
  const grows = rows.some((r, i) => i > 1 && (r.textures > rows[1].textures || r.geometries > rows[1].geometries || r.programs > rows[1].programs));
  check('restart with fx=v2 + storm=B + streaks + fxhooks: textures / geometries / programs do not grow after round 1', !grows, JSON.stringify({ first: rows[1], last: rows[rows.length - 1] }));
  check('restart: the batch is empty after the effects and never refused', rows.every((r) => r.fxTris === 0 && r.fxRefused === 0), 'tris ' + rows.map((r) => r.fxTris).join(','));
  saveJson(`restart-${gpuArg}.json`, { renderer: RENDERER, profile: gpuArg, tier, flags, rounds: rows });
  await ctx.close();
}

// ---------------------------------------------------------------- lab (404 + effects at the busiest tick)
if (mode === 'lab') {
  const tier = TIERS[0];
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 }), page = await ctx.newPage();
  const bad = [], cons = [], cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
  const reqs = new Map();
  cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, e.request.url));
  cdp.on('Network.responseReceived', (e) => { if (e.response.status >= 400) bad.push({ status: e.response.status, url: e.response.url, type: e.type }); });
  cdp.on('Network.loadingFailed', (e) => bad.push({ failed: reqs.get(e.requestId), err: e.errorText }));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((t) => { try { localStorage.setItem('synes.quality', t); } catch { /* */ } }, tier);
  await page.goto(`${base}/?vfxlab=1&qafreeze&q=${tier}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__vfxLab, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  RENDERER = await rendererOf(page);
  const nums = {};
  for (const fx of await page.evaluate(() => window.__vfxLab.effects())) for (const t of ['low', 'medium', 'high']) {
    await page.evaluate(([f, t]) => { window.__vfxLab.tier(t); window.__vfxLab.select(f); }, [fx, t]);
    const busy = await page.evaluate(() => window.__vfxLab.busiest()), split = await page.evaluate(() => window.__vfxLab.calls());
    nums[`${fx}/${t}`] = { busiestTick: busy.tick, fxTris: busy.fxTris, cap: busy.cap, refused: busy.refused, calls: split.withFx.calls, callsWithout: split.without.calls };
    check(`lab ${fx} ${t}: under the cap, +1 call at most`, busy.refused === 0 && busy.fxTris <= busy.cap && split.withFx.calls - split.without.calls <= 1, `${busy.fxTris}/${busy.cap} @${busy.tick}, calls ${split.without.calls} -> ${split.withFx.calls}`);
  }
  saveJson(`lab-${gpuArg}.json`, { renderer: RENDERER, profile: gpuArg, httpErrors: bad, console: cons, nums });
  console.log('HTTP >= 400 / failed:', JSON.stringify(bad)); console.log('console error/warning lines:', JSON.stringify(cons));
  check('lab: no HTTP 4xx/5xx and no failed request', bad.length === 0, JSON.stringify(bad));
  await ctx.close();
}

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length} PASS · renderer ${RENDERER}`);
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
