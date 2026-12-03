// Live smoke of the sound lane in a real build (headless Edge, autoplay allowed): a bot plays, then the lane's report is read
// (bed on, shatter sounds, ducks, live nodes bounded), the pause stops scheduling, the sound switch stops the bed, no page errors.
// usage: node tools/qa/soundLaneSmoke.mjs [baseUrl] [outJson]   (a private build served by serve.mjs, or the dev server)
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8113', outFile = process.argv[3] || 'docs/qa/sound-lane/smoke.json';
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: [...LAUNCH_ARGS, '--autoplay-policy=no-user-gesture-required'] });
const runs = [];
for (const [name, q, secs] of [['stage1-boss', 'start=boss', 30], ['stage1-field', '', 20], ['stage2-frost-boss', 'stage=2&start=boss', 30], ['windleaf', 'stage=windleaf', 15]]) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/api\/health|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto(`${base}/?offline&autostart&bot=1&botskills=1&q=low&seed=5&${q}`);
  await p.waitForFunction(() => window.__synes?.state === 'playing' && window.__soundLane, null, { timeout: 90000 });
  const samples = [];
  for (let i = 0; i < secs / 5; i++) { await p.waitForTimeout(5000); samples.push(await p.evaluate(() => { const r = window.__soundLane.report(); return { t: +(window.__synes.world.tick / 30).toFixed(1), bed: r.bed, theme: r.theme, live: r.stats?.liveNodes, active: r.stats?.active, made: r.stats?.made, rocks: r.qa.rocks, rockBig: r.qa.rockBig, dust: r.qa.dust, ducks: r.qa.ducks, sprinkles: r.qa.sprinkles, tension: r.targets?.tension, water: r.targets?.water, ctx: window.__sfxV2 ? 'v2' : 'v1' }; })); }
  // pause: the context is suspended and nothing new is made while it stays paused
  await p.click('#btn-pause'); await p.waitForTimeout(400);
  const pa = await p.evaluate(() => ({ made: window.__soundLane.report().stats.made, state: window.__soundLane.host?.ctx?.state }));
  await p.waitForTimeout(3000);
  const pb = await p.evaluate(() => ({ made: window.__soundLane.report().stats.made, skipped: window.__soundLane.qa.skippedPaused }));
  await p.click('#btn-resume'); await p.waitForTimeout(1500);
  // the sound switch off: the bed stops; on: it comes back
  const mute = await p.evaluate(async () => { const c = document.querySelector('#chk-sound'); c.checked = false; c.dispatchEvent(new Event('change')); await new Promise((r) => setTimeout(r, 1500)); const off = window.__soundLane.report().bed;
    c.checked = true; c.dispatchEvent(new Event('change')); await new Promise((r) => setTimeout(r, 1500)); return { bedWhenMuted: off, bedWhenOn: window.__soundLane.report().bed }; });
  runs.push({ name, query: q, samples, pause: { madeAtPause: pa.made, ctxState: pa.state, madeAfter3s: pb.made, stepsSkippedWhilePaused: pb.skipped }, mute, pageErrors: errs });
  console.log(name, JSON.stringify(samples.at(-1)), 'pause', JSON.stringify(runs.at(-1).pause), 'mute', JSON.stringify(mute), 'errors', errs.length);
  await p.close();
}
fs.writeFileSync(outFile, JSON.stringify({ when: new Date().toISOString(), base, note: 'headless Edge on the PC (SwiftShader), autoplay allowed by flag; not a phone; nothing listened to', runs }, null, 1));
await b.close();
