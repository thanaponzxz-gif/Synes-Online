// W2-G probe: open the boss arena frozen, step to the boss start, take a few shots. Usage: node tools/qa/bossfx-probe.mjs [base] [extraQuery] [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5306', extra = '', out = 'tools/qa/out/bossfx-probe'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
await page.goto(`${base}/?offline&seed=11&start=boss&q=medium&autostart&qafreeze${extra}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__synes?.world && window.__synes.state === 'playing', null, { timeout: 60000 });
const info = await page.evaluate(() => {
  const w = window.__synes.world, Q = window.__synesQA;
  w.player.hp = w.player.maxHp = 99999;
  let n = 0;
  for (; n < 30 * 60 && !w.bossStarted; n++) { w.player.x = -2; w.player.z = -70; Q.stepTicks(1, false); }
  return { n, tick: w.tick, boss: [w.boss.x, w.boss.z, w.boss.state], player: [w.player.x, w.player.z] };
});
console.log(JSON.stringify(info));
for (const k of [0, 8, 16, 30, 48, 70]) {
  await page.evaluate((k) => window.__synesQA.stepTicks(k), k);
  await page.waitForTimeout(80);
  await page.screenshot({ path: path.join(out, `intro-${k}.png`) });
}
await browser.close();
