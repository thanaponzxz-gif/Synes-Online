// Team A review 2026-12-08 §3 (DES-048 §8): EVERY frame in which a "?" pouch is drawn while a real warning (circle / cone / charge line)
// is on screen, Low + Medium x landscape + portrait. Two runs per case on the offline trial vault, sim frozen and stepped ONE tick per
// drawn frame (the game's own frame loop places the pouches after the HUD, as in play):
//   field  = stage 1 field, the knight bot fighting the pack (pouches from real falls, the monsters' own warnings);
//   stress = the boss arena with the knight bot; every 1.2 s four pouches are placed round the player (a QA picture fixture: no item,
//            no roll, the vault untouched), five damage labels are added on the nearest foes and every third time the ult is pressed
//            ("4 pouches + 5 damage labels + ult"); the boss gives circle / cone / charge warnings.
// Per frame (__synesQA.lootRingFrame): the drawn pouches, every drawn warning's whole screen box (its mesh's 3D box projected), and the
// exact test: points of each pouch (every 2 px) cast onto each warning mesh, counted only where the warning's shader draws
// (warningPoint). Pass = 0 such points in every frame (and the report also gives the box overlap / gaps).
// usage (under heavylock): node tools/qa/loot-pouch-rings.mjs <baseUrl> <outDir> [--field-ticks 600] [--stress-ticks 600]
// Each case gets its own browser; if the page crashes, the frames measured up to that point are kept and the case says CRASHED at frame N.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const args = process.argv.slice(2), pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [base = 'http://127.0.0.1:8138', out = 'qa-output/loot-pouch-rings'] = pos;
const num = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args[i + 1]); };
const FIELD = num('--field-ticks', 600), STRESS = num('--stress-ticks', 600);
fs.mkdirSync(out, { recursive: true });
const firstLine = (m) => String(m).split(/\r?\n/)[0];
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
{
  for (const run of ['stress', 'field']) for (const q of ['low', 'medium']) for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]]) {
    const name = `${run}-${q}-${orient}`;
    const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const r = { name, run, tier: q, orientation: orient, frames: 0, pouchFrames: 0, ringFrames: 0, bothFrames: 0, shapes: {}, footprintPoints: 0, boxOverlapFrames: 0, minBoxGapPx: null,
      maxPouchesWithRing: 0, maxLabelsWithPouch: 0, ultFramesWithPouch: 0, fourPouchFiveLabelUltRingFrames: 0, unprojected: 0, errors, status: 'PASS' };
    const log = [];
    try {
      const qs = new URLSearchParams({ offline: '', qa: '', qafreeze: '', autostart: '', bot: '1', player: 'knight', q, seed: '4', ...(run === 'stress' ? { start: 'boss' } : {}), nc: String(Date.now()) });
      await page.goto(`${base}/?${qs}`);
      await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.lootRingFrame, null, { timeout: 180000 });
      const ticks = run === 'field' ? FIELD : STRESS;
      let shots = 0;
      for (let k = 0; k < ticks; k++) {
        const stress = run === 'stress' && k % 36 === 0;
        const f = await page.evaluate(async ({ stress, ult }) => {
          const Q = window.__synesQA;
          if (window.__synes.state !== 'playing') return null;
          if (stress) Q.lootStress({ pouches: 4, labels: 5, ult, r: 3.2 });
          Q.stepTicks(1);
          await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
          return Q.lootRingFrame();
        }, { stress, ult: stress && (k / 36) % 3 === 0 });
        if (!f) break;
        r.frames++;
        const P = f.pouches.length, G = f.rings.length;
        if (P) r.pouchFrames++;
        if (G) r.ringFrames++;
        if (P && f.ult) r.ultFramesWithPouch++;
        if (P) r.maxLabelsWithPouch = Math.max(r.maxLabelsWithPouch, f.labels);
        if (!P || !G) continue;
        r.bothFrames++; r.maxPouchesWithRing = Math.max(r.maxPouchesWithRing, P);
        for (const g of f.rings) { r.shapes[g.shape] = (r.shapes[g.shape] || 0) + 1; if (!g.projected) r.unprojected++; }
        r.footprintPoints += f.footprintPoints;
        if (f.boxOverlapPx > 0) r.boxOverlapFrames++;
        if (f.minBoxGapPx !== null) r.minBoxGapPx = r.minBoxGapPx === null ? f.minBoxGapPx : Math.min(r.minBoxGapPx, f.minBoxGapPx);
        if (P >= 4 && f.labels >= 5 && f.ult) r.fourPouchFiveLabelUltRingFrames++;
        log.push({ tick: f.tick, pouches: P, rings: f.rings.map((g) => `${g.shape}:${g.atk}`), labels: f.labels, ult: f.ult, footprint: f.footprintPoints, boxOverlapPx: f.boxOverlapPx, minBoxGapPx: f.minBoxGapPx });
        if (shots < 3 && (f.footprintPoints > 0 || (run === 'stress' ? P >= 3 && f.labels >= 3 : P >= 1))) {
          shots++; await page.screenshot({ path: path.join(out, `${name}-t${f.tick}.png`) });
        }
      }
      const last = await page.evaluate(() => window.__synesQA.lootRingFrame()?.qa ?? null);
      r.hiddenWhy = last?.why ?? null; r.drawnMinGapByKind = last?.minGap ?? null; r.drawnFrames = last?.shownFrames ?? null;
      if (r.footprintPoints > 0 || errors.length || !r.bothFrames) r.status = r.footprintPoints > 0 || errors.length ? 'FAIL' : 'NO-OVERLAP-FRAMES';
    } catch (e) { if (/crash/i.test(e.message)) { r.status = 'CRASHED'; r.crashedAtFrame = r.frames; r.crash = firstLine(e.message); } else { errors.push(e.message); r.status = 'FAIL'; } }
    finally { await ctx.close().catch(() => {}); await browser.close().catch(() => {}); }
    if (r.status === 'CRASHED' && r.footprintPoints > 0) r.status = 'FAIL';
    fs.writeFileSync(path.join(out, `${name}.frames.json`), JSON.stringify(log));
    results.push(r);
    console.log(`${r.status} ${name}: frames ${r.frames}${r.crash ? ` (page crashed: ${r.crash})` : ''}, pouch ${r.pouchFrames}, ring ${r.ringFrames}, both ${r.bothFrames} ${JSON.stringify(r.shapes)}, footprint ${r.footprintPoints}, boxOverlap ${r.boxOverlapFrames}, minBoxGap ${r.minBoxGapPx}, 4p+5l+ult ${r.fourPouchFiveLabelUltRingFrames}, errors ${errors.length}`);
    fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ method: 'one sim tick per drawn frame; pouch pixels (every 2 px) cast onto each warning mesh and counted where its shader draws (warningPoint); plus the box overlap of each pouch with each warning mesh\'s projected 3D box', fieldTicks: FIELD, stressTicks: STRESS, results }, null, 2));
  }
}
process.exitCode = results.some((r) => r.status === 'FAIL') ? 1 : 0;
