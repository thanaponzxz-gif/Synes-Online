// DES-010 §11.2 item 2 and §11.5, the parts a PC can do, in `ninja-roam-1` with the crab:
//  1. the real (opaque) hero behind the fading crab: the perfect / counter stroke of the player and the mark on the crab are drawn
//     by the small annotation batch (renderOrder 8, no depth test), +1 draw only then, and the scene stays inside its budget;
//     away from the crab the batch is empty again.
//  2. the see-through stand-in player (`&placeholder`, Wayfarer): the crab's mesh goes to 0 while its proxy hides the player
//     (no depth-only draw), and comes back.
//  3. the rain of five warnings with the ult at the same time: the most draw calls of any frame, pieces, triangles.
// Needs the vite dev server with the private inbox:  SYNES_SEYRIN_DIR=<inbox> npx vite --port 5181 --strictPort
// Usage: node tools/qa/crab-notes.mjs [http://localhost:5181] [screenshotDir] [low|medium] [WxH]
// The state is set by hand to stage each moment (the mark, the counter window, the meter, the boss's HP): a picture test, not a
// rules test. The pictures show a private REVIEW model: keep them out of git (default tools/qa/out/crab-notes, which is ignored).
// Emulated Chromium + SwiftShader on a PC: not a phone result.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const base = process.argv[2] || 'http://localhost:5181';
const shots = process.argv[3] || 'tools/qa/out/crab-notes';
const tier = process.argv[4] || 'medium';
const [VW, VH] = (process.argv[5] || '844x390').split('x').map(Number);
const budget = tier === 'low' ? 56 : 60, tag = `${tier}-${VW}x${VH}`;
fs.mkdirSync(shots, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });

