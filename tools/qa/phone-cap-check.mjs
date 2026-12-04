// Phone heat settings check (owner 2026-12-04 "Low + 30fps on phones"): open the game as a touch phone (pointer: coarse), with the
// 30 fps cap on (default) and off (?fps=60), and read: the tier the page picked, frames drawn per second, render calls and triangles
// per second, main-thread CPU ms per second (DevTools), and whether the pause-menu switch is shown.
//   node tools/qa/phone-cap-check.mjs <url> [sec=15] [extraQuery]
// LIMITS: Edge + SwiftShader on a PC; a 60 Hz requestAnimationFrame stands in for the phone screen. Work per second transfers, FPS does not.
import fs from 'node:fs';
import { chromium } from './pw.mjs';
const [url, secArg = '15', extra = ''] = process.argv.slice(2);
if (!url) { console.error('usage: phone-cap-check.mjs <url> [sec] [extraQuery]'); process.exit(2); }
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
// SYNES_GPU=1: the PC's real GPU (shows the 60 -> 30 cut; SwiftShader alone draws under 30 and hides it). Not while the owner games.
const gpu = process.env.SYNES_GPU === '1';
const browser = await chromium.launch({ args: gpu ? ['--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const out = {};
for (const [name, q] of [['cap-default', ''], ['cap-off', '&fps=60']]) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable');
  await page.goto(`${url.replace(/\/?$/, '/')}?offline&bot=1&seed=3${q}${extra}&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  const read = async () => ({ m: Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])),
    r: await page.evaluate(() => { const i = window.__synes.view.renderer.info; return { frame: i.render.frame, calls: i.render.calls, tris: i.render.triangles }; }) });
  // renderer.info.render resets each render; sample calls/tris from many frames
  const a = await read(); const t0 = Date.now(); const per = [];
  while (Date.now() - t0 < +secArg * 1000) { await page.waitForTimeout(250); per.push((await read()).r); }
  const b = await read(), sec = (Date.now() - t0) / 1000, frames = b.r.frame - a.r.frame;
  const avg = (k) => Math.round(per.reduce((s, x) => s + x[k], 0) / per.length);
  out[name] = {
    coarse: await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
    tierChip: await page.evaluate(() => document.querySelector('#chip-q')?.textContent ?? null),
    switchShown: await page.evaluate(() => !document.querySelector('#row-fps30')?.hidden), switchOn: await page.evaluate(() => document.querySelector('#chk-fps30')?.checked ?? null),
    framesPerSec: +(frames / sec).toFixed(1), callsPerFrame: avg('calls'), trisPerFrame: avg('tris'),
    callsPerSec: Math.round((avg('calls') * frames) / sec), trisPerSecM: +((avg('tris') * frames) / sec / 1e6).toFixed(2),
    mainThreadMsPerSec: Math.round(((b.m.TaskDuration - a.m.TaskDuration) * 1000) / sec), scriptMsPerSec: Math.round(((b.m.ScriptDuration - a.m.ScriptDuration) * 1000) / sec),
    tick: await page.evaluate(() => window.__synes.world.tick), errors,
  };
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
