// Restart GPU-resource leak check (FIX-RESTART): pause -> restart N times, print renderer.info.memory per round.
// usage: node tools/qa/restart-leak.mjs [baseUrl=http://127.0.0.1:5199] [player=rogue_hooded|-] [q=high] [rounds=5]
// Needs Playwright (NODE_PATH of the Codex runtime) and Edge; exit 1 if textures/geometries grow after round 1.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [base = 'http://127.0.0.1:5199', player = 'rogue_hooded', q = 'high', roundsArg = '5'] = process.argv.slice(2);
const rounds = +roundsArg;
const url = (process.env.EXTRA ? '' : '') + `${base}/?ruleset=ninja-roam-1${player === '-' ? '' : '&player=' + player}&autostart&debug&q=${q}&qafreeze&seed=4${process.env.EXTRA ? '&' + process.env.EXTRA : ''}`;
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--ignore-gpu-blocklist'] });
let bad = false;
try {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 90000 });
  const rows = [];
  for (let n = 0; n <= rounds; n++) {
    if (n) {
      await page.evaluate(() => { window.__old = window.__synes.world; });
      await page.click('#btn-pause'); await page.click('#btn-restart');
      await page.waitForFunction(() => window.__synes.world !== window.__old, null, { timeout: 90000 });
      await page.evaluate(() => { window.__old = null; window.__synesQA.stepTicks(60); });
    }
    const m = await page.evaluate(() => { const i = window.__synes.view.renderer.info; return { ...i.memory, programs: i.programs?.length }; });
    rows.push(m); console.log(`round ${n}`, JSON.stringify(m));
  }
  if (rows.some((r, i) => i > 1 && (r.textures > rows[1].textures || r.geometries > rows[1].geometries))) bad = true;
  console.log(bad ? 'FAIL: grows after round 1' : 'PASS: stable after round 1');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
