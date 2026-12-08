// Run under heavylock. Usage: node tools/qa/ring-visibility.mjs BASE OUTPUT [--seconds 120] [--step 6] [--stages 1,2,windleaf] [--starts field,boss] [--qs 's2mons=1&x=2']
// (--stages / --starts / --qs added by lane s2-mons-t1 2026-12-07: one stage with a trial switch; defaults = the full 24-case matrix)
// (lane/evening-mood: `--query` = the same as --qs, e.g. --query evening=1; the flags are written into summary.json)
// Scene/fade + actual warning-footprint/HUD oracle. Frozen sim stepping makes this repeatable under load.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
const base = process.argv[2] || 'http://localhost:8131';
const out = path.resolve(process.argv[3] || 'qa-output/ring-visibility');
const arg = (key, fallback) => { const i = process.argv.indexOf(key); return i < 0 ? fallback : Number(process.argv[i + 1]); };
const seconds = arg('--seconds', 120), step = arg('--step', 6);
const list = (key, fallback) => { const i = process.argv.indexOf(key); return i < 0 ? fallback : process.argv[i + 1].split(','); };
const STAGES = list('--stages', ['1', '2', 'windleaf']), STARTS = list('--starts', ['field', 'boss']);
const EXTRA = (() => { const i = Math.max(process.argv.indexOf('--qs'), process.argv.indexOf('--query')); return i < 0 ? {} : Object.fromEntries(new URLSearchParams(process.argv[i + 1])); })();
if (!(seconds > 0 && step >= 1 && Number.isInteger(step))) throw new Error('Invalid seconds/step');
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: 'msedge', args: LAUNCH_ARGS });
const results = [], shots = [];
try {
  for (const stage of STAGES) for (const start of STARTS) for (const tier of ['low', 'medium']) for (const portrait of [false, true]) {
    const name = `${stage}-${start}-${tier}-${portrait ? 'portrait' : 'landscape'}`;
    const viewport = portrait ? { width: 390, height: 844 } : { width: 844, height: 390 };
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const r = { stage, start, tier, orientation: portrait ? 'portrait' : 'landscape', framesChecked: 0, warningFrames: 0, coveredRingFrames: 0, coveredPlayerFrames: 0, unmeasurableFrames: 0, offenders: {}, errors, status: 'PASS', warningSamples: 0, playerSamples: 0 };
    try {
      const url = new URL(base); url.search = new URLSearchParams({ offline: '', autostart: '', bot: '1', qa: '', qafreeze: '', q: tier, seed: '4', ...(stage === '1' ? {} : { stage }), ...(start === 'boss' ? { start: 'boss' } : {}), ...EXTRA }).toString();
      await page.goto(url.href);
      await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__ringVisibility, null, { timeout: 90000 });
      r.actualRuleset = await page.evaluate(() => window.__synes.world.ruleset);
      if (!(await page.evaluate(s => s === '1' ? window.__synes.world.ruleset === 'ninja-roam-2' : s === '2' ? window.__synes.world.ruleset === 'ninja-stage2-2' : window.__synes.world.ruleset.includes('windleaf'), stage))) throw new Error('Stage selector did not select the expected ruleset');
      for (let tick = 0; tick < seconds * 30; tick += step) {
        const state = await page.evaluate(n => { window.__synesQA.stepTicks(n); return { state: window.__synes.state, tick: window.__synes.world.tick, warnings: window.__synes.world.tele.length }; }, step);
        // Advance the existing HUD/fade loop without advancing the frozen sim; CSS fade is measured at this moment.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (!state.warnings) { if (state.state !== 'playing') break; continue; }
        const sample = await page.evaluate(() => window.__ringVisibility());
        r.framesChecked++; r.warningFrames++;
        r.warningSamples += sample.ringSamples; r.playerSamples += sample.playerSamples;
        if (!sample.ringSamples || !sample.playerSamples) r.unmeasurableFrames++;
        if (sample.failures.some(f => f.target.startsWith('ring:'))) r.coveredRingFrames++;
        if (sample.failures.some(f => f.target === 'player')) r.coveredPlayerFrames++;
        for (const f of sample.failures) { const k = `${f.target}/${f.object}/${f.reason}`; r.offenders[k] = (r.offenders[k] || 0) + 1; }
        if (sample.failures.length && shots.filter(s => s.name === name).length < 2) {
          const file = `${name}-${state.tick}.png`; await page.screenshot({ path: path.join(out, file) });
          shots.push({ name, file, tick: state.tick, failures: sample.failures });
        }
        if (state.state !== 'playing') break;
      }
      if (!r.warningFrames || r.unmeasurableFrames || r.coveredRingFrames || r.coveredPlayerFrames || errors.length) r.status = 'FAIL';
    } catch (e) { errors.push(e.message); r.status = 'FAIL'; }
    finally { await ctx.close(); }
    r.worstOffenders = Object.entries(r.offenders).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([object, frames]) => ({ object, frames }));
    results.push(r); console.log(`${r.status} ${name}: ${r.framesChecked} warning frames, ring=${r.coveredRingFrames}, player=${r.coveredPlayerFrames}, errors=${errors.length}`);
    await fs.writeFile(path.join(out, 'summary.json'), JSON.stringify({ method: 'scene-graph/fade + sampled triangles + HUD rectangles', seconds, stepTicks: step, query: EXTRA, results, shots }, null, 2));
  }
  const sheet = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await sheet.setContent('<html><body style="margin:0;background:#18212b;color:white;font:14px sans-serif"><h1>Ring/player visibility — failure contact sheet</h1><main style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px"></main></body></html>');
  const cards = await Promise.all(shots.map(async s => ({ caption: `${s.name} tick ${s.tick}: ${s.failures.map(f => f.object).join(', ')}`, data: (await fs.readFile(path.join(out, s.file))).toString('base64') })));
  await sheet.evaluate(cards => {
    const main = document.querySelector('main');
    if (!cards.length) main.textContent = 'No captured occlusion failures; inspect summary.json for coverage/errors.';
    for (const c of cards) { const div = document.createElement('div'), img = document.createElement('img'), text = document.createElement('p'); img.src = `data:image/png;base64,${c.data}`; img.style.width = '100%'; text.textContent = c.caption; div.append(img, text); main.append(div); }
  }, cards);
  await sheet.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
  await sheet.screenshot({ path: path.join(out, 'contact-sheet.png'), fullPage: true });
} finally { await browser.close(); }
process.exitCode = results.length !== STAGES.length * STARTS.length * 4 || results.some(r => r.status !== 'PASS') ? 1 : 0;
