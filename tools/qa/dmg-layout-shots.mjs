// dmg-layout-shots.mjs (DES-047 §8): the same replay on one build, both orientations and both number styles, at Low.
//   node tools/qa/dmg-layout-shots.mjs <url> <outDir> <tag> [seconds=40] [styles=brush,classic] [own=free]
// Replay = stage 1 field, ?bot=1&botskills=1 (the bot fights the first pack and fires skills 2-3 / the ult when it has them), seed 4,
// sim frozen and stepped 3 ticks at a time (?qafreeze + __synesQA.stepTicks), so the same ticks are drawn in every run of every build.
// Per step it reads the number layer (__synesQA.floatPaintState / floaters) and counts: number labels on screen (painted, opacity > 0),
// labels made per second, labels at A (lift 0) vs lifted, drops, warning cuts, and any painted number rect that shares area with a
// warning rect of that frame (must be 0). Screens: every 30th tick that shows ≥ 1 number, at most 8 per run.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [url, out = 'dmg-layout', tag = 'after', secs = '40', styleArg = 'brush,classic', ownArg = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const base = url.replace(/\/?$/, '/');
const NUM = new Set(['damage', 'bonus', 'part', 'hurt', 'total']);
const result = {};
try {
  for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]]) for (const style of styleArg.split(',')) {
    const key = `${orient}-${style}`;
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}?offline&offlinevault=0&autostart&bot=1&botskills=1&qa&qafreeze&q=low&seed=4&dmgnum=${style}&nc=${Date.now()}`);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.stepTicks, null, { timeout: 240000 });
    await page.evaluate(() => document.fonts?.ready);
    if (ownArg === 'own=free') await page.evaluate(() => window.__synesQA.floatOwnFree?.(true)); // QA measurement switch (off in the game)
    const seen = new Set(), perSec = [], shots = [];
    let warnOverlapFrames = 0, frames = 0, visSum = 0, visMax = 0, atkMax = 0;
    for (let t = 0; t < +secs * 30; t += 3) {
      const s = await page.evaluate(() => {
        window.__synesQA.stepTicks(3);
        const ps = window.__synesQA.floatPaintState(), rep = window.__synesQA.floaters();
        return { tick: window.__synes.world.tick, state: window.__synes.state, labels: ps.labels, warn: rep.protected.filter((p) => p.k === 'warn'), stats: { created: rep.created, dropCap: rep.dropCap, dropPlace: rep.dropPlace, merged: rep.merged, lift: rep.lift ?? null, ringCut: rep.ringCut ?? null, maskedFrames: rep.maskedFrames ?? null, retireWhy: rep.retireWhy, why: rep.why ?? null } };
      });
      if (s.state !== 'playing') break;
      const vis = s.labels.filter((l) => NUM.has(l.kind) && l.op > 0);
      frames++; visSum += vis.length; visMax = Math.max(visMax, vis.length);
      atkMax = Math.max(atkMax, vis.filter((l) => l.kind !== 'hurt' && l.kind !== 'total').length);
      const sec = Math.floor(t / 30);
      const row = (perSec[sec] ??= { sec, made: 0, visMax: 0, visSum: 0, n: 0 });
      for (const l of vis) if (!seen.has(l.uid)) { seen.add(l.uid); row.made++; }
      row.visMax = Math.max(row.visMax, vis.length); row.visSum += vis.length; row.n++;
      if (vis.some((l) => s.warn.some((w) => Math.min(l.R.r, w.r) > Math.max(l.R.l, w.l) && Math.min(l.R.b, w.b) > Math.max(l.R.t, w.t)))) warnOverlapFrames++;
      if (t % 30 === 0 && vis.length && shots.length < 8) {
        const f = path.join(out, `${tag}-${key}-t${String(s.tick).padStart(4, '0')}.png`);
        await page.screenshot({ path: f }); shots.push(path.basename(f));
      }
      result[key] = { stats: s.stats };
    }
    result[key] = { ...result[key], frames, visAvg: +(visSum / Math.max(1, frames)).toFixed(2), visMax, attackMax: atkMax, warnOverlapFrames, labelsSeen: seen.size,
      perSec: perSec.filter(Boolean).map((r) => ({ sec: r.sec, made: r.made, visMax: r.visMax, visAvg: +(r.visSum / r.n).toFixed(2) })), shots, errors };
    await ctx.close();
  }
} finally { await browser.close(); }
fs.writeFileSync(path.join(out, `${tag}-metrics.json`), JSON.stringify(result, null, 1));
for (const [k, v] of Object.entries(result)) console.log(tag, k, JSON.stringify({ frames: v.frames, visAvg: v.visAvg, visMax: v.visMax, attackMax: v.attackMax, warnOverlapFrames: v.warnOverlapFrames, labelsSeen: v.labelsSeen, lift: v.stats?.lift, created: v.stats?.created, dropCap: v.stats?.dropCap, dropPlace: v.stats?.dropPlace, ringCut: v.stats?.ringCut, shots: v.shots.length, errors: v.errors.length }));
