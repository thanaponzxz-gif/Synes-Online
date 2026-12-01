// QA + pictures for P-AB (VFX v2 prototype, `?fx=v2` / `?vfxlab=1`; flag only, NOT APPROVED).
//   game  : the same scripted fight twice (flags off = the default game, then `&fx=v2`), sim frozen and stepped tick by tick
//           (`?qafreeze` + __synesQA.stepTicks: identical inputs -> identical sim and camera), 6 frames per effect -> before/after strips;
//           draw calls / triangles / programs / textures at the busiest frames of both runs.
//   lab   : `?vfxlab=1`: the 7 concepts x Low/Medium/High at a fixed tick each, skill 2 variants A/B/C, the busiest frame's numbers.
//   ident : the default game (no flag) at fixed ticks: canvas hash + calls + triangles, to compare two servers (this branch vs main).
// Uses the placeholder hero (`?placeholder`) so the pictures can go in the public repo. Headless Edge = SwiftShader: PC numbers only.
// Usage: node tools/qa/fx-v2.mjs <base url> <out dir> game|lab|ident [low|medium|high] [extra query]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const base = process.argv[2] || 'http://127.0.0.1:5301';
const out = process.argv[3] || 'tools/qa/out/fx-v2';
const mode = process.argv[4] || 'game';
const tier = process.argv[5] || 'medium';
const extra = process.argv[6] ? '&' + process.argv[6] : '';
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const saveData = (file, d) => fs.writeFileSync(path.join(out, file), Buffer.from(d.split(',')[1], 'base64'));
const VIEW = { width: 844, height: 390 };

const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const errors = [];
async function open(query, t = tier) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((t) => {
    try { localStorage.setItem('synes.quality', t); } catch { /* storage blocked */ }
    // the same random numbers every load (scenery sparkles etc.), so two loads can be compared pixel for pixel
    let s = 0x9e3779b9; Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }, t);
  await page.goto(`${base}/?${query}`, { waitUntil: 'load' });
  return { ctx, page };
}
// in-page helpers: crop a frame around the player, a strip of frames, renderer numbers
const HELPERS = () => {
  window.__fx2 = {
    info() { const r = window.__synes.view.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, programs: r.programs?.length ?? 0, textures: r.memory.textures, geometries: r.memory.geometries }; },
    crop(cw, ch, up) {
      const v = window.__synes.view, w = window.__synes.world, cv = v.renderer.domElement, pr = cv.width / cv.clientWidth, at = { x: 0, y: 0, vis: false };
      v.project(w.player.x, 1.0, w.player.z, at);
      const x0 = Math.max(0, Math.min(cv.clientWidth - cw, at.x - cw / 2)), y0 = Math.max(0, Math.min(cv.clientHeight - ch, at.y - ch / 2 - up));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d').drawImage(cv, x0 * pr, y0 * pr, cw * pr, ch * pr, 0, 0, cw, ch);
      return c;
    },
    strip(frames, label) {
      const cw = frames[0].c.width, ch = frames[0].c.height, s = document.createElement('canvas'); s.width = cw * frames.length; s.height = ch + 18;
      const g = s.getContext('2d'); g.fillStyle = '#10142e'; g.fillRect(0, 0, s.width, s.height);
      frames.forEach((f, i) => { g.drawImage(f.c, i * cw, 18); g.fillStyle = '#fff'; g.font = '12px system-ui,sans-serif'; g.fillText(`${label} · ${f.k}`, i * cw + 6, 13); });
      return s.toDataURL('image/jpeg', 0.82);
    },
    hash() { const v = window.__synes.view, cv = v.renderer.domElement; return cv.toDataURL('image/png'); },
  };
};

