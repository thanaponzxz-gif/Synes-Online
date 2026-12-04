// Target ring check (owner 2026-12-04, gold ring under the enemy we hit, chevron toward us): plays with the test bot as a phone, waits
// until the game aims at an enemy, saves a screenshot (landscape + portrait) and reports draw calls with the ring on and off.
//   node tools/qa/target-ring-shot.mjs <url> <outDir>
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [url, out = 'target-ring'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const res = {};
for (const [name, vw, vh, q] of [['landscape', 844, 390, ''], ['portrait', 390, 844, ''], ['landscape-off', 844, 390, '&ring=0']]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${url.replace(/\/?$/, '/')}?offline&bot=1&seed=3${q}&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  let got = null; const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    await page.waitForTimeout(200);
    got = await page.evaluate(() => { const w = window.__synes.world, id = w.aimTargetId?.() ?? 0, v = window.__synes.view;
      const ring = v.scene.getObjectByName('target-ring'); return id ? { id, ringVisible: !!ring?.visible, calls: v.renderer.info.render.calls, sec: +(w.tick / 30).toFixed(1) } : null; });
    if (got && (got.ringVisible || q)) break;
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  res[name] = { ...got, errors };
  await ctx.close();
}
console.log(JSON.stringify(res));
await browser.close();
