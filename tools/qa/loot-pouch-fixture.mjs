// Team A pre-merge review of DES-048 (2026-12-10) §3.3: a FORCED frame set instead of waiting for it to happen. Stage 1 field, the sim
// frozen and stepped one tick per drawn frame, offline trial vault. Each scene places 4 "?" pouches at chosen spots, presses the ult, puts
// one warning of one kind on the ground with the sim's own constructor and the boss's real attack shapes (circle = slam, cone = sweep,
// charge = the charge line), and in "crowd" scenes pins six monsters round the player with a damage number on each (5+ numbers).
//   crowd = 4 pouches + 5 numbers + ult + the warning, bodies everywhere (hiding is correct);
//   clear = the monsters moved away, two spots well outside the warning and two on it: a pouch must stay visible beside the warning.
// Every frame is kept with what happened to each pouch ('shown' or why it is hidden). Pass per frame: no point of a drawn pouch on a
// drawn warning pixel, and none within 8 px of one (points cast onto the warning mesh, counted only where its shader draws).
// The QA picture fixture only: no item, no roll, the vault untouched, nothing in shared/ changed.
// usage (under heavylock): node tools/qa/loot-pouch-fixture.mjs <baseUrl> <outDir> [--tiers low,medium] [--orients land,port]
//   [--ticks 36] [--case-min 8] [--max-min 20]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
import { withTimeout, watchdog, killOwnBrowsers, firstLine, JOB_ARG } from './guard.mjs';

const args = process.argv.slice(2), pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [base = 'http://127.0.0.1:8138', out = 'qa-output/loot-pouch-fixture'] = pos;
const num = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args[i + 1]); };
const list = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1].split(','); };
const TICKS = num('--ticks', 36), CASE_MS = num('--case-min', 8) * 60_000, MAX_MS = num('--max-min', 20) * 60_000;
const TIERS = list('--tiers', ['low', 'medium']), ORIENTS = list('--orients', ['land', 'port']);
const WARNS = ['circle', 'cone', 'charge'], LAYOUTS = ['clear', 'crowd'];
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
const save = (extra = {}) => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ ticksPerScene: TICKS, ...extra, results }, null, 2));
const stopDog = watchdog(MAX_MS, 'loot-pouch-fixture', () => save({ watchdog: `stopped at the ${MAX_MS / 60000} min limit` }));
let stopAll = null;

/** places, metres from the player (the camera looks toward -z: negative z is further up the screen) */
function places(orient) {
  const side = orient === 'land' ? 3.2 : 1.9, wide = orient === 'land' ? 4.8 : 2.4;
  return {
    // two spots on the player's side, away from the warning (must be able to show) + two on the warning (must hide)
    clear: [[-side, 1.4], [side, 1.4], [-1.0, -5.0], [1.0, -5.0]],
    crowd: [[-side * 0.75, 1.9], [side * 0.75, 1.9], [-side * 0.75, -2.0], [side * 0.75, -2.0]],
    foes: [[-wide, -0.8], [wide, -0.8], [-wide * 0.7, 3.6], [wide * 0.7, 3.6], [0, -3.4], [0, 4.4]],
  };
}

