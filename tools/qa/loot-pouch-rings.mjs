// Team A review 2026-12-08 §3 (DES-048 §8): EVERY frame in which a "?" pouch is drawn while a real warning (circle / cone / charge line)
// is on screen, Low + Medium x landscape + portrait. Two runs per case on the offline trial vault, sim frozen and stepped ONE tick per
// drawn frame (the game's own frame loop places the pouches after the HUD, as in play):
//   field  = stage 1 field, the knight bot fighting the pack (pouches from real falls, the monsters' own warnings);
//   stress = the boss arena with the knight bot; four pouches are placed round the player (a QA picture fixture: no item, no roll, the
//            vault untouched), five damage labels are added on the nearest foes and every third time the ult is pressed ("4 pouches +
//            5 damage labels + ult"). It fires every 1.2 s, and as soon as a warning is on screen (>= 0.4 s after the last one), so
//            pouches and warnings meet as often as the boss gives circle / cone / charge warnings.
// Per frame (__synesQA.lootRingFrame): the drawn pouches, every drawn warning's whole screen box (its mesh's 3D box projected), and the
// exact test: points of each pouch (every 2 px) cast onto each warning mesh, counted only where the warning's shader draws
// (warningPoint). Pass = 0 such points in every frame (and the report also gives the box overlap / gaps).
// usage (under heavylock): node tools/qa/loot-pouch-rings.mjs <baseUrl> <outDir>
//   [--runs stress,field] [--tiers low,medium] [--orients land,port] [--field-ticks 450] [--stress-ticks 600] [--medium-ticks 300]
//   [--case-min 12] [--max-min 30]
// Bounded (see guard.mjs): each case gets its own browser, every frame has a 90 s limit, every case --case-min minutes, the whole tool
// --max-min minutes (then the finished cases are written and it exits 3). A page crash keeps the frames measured so far (CRASHED at frame
// N); a browser that will not start (or hangs) stops the remaining cases (LAUNCH-FAILED / HUNG) instead of throwing.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
import { withTimeout, watchdog, killOwnBrowsers, firstLine, JOB_ARG } from './guard.mjs';

const args = process.argv.slice(2), pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [base = 'http://127.0.0.1:8138', out = 'qa-output/loot-pouch-rings'] = pos;
const num = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args[i + 1]); };
const list = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1].split(','); };
const FIELD = num('--field-ticks', 450), STRESS = num('--stress-ticks', 600), MEDIUM = num('--medium-ticks', 0);
const CASE_MS = num('--case-min', 12) * 60_000, MAX_MS = num('--max-min', 30) * 60_000;
const RUNS = list('--runs', ['stress', 'field']), TIERS = list('--tiers', ['low', 'medium']), ORIENTS = list('--orients', ['land', 'port']);
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
const METHOD = 'one sim tick per drawn frame; pouch pixels (every 2 px) cast onto each warning mesh and counted where its shader draws (warningPoint); plus the box overlap of each pouch with each warning mesh\'s projected 3D box';
const save = (extra = {}) => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ method: METHOD, fieldTicks: FIELD, stressTicks: STRESS, mediumTicks: MEDIUM || null, caseMinutes: CASE_MS / 60000, ...extra, results }, null, 2));
const stopDog = watchdog(MAX_MS, 'loot-pouch-rings', () => save({ watchdog: `stopped at the ${MAX_MS / 60000} min limit` }));
const t00 = Date.now();
let stopAll = null;