async function open(extra) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { // 1/5 speed: software rendering otherwise skips sim ticks between frames
    const S = 0.2, raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance), t0 = now();
    window.requestAnimationFrame = (cb) => raf((n) => cb(t0 + (n - t0) * S));
    performance.now = () => t0 + (now() - t0) * S;
  });
  await page.addInitScript((t) => { try { localStorage.setItem('synes.quality', t); } catch { /* storage blocked */ } }, tier);
  await page.goto(`${base}/?ruleset=ninja-roam-1&offline&autostart&seed=7&start=boss${extra}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__crabBoss?.snapshot().loaded && window.__ninjaFx, null, { timeout: 120000 });
  // into the arena, past the intro; from then on a loop keeps the player alive and where the script says (the boss fights on by itself)
  await page.evaluate(async () => {
    const S = window.__synes, w = S.world, frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); f(); });
    const t = w.level.boss.trigger; w.player.x = t.x; w.player.z = t.z;
    for (let i = 0; i < 300 && !w.bossStarted; i++) await frames(1);
    for (let i = 0; i < 600 && w.boss.state === 'intro'; i++) { w.player.hp = w.player.maxHp; await frames(1); }
    const Q = (window.__nq = { spot: null, still: false, each: null, maxCalls: 0, maxInst: 0, maxLines: 0, maxFx: 0, maxNotes: 0, frames: 0, watch: false });
    const loop = () => {
      requestAnimationFrame(loop);
      const b = w.boss; w.player.hp = w.player.maxHp;
      if (Q.spot) { w.player.x = b.x + Q.spot[0]; w.player.z = b.z + Q.spot[1]; }
      if (Q.still && b.alive) { b.state = 'idle'; b.st = 1; w.tele = w.tele.filter((x) => x.owner !== b.id); }
      Q.each?.(w, b);
      if (Q.watch) {
        const c = window.__crabBoss.snapshot(), n = window.__ninjaFx.snapshot();
        Q.frames++; Q.maxCalls = Math.max(Q.maxCalls, S.view.renderer.info.render.calls); Q.maxInst = Math.max(Q.maxInst, c.instances);
        Q.maxLines = Math.max(Q.maxLines, c.lineTris); Q.maxFx = Math.max(Q.maxFx, n.tris); Q.maxNotes = Math.max(Q.maxNotes, n.noteTris);
      }
    };
    loop();
  });
  return { ctx, page, errors };
}
const until = (page, src, ms = 30000) => page.evaluate(async ([s, limit]) => {
  const f = new Function('c', 'n', 'w', 'return ' + s), t0 = Date.now();
  for (;;) {
    const c = window.__crabBoss.snapshot(), n = window.__ninjaFx.snapshot(), w = window.__synes.world;
    if (f(c, n, w)) return { ok: true, opacity: c.opacity, occl: c.occl, extraDraws: c.extraDraws, standInHide: c.standInHide, noteTris: n.noteTris, tris: n.tris, notes: n.last.notes, perfect: n.last.perfect, counter: n.last.counter,
      crab: window.__crabBoss.calls(), ninja: window.__ninjaFx.calls(), player: (() => { const m = window.__synes.view.playerModel(w); return m ? m.visible : null; })() };
    if (Date.now() - t0 > limit) return { ok: false, opacity: c.opacity, occl: c.occl, noteTris: n.noteTris, standInHide: c.standInHide };
    await new Promise((r) => requestAnimationFrame(r));
  }
}, [src, ms]);
const BEHIND = [0, -2.2], OPEN = [4, 3];

// ---- 1. the real hero behind the fading crab
{
  const { ctx, page, errors } = await open('');
  // a real mark first (the effect follows the sim's own mark-set event): face the crab from 4 m and throw the needle until it sticks
  await page.evaluate(() => { const Q = window.__nq; Q.spot = [0, -4]; Q.each = (w) => { w.player.fx = 0; w.player.fz = 1; }; });
  let marked = false;
  for (let i = 0; i < 8 && !marked; i++) {
    await page.keyboard.press('Digit1');
    marked = await page.waitForFunction(() => { const w = window.__synes.world; return w.ns.mark?.target === w.boss.id; }, null, { timeout: 5000 }).then(() => true, () => false);
  }
  check('a real sound mark is on the crab (needle thrown by the script)', marked);
  await page.evaluate((spot) => { const Q = window.__nq; Q.spot = spot; Q.each = (w) => { if (w.ns.mark) w.ns.mark.at = w.tick; w.ns.counterUntil = w.tick + 30; }; }, BEHIND);
  let g = await until(page, 'c.opacity < 0.3 && n.noteTris >= 8'); // the mark (3 strokes = 6 triangles) + the counter stroke (2)
  check('opaque hero behind the crab: the crab fades to 28% with its depth-only draw', g.ok && Math.abs(g.opacity - 0.28) < 0.02 && g.extraDraws === 1, `opacity ${g.opacity?.toFixed(2)} · +${g.extraDraws} draw`);
  check('annotations: the counter stroke of the player and the mark on the crab are in the no-depth batch while the crab hides them', g.ok && g.noteTris > 0 && g.notes > 0, `${g.noteTris} triangles in the annotation batch (${g.notes} annotations; counter ${g.counter})`);
  if (g.ok) {
    const d = g.ninja.withFx - g.ninja.without;
    check('annotations: the player effects cost at most +2 draws then (the annotation batch, and the main batch when it has anything), inside the +5 / +3 ceiling', d >= 1 && d <= 2, `+${d} (${g.ninja.without} -> ${g.ninja.withFx})`);
    check(`the scene stays inside the profile budget in that frame (<= ${budget} draw calls)`, g.ninja.withFx <= budget, `${g.ninja.withFx}`);
  }
  await page.screenshot({ path: path.join(shots, `${tag}-1-opaque-behind.png`) });
  await page.evaluate((spot) => { window.__nq.spot = spot; }, OPEN);
  g = await until(page, 'c.opacity > 0.99 && n.noteTris === 0');
  check('away from the crab: solid again, the annotation batch is empty and costs no draw', g.ok && g.extraDraws === 0 && g.ninja.withFx - g.ninja.without === 1, g.ok ? `annotation tris ${g.noteTris} · player effects +${g.ninja.withFx - g.ninja.without} draw` : JSON.stringify(g));
  await page.screenshot({ path: path.join(shots, `${tag}-1-opaque-open.png`) });

  // ---- 3. rain of five + the ult (same page): the boss is let go in phase 2 until five shard warnings are out, then the ult is pressed
  await page.evaluate(() => { const Q = window.__nq, w = window.__synes.world; Q.each = null; Q.still = false; Q.spot = [0, -3]; w.boss.hp = Math.floor(w.boss.maxHp * 0.4); });
  const rain = await page.evaluate(async () => {
    const w = window.__synes.world, t0 = Date.now();
    let most = 0; const seen = {};
    while (Date.now() - t0 < 240000) {
      const n = window.__crabBoss.snapshot().tracks.filter((k) => k.atk === 'shard' && k.impact === null).length;
      most = Math.max(most, n); seen[w.boss.state] = (seen[w.boss.state] ?? 0) + 1;
      if (n >= 5) return { ok: true, most };
      await new Promise((r) => requestAnimationFrame(r));
    }
    return { ok: false, most, seen, phase: w.boss.phase, hp: w.boss.hp };
  });
  check('rain: five shard warnings are out at once', rain.ok, rain.ok ? '' : JSON.stringify(rain));
  if (rain.ok) {
    await page.evaluate(() => { const Q = window.__nq; window.__synes.world.ns.meter = 4; Object.assign(Q, { watch: true, maxCalls: 0, maxInst: 0, maxLines: 0, maxFx: 0, maxNotes: 0, frames: 0 }); window.__crabBoss.cpuReset(); });
    await page.dispatchEvent('#btn-ult', 'pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' });
    const r = await page.evaluate(async () => {
      const w = window.__synes.world, Q = window.__nq, t0 = Date.now(); let ult = false, shards = 0, both = 0;
      while (Date.now() - t0 < 60000) {
        const a = w.ns.action, s = window.__crabBoss.snapshot().tracks.filter((k) => k.atk === 'shard' && k.impact === null).length;
        if (a?.kind === 'lumen_loom') { ult = true; if (s > 0) both++; shards = Math.max(shards, s); }
        else if (ult) break;
        await new Promise((r) => requestAnimationFrame(r));
      }
      // a few frames more: the impacts and their pieces
      for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r));
      Q.watch = false;
      return { ult, shards, both, ...Q, each: null, cpu: window.__crabBoss.cpu() };
    });
    await page.screenshot({ path: path.join(shots, `${tag}-3-rain-ult.png`) });
    check('rain + ult: the ult ran while shard warnings were out', r.ult && r.both > 0, `${r.both} frames with both, up to ${r.shards} warnings`);
    check(`rain + ult: no frame goes over the profile budget (<= ${budget} draw calls)`, r.maxCalls <= budget, `most ${r.maxCalls} draw calls over ${r.frames} frames`);
    check(`rain + ult: the crab's pieces stay within ${tier === 'low' ? 12 : 32}, its lines within 320 triangles, the player's batch within 640`, r.maxInst <= (tier === 'low' ? 12 : 32) && r.maxLines <= 320 && r.maxFx <= 640, `pieces ${r.maxInst} · crab line tris ${r.maxLines} · player effect tris ${r.maxFx} · annotation tris ${r.maxNotes}`);
    console.log(`NOTE  boss controller + mixer + effect fill during it, ms per frame (slow-motion clock; SwiftShader PC): p50 ${r.cpu.p50.toFixed(3)} · p95 ${r.cpu.p95.toFixed(3)} · max ${r.cpu.max.toFixed(3)} over ${r.cpu.frames} frames`);
  }
  check('opaque hero run: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

// ---- 2. the see-through stand-in player
{
  const { ctx, page, errors } = await open('&placeholder');
  const info = await page.evaluate(() => ({ who: document.querySelector('#top-left .who')?.textContent ?? '', line: document.querySelector('#paused #ninja-qa')?.textContent ?? '', status: document.querySelector('[data-review-status]')?.getAttribute('data-review-status') }));
  check('stand-in: the name row says "สำรอง" beside REVIEW and the pause menu says which body is shown', /สำรอง/.test(info.who) && /REVIEW/.test(info.who) && /Wayfarer/.test(info.line) && info.status === 'fallback', `${info.who} | ${info.line}`);
  await page.evaluate((spot) => { window.__nq.spot = spot; }, BEHIND);
  let g = await until(page, 'c.standInHide && c.opacity < 0.01');
  check('stand-in behind the crab: the crab\'s mesh goes to 0 (no depth-only draw), the player stays on screen', g.ok && g.extraDraws === 0 && g.player !== false, `opacity ${g.opacity?.toFixed(3)} · occluder fade ${g.occl?.toFixed(2)} · +${g.extraDraws} draw`);
  await page.screenshot({ path: path.join(shots, `${tag}-2-standin-behind.png`) });
  await page.evaluate((spot) => { window.__nq.spot = spot; }, OPEN);
  g = await until(page, '!c.standInHide && c.opacity > 0.99');
  check('stand-in away from the crab: the crab is solid again', g.ok, `opacity ${g.opacity?.toFixed(2)}`);
  await page.screenshot({ path: path.join(shots, `${tag}-2-standin-open.png`) });
  check('stand-in run: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}
await browser.close();
const fail = results.filter((r) => !r).length;
console.log(`\n${tag}: ${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