/** in the page: set one scene up. Returns the monsters that carry the numbers. */
const setup = ({ warn, layout, P }) => {
  const w = window.__synes.world, p = w.player;
  const fx = (window.__fx ??= { home: { x: p.x, z: p.z }, tele: new Set() });
  w.tele = w.tele.filter((t) => !fx.tele.has(t.id));
  fx.tele.clear();
  const foes = w.actors.filter((a) => a.kind !== 'player' && a.kind !== 'prismback');
  fx.layout = layout;
  fx.pins = foes.map((a, i) => {
    const at = layout === 'crowd' && i < P.foes.length ? P.foes[i] : [60 + i * 3, 40];
    return { a, x: fx.home.x + at[0], z: fx.home.z + at[1] };
  });
  fx.carriers = layout === 'crowd' ? foes.slice(0, P.foes.length).map((a) => a.id) : [];
  fx.pin = () => {
    for (const q of fx.pins) { q.a.x = q.x; q.a.z = q.z; q.a.alive = true; q.a.hp = q.a.maxHp = 999999; }
    p.x = fx.home.x; p.z = fx.home.z; p.hp = p.maxHp;
    // only the forced warning in the "clear" scenes (in the crowd the monsters' own warnings stay and are checked too)
    if (fx.layout === 'clear') w.tele = w.tele.filter((t) => fx.tele.has(t.id));
  };
  fx.pin();
  const A = w.E.prismback.attacks, o = foes[0] ?? p, H = fx.home;
  // total 12 s: it stays for the whole scene; area = false: it never hurts anyone
  const t = warn === 'circle' ? w.addTele(o, 'QA', A.slam, H.x, H.z - 7.0, 0, 1, 12, false)
    : warn === 'cone' ? w.addTele(o, 'QA', A.sweep, H.x, H.z - 8.2, 0, 1, 12, false)
    : w.addTele(o, 'QA', A.charge, H.x - 9, H.z - 5.0, 1, 0, 12, false);
  fx.tele.add(t.id);
  return fx.carriers.length;
};
/** in the page: one tick of the scene, one drawn frame, what the frame holds */
const frame = async ({ k, P, layout }) => {
  const Q = window.__synesQA, w = window.__synes.world, fx = window.__fx;
  if (window.__synes.state !== 'playing') return null;
  fx.pin();
  if (k === 0) { w.ns.meter = 99; Q.lootStress({ pouches: 4, at: P[layout], ult: true }); }
  if (k % 8 === 0 && fx.carriers.length) Q.floatSample([...fx.carriers.map((id, i) => ({ kind: 'damage', actor: id, amount: 24 + i * 9 + k })), { kind: 'hurt', actor: w.player.id, amount: 3 + k }]);
  Q.stepTicks(1);
  fx.pin();
  await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
  const f = Q.lootRingFrame();
  return f && { tick: f.tick, live: f.live, drawn: f.pouches.length, perPouch: f.perPouch, rings: f.rings.map((g) => g.shape), labels: f.labels, ult: f.ult, footprint: f.footprintPoints, within8: f.within8Points, minBoxGapPx: f.minBoxGapPx };
};