if (mode === 'game') {
  // the script: [effect, how to start it, the frames (render ticks after its start), crop w, h, up]
  const EFFECTS = [
    { name: 'combo', start: 'KeyJ', again: [6, 17], kind: 'attack', ks: [3, 5, 8, 16, 29, 32], crop: [440, 250, 20], near: 1.6 },
    { name: 'finisher', start: 'KeyJ', again: [6, 17], kind: 'attack', step: 2, ks: [4, 6, 8, 9, 11, 14], crop: [440, 250, 20], near: 1.6, from: 'step2' },
    { name: 'dodge', start: 'KeyK', kind: 'dodge', ks: [1, 3, 5, 7, 9, 13], crop: [440, 250, 20], near: 3.5 },
    { name: 'skill1', start: 'Digit1', kind: 'echo_needle', ks: [3, 5, 6, 8, 10, 14], crop: [440, 250, 40], near: 3.0 },
    { name: 'skill2', start: 'Digit2', kind: 'chime_storm', ks: [6, 12, 28, 37, 60, 100], crop: [700, 360, 0], near: 1.6 },
    { name: 'skill3', start: 'Digit3', kind: 'resonant_knot', ks: [6, 12, 15, 17, 20, 26], crop: [560, 300, 20], near: 1.8 },
    { name: 'ult', start: 'ult', kind: 'lumen_loom', ks: [4, 9, 15, 21, 24, 34], crop: [640, 340, 10], near: 2.0 },
  ];
  const runs = {};
  for (const flag of ['off', 'v2']) {
    const { ctx, page } = await open(`ruleset=ninja-roam-1&offline&autostart&seed=7&placeholder&qafreeze${flag === 'v2' ? '&fx=v2' : ''}${extra}`);
    await page.waitForFunction((v2) => window.__synes?.state === 'playing' && window.__synesQA && (!v2 || window.__fxV2), flag === 'v2', { timeout: 90000 });
    await page.evaluate(HELPERS);
    await page.evaluate(() => window.__synesQA.stepTicks(30));
    const rows = {}, nums = {};
    for (const E of EFFECTS) {
      // put the player in front of the nearest small enemy (a picture test, not a rules test: identical in both runs)
      await page.evaluate((d) => {
        const w = window.__synes.world, p = w.player;
        const e = w.actors.filter((e) => e.kind !== 'player' && e.kind !== 'prismback' && e.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        if (e) { e.hp = e.maxHp = 9999; p.x = e.x; p.z = e.z + d; } p.fx = 0; p.fz = -1; p.hp = p.maxHp;
        window.__synesQA.stepTicks(2);
      }, E.near);
      const r = await page.evaluate(async (E) => {
        const w = window.__synes.world, QA = window.__synesQA, H = window.__fx2;
        const press = (code) => { if (code === 'ult') document.querySelector('#btn-ult').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); else { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); } };
        press(E.start); QA.stepTicks(1);
        let a = w.ns.action; if (!a || a.kind !== E.kind) return { err: `did not start (${a?.kind})` };
        const t0 = a.start, frames = [], numbers = []; let n = 0, best = null;
        const want = new Set(E.ks);
        let origin = E.from === 'step2' ? null : t0;
        for (let tick = 0; tick < 140; tick++) {
          const k0 = w.tick - t0; // ticks since the start of the first action
          if (E.again && E.again.includes(k0)) press('KeyJ');
          if (origin === null && w.ns.action?.kind === 'attack' && w.ns.action.step === 2) origin = w.ns.action.start;
          const k = origin === null ? -1 : w.tick - 1 - origin; // render tick of the effect (t = tick - 1 at alpha 1)
          if (want.has(k)) {
            want.delete(k); frames.push({ k, c: H.crop(...E.crop) });
            const i = H.info(), snap = window.__fxV2?.snapshot(); numbers.push({ k, ...i, fxTris: snap?.tris ?? null });
            if (!best || i.tris > best.tris) best = { k, ...i, split: window.__fxV2 ? window.__fxV2.calls() : null };
            if (!want.size) break;
          }
          QA.stepTicks(1); n++;
        }
        QA.stepTicks(45);
        return { strip: frames.length ? H.strip(frames, E.name) : null, got: frames.length, numbers, best };
      }, E);
      if (r.err) { check(`${flag} ${E.name}: started`, false, r.err); continue; }
      check(`${flag} ${E.name}: ${r.got}/${E.ks.length} frames`, r.got === E.ks.length);
      rows[E.name] = r.strip; nums[E.name] = { numbers: r.numbers, best: r.best };
    }
    if (flag === 'v2') {
      const snap = await page.evaluate(() => window.__fxV2.snapshot());
      check('v2 batch never refused triangles (under its tier cap)', snap.refused === 0 && snap.maxTris < snap.cap, `max ${snap.maxTris} / cap ${snap.cap}`);
      await page.evaluate(() => window.__synesQA.stepTicks(90));
      check('v2 batch empty after the effects', (await page.evaluate(() => window.__fxV2.snapshot().tris)) === 0);
    }
    runs[flag] = { rows, nums };
    await ctx.close();
  }
  // before / after: stack the two rows of each effect into one JPG
  const { ctx, page } = await open('placeholder&qafreeze');
  for (const E of EFFECTS) {
    const a = runs.off.rows[E.name], b = runs.v2.rows[E.name]; if (!a || !b) continue;
    const d = await page.evaluate(async ([a, b, name]) => {
      const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
      const [ia, ib] = await Promise.all([load(a), load(b)]), c = document.createElement('canvas'); c.width = ia.width + 70; c.height = ia.height + ib.height;
      const g = c.getContext('2d'); g.fillStyle = '#10142e'; g.fillRect(0, 0, c.width, c.height); g.drawImage(ia, 70, 0); g.drawImage(ib, 70, ia.height);
      g.fillStyle = '#fff'; g.font = 'bold 13px system-ui,sans-serif'; g.fillText('ก่อน', 8, ia.height / 2); g.fillText('(ปิดธง)', 8, ia.height / 2 + 16); g.fillText('หลัง', 8, ia.height + ib.height / 2); g.fillText('?fx=v2', 8, ia.height + ib.height / 2 + 16);
      return c.toDataURL('image/jpeg', 0.8);
    }, [a, b, E.name]);
    saveData(`game-${tier}-${E.name}.jpg`, d);
  }
  await ctx.close();
  const table = EFFECTS.map((E) => ({ effect: E.name, off: runs.off.nums[E.name]?.best ?? null, v2: runs.v2.nums[E.name]?.best ?? null }));
  fs.writeFileSync(path.join(out, `game-${tier}-numbers.json`), JSON.stringify({ tier, renderer: 'SwiftShader (headless Edge), PC only', table, frames: { off: runs.off.nums, v2: runs.v2.nums } }, null, 1));
  for (const row of table) {
    if (!row.off || !row.v2) continue;
    const s = row.v2.split; // the v2 run's own frame with and without the fx-v2 batch
    // the REQ-016 batch it replaces draws only during skills, so on basic attacks / dodge v2 can be +1 over the default frame
    // (DES-007 §3.4 ceiling +5 Medium / +3 Low for the player VFX: ninja-fx +1, notes +0/+1, fx-v2 +1 = +3 at most)
    check(`${row.effect}: fx-v2 adds at most 1 call, at most +1 over the default frame`, (!s || s.withFx.calls - s.without.calls <= 1) && row.v2.calls <= row.off.calls + 1, `default ${row.off.calls} / v2 ${row.v2.calls}${s ? ` (v2 batch off ${s.without.calls})` : ''} · tris ${row.off.tris} / ${row.v2.tris}`);
  }
} else if (mode === 'lab') {
  const { ctx, page } = await open('vfxlab=1&qafreeze');
  await page.waitForFunction(() => window.__vfxLab, null, { timeout: 90000 });
  await page.evaluate(() => window.__vfxLab.ui(false));
  // the moment of each concept shown in the tier comparison (its peak)
  const AT = { 'prismatic-slash': 27, 'crystal-burst': 7, 'arcane-storm': 47, 'meteor-rain': 45, 'crystal-starfall': 48, 'lumen-vortex': 30, 'signature-burst': 20 };
  const nums = {};
  for (const fx of Object.keys(AT)) {
    const shots = [];
    for (const t of ['low', 'medium', 'high']) {
      await page.evaluate((t) => window.__vfxLab.tier(t), t);
      await page.evaluate((f) => window.__vfxLab.select(f), fx);
      const busy = await page.evaluate(() => window.__vfxLab.busiest());
      const split = await page.evaluate(() => window.__vfxLab.calls());
      const [snap, shot] = await page.evaluate(([k, fx, t]) => { const snap = window.__vfxLab.seek(k), label = `${fx} · ${t} · tick ${k} · fx tris ${snap.fxTris}`; const cv = window.__synes?.view?.renderer.domElement ?? document.querySelector('#game'); const c = document.createElement('canvas'); c.width = 560; c.height = 259; const g = c.getContext('2d'); g.drawImage(cv, 0, 0, 560, 259); g.fillStyle = 'rgba(16,20,46,.8)'; g.fillRect(0, 0, 560, 18); g.fillStyle = '#fff'; g.font = '12px system-ui,sans-serif'; g.fillText(label, 6, 13); return [snap, c.toDataURL('image/jpeg', 0.85)]; }, [AT[fx], fx, t]);
      shots.push(shot);
      nums[`${fx}/${t}`] = { busiestTick: busy.tick, fxTris: busy.fxTris, cap: busy.cap, refused: busy.refused, calls: split.withFx.calls, callsWithout: split.without.calls, tris: split.withFx.tris, programs: split.withFx.programs, programsWithout: split.without.programs, textures: split.withFx.textures };
      check(`lab ${fx} ${t}: under the tier cap, +1 draw call at most`, busy.refused === 0 && split.withFx.calls - split.without.calls <= 1, `busiest tick ${busy.tick}: ${busy.fxTris}/${busy.cap} tris, calls ${split.without.calls} -> ${split.withFx.calls}`);
    }
    const d = await page.evaluate(async (list) => {
      const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
      const im = await Promise.all(list.map(load)), c = document.createElement('canvas'); c.width = im[0].width * im.length; c.height = im[0].height;
      const g = c.getContext('2d'); im.forEach((m, i) => g.drawImage(m, i * m.width, 0)); return c.toDataURL('image/jpeg', 0.8);
    }, shots);
    saveData(`lab-${fx}-LMH.jpg`, d);
  }
  // skill 2's three looks in the lab (Medium), 6 moments each
  await page.evaluate(() => { window.__vfxLab.tier('medium'); window.__vfxLab.select('skill2'); });
  for (const v of ['A', 'B', 'C']) {
    await page.evaluate((v) => window.__vfxLab.aoe(v), v);
    const shots = [];
    for (const k of [6, 14, 30, 38, 66, 104]) {
      shots.push(await page.evaluate(([k, v]) => { const s = window.__vfxLab.seek(k), label = `skill 2 ${v} · tick ${k} · ${s.fxTris} tris`; const cv = document.querySelector('#game'); const c = document.createElement('canvas'); c.width = 422; c.height = 195; const g = c.getContext('2d'); g.drawImage(cv, 0, 0, 422, 195); g.fillStyle = 'rgba(16,20,46,.8)'; g.fillRect(0, 0, 422, 16); g.fillStyle = '#fff'; g.font = '11px system-ui,sans-serif'; g.fillText(label, 5, 12); return c.toDataURL('image/jpeg', 0.85); }, [k, v]));
    }
    const d = await page.evaluate(async (list) => {
      const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
      const im = await Promise.all(list.map(load)), c = document.createElement('canvas'); c.width = im[0].width * im.length; c.height = im[0].height;
      const g = c.getContext('2d'); im.forEach((m, i) => g.drawImage(m, i * m.width, 0)); return c.toDataURL('image/jpeg', 0.8);
    }, shots);
    saveData(`lab-skill2-${v}.jpg`, d);
  }
  // the in-game effects' busiest frames in the lab, per tier
  for (const fx of ['combo', 'finisher', 'dodge', 'skill1', 'skill2', 'skill3', 'ult']) for (const t of ['low', 'medium', 'high']) {
    await page.evaluate(([f, t]) => { window.__vfxLab.tier(t); window.__vfxLab.aoe('A'); window.__vfxLab.select(f); }, [fx, t]);
    const busy = await page.evaluate(() => window.__vfxLab.busiest()), split = await page.evaluate(() => window.__vfxLab.calls());
    nums[`${fx}/${t}`] = { busiestTick: busy.tick, fxTris: busy.fxTris, cap: busy.cap, refused: busy.refused, calls: split.withFx.calls, callsWithout: split.without.calls, tris: split.withFx.tris, programs: split.withFx.programs, programsWithout: split.without.programs, textures: split.withFx.textures };
    check(`lab ${fx} ${t}: under the tier cap`, busy.refused === 0, `busiest tick ${busy.tick}: ${busy.fxTris}/${busy.cap}`);
  }
  fs.writeFileSync(path.join(out, 'lab-numbers.json'), JSON.stringify({ renderer: 'SwiftShader (headless Edge), PC only', nums }, null, 1));
  await ctx.close();
} else if (mode === 'ident') {
  // the default game, no flag: canvas hash + numbers at fixed ticks (run against two servers and compare the JSON)
  const { ctx, page } = await open(`ruleset=ninja-roam-1&offline&autostart&seed=7&placeholder&qafreeze${extra}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 90000 });
  await page.evaluate(HELPERS);
  const rows = [];
  for (const [steps, key] of [[1, null], [30, null], [1, 'KeyJ'], [6, null], [1, 'KeyJ'], [10, null], [1, 'Digit3'], [16, null], [1, 'Digit2'], [30, null]]) {
    const r = await page.evaluate(([steps, key]) => {
      if (key) { dispatchEvent(new KeyboardEvent('keydown', { code: key, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code: key, bubbles: true })); }
      window.__synesQA.stepTicks(steps);
      return { tick: window.__synes.world.tick, ...window.__fx2.info(), png: window.__fx2.hash(), names: window.__synes.view.scene.children.filter((o) => o.visible && o.name).map((o) => o.name).sort().join(',') };
    }, [steps, key]);
    rows.push({ tick: r.tick, calls: r.calls, tris: r.tris, programs: r.programs, textures: r.textures, sha256: createHash('sha256').update(Buffer.from(r.png.split(',')[1], 'base64')).digest('hex'), names: r.names });
    if (rows.length === 4) saveData(`ident-${process.env.IDENT_TAG || 'run'}.png`, r.png);
  }
  fs.writeFileSync(path.join(out, `ident-${process.env.IDENT_TAG || 'run'}.json`), JSON.stringify(rows, null, 1));
  console.log(rows.map((r) => `${r.tick} calls ${r.calls} tris ${r.tris} ${r.sha256.slice(0, 12)}`).join('\n'));
  await ctx.close();
}
check('no page errors', errors.length === 0, errors.join(' | '));
console.log(`${results.filter(Boolean).length}/${results.length} PASS`);
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