for (const run of RUNS) for (const q of TIERS) for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]].filter(([o]) => ORIENTS.includes(o))) {
  if (stopAll) break;
  const name = `${run}-${q}-${orient}`;
  const ticks = q === 'medium' && MEDIUM ? MEDIUM : run === 'field' ? FIELD : STRESS;
  const errors = [];
  const r = { name, run, tier: q, orientation: orient, ticksAsked: ticks, frames: 0, pouchFrames: 0, ringFrames: 0, bothFrames: 0, shapes: {}, footprintPoints: 0, boxOverlapFrames: 0, minBoxGapPx: null,
    maxPouchesWithRing: 0, framesWith3PouchesAndRing: 0, maxLabelsWithPouch: 0, ultFramesWithPouch: 0, fourPouchFiveLabelUltRingFrames: 0, unprojected: 0, errors, status: 'PASS' };
  const log = [];
  let browser = null, ctx = null;
  try {
    browser = await withTimeout(chromium.launch({ args: [...LAUNCH_ARGS, JOB_ARG], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) }), 60_000, 'browser launch');
  } catch (e) {
    r.status = 'LAUNCH-FAILED'; r.crash = firstLine(e.message); results.push(r); stopAll = `the browser would not start (${r.crash.slice(0, 160)})`;
    console.log(`${r.status} ${name}: ${r.crash}`); save({ stopped: stopAll }); break;
  }
  const t0 = Date.now();
  try {
    ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    const qs = new URLSearchParams({ offline: '', qa: '', qafreeze: '', autostart: '', bot: '1', player: 'knight', q, seed: '4', ...(run === 'stress' ? { start: 'boss' } : {}), nc: String(Date.now()) });
    await withTimeout(page.goto(`${base}/?${qs}`), 120_000, 'page load');
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.lootRingFrame, null, { timeout: 180000 });
    let shots = 0, lastStress = -99, stressN = 0, ringsPrev = 0;
    for (let k = 0; k < ticks; k++) {
      if (Date.now() - t0 > CASE_MS) { r.status = 'TIME-LIMIT'; break; }
      const stress = run === 'stress' && (k - lastStress >= 36 || (ringsPrev > 0 && k - lastStress >= 12));
      const ult = stress && stressN % 3 === 0;
      if (stress) { lastStress = k; stressN++; }
      const f = await withTimeout(page.evaluate(async ({ stress, ult }) => {
        const Q = window.__synesQA;
        if (window.__synes.state !== 'playing') return null;
        if (stress) Q.lootStress({ pouches: 4, labels: 5, ult, r: 3.2 });
        Q.stepTicks(1);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        return Q.lootRingFrame();
      }, { stress, ult }), 90_000, `frame ${k}`);
      if (!f) break;
      r.frames++;
      const P = f.pouches.length, G = f.rings.length;
      ringsPrev = G;
      if (P) r.pouchFrames++;
      if (G) r.ringFrames++;
      if (P && f.ult) r.ultFramesWithPouch++;
      if (P) r.maxLabelsWithPouch = Math.max(r.maxLabelsWithPouch, f.labels);
      if (!P || !G) continue;
      r.bothFrames++; r.maxPouchesWithRing = Math.max(r.maxPouchesWithRing, P);
      if (P >= 3) r.framesWith3PouchesAndRing++;
      for (const g of f.rings) { r.shapes[g.shape] = (r.shapes[g.shape] || 0) + 1; if (!g.projected) r.unprojected++; }
      r.footprintPoints += f.footprintPoints;
      if (f.boxOverlapPx > 0) r.boxOverlapFrames++;
      if (f.minBoxGapPx !== null) r.minBoxGapPx = r.minBoxGapPx === null ? f.minBoxGapPx : Math.min(r.minBoxGapPx, f.minBoxGapPx);
      if (P >= 4 && f.labels >= 5 && f.ult) r.fourPouchFiveLabelUltRingFrames++;
      log.push({ tick: f.tick, pouches: P, rings: f.rings.map((g) => `${g.shape}:${g.atk}`), labels: f.labels, ult: f.ult, footprint: f.footprintPoints, boxOverlapPx: f.boxOverlapPx, minBoxGapPx: f.minBoxGapPx });
      if (shots < 3 && (f.footprintPoints > 0 || (run === 'stress' ? P >= 3 && f.labels >= 3 : P >= 1))) {
        shots++; await withTimeout(page.screenshot({ path: path.join(out, `${name}-t${f.tick}.png`) }), 60_000, 'screenshot');
      }
    }
    const last = await withTimeout(page.evaluate(() => window.__synesQA.lootRingFrame()?.qa ?? null), 60_000, 'final read');
    r.hiddenWhy = last?.why ?? null; r.drawnMinGapByKind = last?.minGap ?? null; r.drawnFrames = last?.shownFrames ?? null;
    if (r.status === 'PASS' && (r.footprintPoints > 0 || errors.length || !r.bothFrames)) r.status = r.footprintPoints > 0 || errors.length ? 'FAIL' : 'NO-OVERLAP-FRAMES';
  } catch (e) {
    if (/^TIMEOUT/.test(e.message)) { r.status = 'HUNG'; r.crash = firstLine(e.message); stopAll = `a page stopped answering (${r.crash})`; }
    else if (/crash|closed/i.test(e.message)) { r.status = 'CRASHED'; r.crash = firstLine(e.message); }
    else { errors.push(firstLine(e.message)); r.status = 'FAIL'; }
    r.stoppedAtFrame = r.frames;
  } finally {
    if (ctx) await withTimeout(ctx.close(), 15_000, 'context close').catch(() => {});
    await withTimeout(browser.close(), 15_000, 'browser close').catch(() => {});
  }
  if (r.footprintPoints > 0) r.status = 'FAIL';
  r.minutes = +((Date.now() - t0) / 60000).toFixed(1);
  fs.writeFileSync(path.join(out, `${name}.frames.json`), JSON.stringify(log));
  results.push(r);
  console.log(`${r.status} ${name}: frames ${r.frames}/${ticks} in ${r.minutes} min${r.crash ? ` (${r.crash})` : ''}, pouch ${r.pouchFrames}, ring ${r.ringFrames}, both ${r.bothFrames} ${JSON.stringify(r.shapes)}, >=3 pouches with a ring ${r.framesWith3PouchesAndRing}, footprint ${r.footprintPoints}, boxOverlap ${r.boxOverlapFrames}, minBoxGap ${r.minBoxGapPx}, 4p+5l+ult ${r.fourPouchFiveLabelUltRingFrames}, errors ${errors.length}`);
  save(stopAll ? { stopped: stopAll } : {});
}
stopDog();
if (stopAll) { console.log(`STOPPED: ${stopAll}`); killOwnBrowsers(); }
save(stopAll ? { stopped: stopAll } : {});
process.exitCode = results.some((r) => r.status === 'FAIL') ? 1 : 0;