for (const q of TIERS) for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]].filter(([o]) => ORIENTS.includes(o))) {
  if (stopAll) break;
  const errors = [], P = places(orient);
  let browser = null, ctx = null;
  const t0 = Date.now();
  try {
    browser = await withTimeout(chromium.launch({ args: [...LAUNCH_ARGS, JOB_ARG], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) }), 60_000, 'browser launch');
    ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    const qs = new URLSearchParams({ offline: '', qa: '', qafreeze: '', autostart: '', player: 'knight', q, seed: '4', nc: String(Date.now()) });
    await withTimeout(page.goto(`${base}/?${qs}`), 120_000, 'page load');
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.lootTrace, null, { timeout: 180000 });
    await page.evaluate(() => { window.__synesQA.stepTicks(20); window.__synesQA.lootTrace(true); });
    for (const layout of LAYOUTS) for (const warn of WARNS) {
      const name = `${q}-${orient}-${layout}-${warn}`, shape = warn === 'charge' ? 'line' : warn;
      const r = { name, tier: q, orientation: orient, layout, warning: warn, frames: 0, warningFrames: 0, allFourFrames: 0, shownBesideWarningFrames: 0, maxLive: 0, maxDrawn: 0, maxLabels: 0, ultFrames: 0,
        footprintPoints: 0, within8Points: 0, minBoxGapPx: null, pouchStates: {}, status: 'PASS' };
      const log = [];
      if (Date.now() - t0 > CASE_MS) { r.status = 'TIME-LIMIT'; results.push(r); save(); continue; }
      await withTimeout(page.evaluate(setup, { warn, layout, P }), 60_000, 'scene setup');
      for (let k = 0; k < TICKS; k++) {
        const f = await withTimeout(page.evaluate(frame, { k, P, layout }), 90_000, `${name} frame ${k}`);
        if (!f) break;
        r.frames++; log.push({ k, ...f });
        const has = f.rings.includes(shape);
        if (has) r.warningFrames++;
        if (f.ult) r.ultFrames++;
        r.maxLive = Math.max(r.maxLive, f.live); r.maxDrawn = Math.max(r.maxDrawn, f.drawn); r.maxLabels = Math.max(r.maxLabels, f.labels);
        if (has && f.live >= 4 && f.labels >= 5 && f.ult) r.allFourFrames++;
        if (has && f.drawn >= 1) r.shownBesideWarningFrames++;
        r.footprintPoints += f.footprint; r.within8Points += f.within8;
        if (f.drawn && f.minBoxGapPx !== null) r.minBoxGapPx = r.minBoxGapPx === null ? f.minBoxGapPx : Math.min(r.minBoxGapPx, f.minBoxGapPx);
        for (const s of f.perPouch ?? []) r.pouchStates[s] = (r.pouchStates[s] ?? 0) + 1;
        if (k === 6) await withTimeout(page.screenshot({ path: path.join(out, `${name}.png`) }), 60_000, 'screenshot');
      }
      // let the pouches, the numbers and the ult run out before the next scene
      await withTimeout(page.evaluate(() => { const fx = window.__fx; for (let i = 0; i < 50; i++) { fx.pin(); window.__synesQA.stepTicks(1, false); } window.__synesQA.floatClear(); window.__synesQA.stepTicks(1); }), 90_000, 'settle');
      if (r.footprintPoints || r.within8Points) r.status = 'FAIL';
      else if (!r.warningFrames) r.status = 'NO-WARNING';
      else if (layout === 'clear' && !r.shownBesideWarningFrames) r.status = 'NEVER-SHOWN';
      else if (layout === 'crowd' && !r.allFourFrames) r.status = 'NOT-ALL-FOUR';
      fs.writeFileSync(path.join(out, `${name}.frames.json`), JSON.stringify(log));
      results.push(r); save();
      console.log(`${r.status} ${name}: frames ${r.frames}, warning ${r.warningFrames}, 4 pouches+5 numbers+ult+warning ${r.allFourFrames}, shown beside it ${r.shownBesideWarningFrames} (max drawn ${r.maxDrawn}), max numbers ${r.maxLabels}, ult ${r.ultFrames}, on-warning points ${r.footprintPoints}, within 8px ${r.within8Points}, min box gap ${r.minBoxGapPx}, ${JSON.stringify(r.pouchStates)}`);
    }
  } catch (e) {
    const hung = /^TIMEOUT/.test(e.message);
    results.push({ name: `${q}-${orient}`, status: hung ? 'HUNG' : 'CRASHED', crash: firstLine(e.message) });
    console.log(`${hung ? 'HUNG' : 'CRASHED'} ${q}-${orient}: ${firstLine(e.message)}`);
    if (hung || !browser) stopAll = firstLine(e.message);
  } finally {
    if (ctx) await withTimeout(ctx.close(), 15_000, 'context close').catch(() => {});
    if (browser) await withTimeout(browser.close(), 15_000, 'browser close').catch(() => {});
  }
  if (errors.length) { results.push({ name: `${q}-${orient}-page-errors`, status: 'FAIL', errors: errors.slice(0, 5) }); console.log(`FAIL ${q}-${orient}: page errors: ${errors[0]}`); }
  save(stopAll ? { stopped: stopAll } : {});
}
stopDog();
if (stopAll) { console.log(`STOPPED: ${stopAll}`); killOwnBrowsers(); }
save(stopAll ? { stopped: stopAll } : {});
const bad = results.filter((r) => r.status !== 'PASS');
console.log(`pouch fixture: ${results.length - bad.length}/${results.length} scenes PASS`);
process.exitCode = bad.length ? 1 : 0;
