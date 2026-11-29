// QA + pictures for exp/vfx-layered (REQ-016, `?vfx3d=1`): each of Seyrin's three staged skills (shadow thread, resonant knot, the ult)
// is caught on given sim ticks with the layered batch ON and OFF in the same frame (before / after), and the draw calls of that frame
// are counted with and without it. Uses the placeholder hero (`?placeholder`) so the pictures can go in the public repo.
// Needs the vite dev server: npx vite --port 5183 --strictPort
// Usage: node tools/qa/vfx-layered.mjs [http://localhost:5183] [outDir] [low|medium] [extra query]
// The script moves the player next to an enemy and fills the meter by hand: a picture test, not a rules test. PC only.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const base = process.argv[2] || 'http://localhost:5183';
const out = process.argv[3] || 'tools/qa/out/vfx-layered';
const tier = process.argv[4] || 'medium';
const extra = process.argv[5] ? '&' + process.argv[5] : '';
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { // slow motion as in ninja-fx.mjs: every sim tick gets rendered frames on a software renderer
  const S = 0.2, raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance), t0 = now();
  window.requestAnimationFrame = (cb) => raf((n) => cb(t0 + (n - t0) * S));
  performance.now = () => t0 + (now() - t0) * S;
});
await page.addInitScript((t) => { try { localStorage.setItem('synes.quality', t); } catch { /* storage blocked */ } }, tier);
await page.goto(`${base}/?ruleset=ninja-roam-1&offline&autostart&seed=7&placeholder&vfx3d=1${extra}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__layeredFx, null, { timeout: 90000 });
await page.waitForTimeout(800);

await page.evaluate(() => {
  const Q = (window.__lq = { want: [], got: {}, maxTris: 0 });
  const shot = (focus) => {
    const v = window.__synes.view, cv = v.renderer.domElement, pr = cv.width / cv.clientWidth, at = { x: 0, y: 0, vis: false };
    v.renderer.render(v.scene, v.camera);
    v.project(focus.x, 0.8, focus.z, at);
    const z = document.createElement('canvas'); z.width = 780; z.height = 480; const g = z.getContext('2d');
    g.drawImage(cv, (at.x - 195) * pr, (at.y - 120) * pr, 390 * pr, 240 * pr, 0, 0, 780, 480);
    return { full: cv.toDataURL('image/png'), zoom: z.toDataURL('image/png') };
  };
  const loop = () => {
    requestAnimationFrame(loop);
    const w = window.__synes.world, a = w.ns.action, k = a ? w.tick - 2 - a.start : -1;
    w.player.hp = w.player.maxHp;
    const snap = window.__layeredFx.snapshot(); Q.maxTris = Math.max(Q.maxTris, snap.tris);
    for (let i = Q.want.length - 1; i >= 0; i--) {
      const m = Q.want[i];
      if (!new Function('w', 'a', 'k', 'snap', 'return ' + m.when)(w, a, k, snap)) continue;
      Q.want.splice(i, 1);
      const calls = window.__layeredFx.calls();
      window.__layeredFx.set(false); const off = shot(w.player); window.__layeredFx.set(true); const on = shot(w.player);
      Q.got[m.name] = { on, off, calls, tris: snap.tris, tick: w.tick, k };
    }
  };
  requestAnimationFrame(loop);
});
const stage = (l) => page.evaluate((l) => window.__lq.want.push(...l), l);
const save = (name, d) => fs.writeFileSync(path.join(out, name), Buffer.from(d.split(',')[1], 'base64'));
const got = async (name, timeout = 60000) => {
  await page.waitForFunction((n) => window.__lq.got[n], name, { timeout }).catch(() => {});
  const g = await page.evaluate((n) => window.__lq.got[n] ?? null, name);
  if (g) { save(`${tier}-${name}-after.png`, g.on.full); save(`${tier}-${name}-before.png`, g.off.full); save(`${tier}-${name}-after-zoom.png`, g.on.zoom); save(`${tier}-${name}-before-zoom.png`, g.off.zoom); }
  const d = g ? g.calls.withFx - g.calls.without : NaN;
  check(`${name}: caught, layered batch draws, at most +1 draw call`, !!g && g.tris > 0 && d <= 1, g ? `tick ${g.tick} k ${g.k.toFixed(1)} · ${g.tris} tris · calls ${g.calls.without} -> ${g.calls.withFx}` : 'not seen');
  return g;
};
const near = (d) => page.evaluate((d) => {
  const w = window.__synes.world, p = w.player;
  const e = w.actors.filter((e) => e.kind !== 'player' && e.kind !== 'prismback' && e.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (!e) return null; e.hp = e.maxHp = 9999; p.x = e.x; p.z = e.z - d; p.fx = 0; p.fz = 1; return e.id;
}, d);
const idle = () => page.waitForFunction(() => !window.__synes.world.ns.action, null, { timeout: 60000 });
const act = async (press, kind) => {
  for (let i = 0; i < 6; i++) { await press(); if (await page.waitForFunction((k) => window.__synes.world.ns.action?.kind === k, kind, { timeout: 4000 }).then(() => true, () => false)) return true; }
  return false;
};
const key = (c) => () => page.keyboard.press(c);

// 1. shadow thread (Petalstep layers)
await near(4);
await page.evaluate(() => { const p = window.__synes.world.player; p.fx = 1; p.fz = 0; }); // dash sideways, clear of the enemy, so the streak is on open ground
await stage([{ name: 'shadow', when: `a && a.kind === 'shadow_thread' && k >= 9` }]);
await act(key('Digit2'), 'shadow_thread');
await got('shadow');
await idle(); await page.waitForTimeout(1500);
// 2. resonant knot (Wind Slash layers): gather, the cut, the burst
await near(1.8);
await stage([{ name: 'knot-prep', when: `a && a.kind === 'resonant_knot' && k >= 9 && k < 13` }, { name: 'knot-cut', when: `a && a.kind === 'resonant_knot' && k >= 15.5` }, { name: 'knot-burst', when: `a && a.kind === 'resonant_knot' && k >= 21` }]);
await act(key('Digit3'), 'resonant_knot');
await got('knot-prep'); await got('knot-cut'); await got('knot-burst');
await idle(); await page.waitForTimeout(1500);
// 3. the ult (Bloom layers): sigil, pulse 1, pulse 3 + beam
await near(2.0);
await page.evaluate(() => { window.__synes.world.ns.meter = 4; });
await stage([{ name: 'ult-sigil', when: `a && a.kind === 'lumen_loom' && k >= 7 && k < 9` }, { name: 'ult-pulse1', when: `a && a.kind === 'lumen_loom' && k >= 11` }, { name: 'ult-pulse3', when: `a && a.kind === 'lumen_loom' && k >= 23` }, { name: 'ult-beam-late', when: `snap.loom && w.tick >= window.__lq.got['ult-pulse3']?.tick + 10` }]);
await act(() => page.dispatchEvent('#btn-ult', 'pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }), 'lumen_loom');
await got('ult-sigil'); await got('ult-pulse1'); await got('ult-pulse3'); await got('ult-beam-late'); // the beam still up ~10 ticks after the last pulse
await idle(); await page.waitForTimeout(3000);
check('the layered batch is empty again after the skills', (await page.evaluate(() => window.__layeredFx.snapshot().tris)) === 0);
const maxTris = await page.evaluate(() => window.__lq.maxTris);
check('the batch never fills up', maxTris < 2600, `max ${maxTris}`);
check('no page errors', errors.length === 0, errors.join(' | '));
fs.writeFileSync(path.join(out, `${tier}-result.json`), JSON.stringify({ tier, maxTris, pass: results.filter(Boolean).length, total: results.length, errors, renderer: await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; }) }, null, 1));
console.log(`${results.filter(Boolean).length}/${results.length} PASS`);
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
