// How often the stage objective box is on screen while playing (owner 2026-12-04 "ไม่มีเลขบอกหรอว่ากำจัดมอนอีกกี่ตัว"): plays with the
// test bot as a touch phone, samples #objective every 250 ms (shown? text?) and saves a screenshot at the end of each view.
//   node tools/qa/objective-visibility.mjs <url> <outDir> [sec=40] [extraQuery]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [url, out = 'objective-vis', secArg = '40', extra = ''] = process.argv.slice(2);
if (!url) { console.error('usage: objective-visibility.mjs <url> <outDir> [sec] [extraQuery]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const res = {};
for (const [name, vw, vh] of [['landscape', 844, 390], ['portrait', 390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${url.replace(/\/?$/, '/')}?offline&bot=1&seed=3${extra}&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  let n = 0, shown = 0; const texts = new Set(); const t0 = Date.now();
  while (Date.now() - t0 < +secArg * 1000) {
    await page.waitForTimeout(250);
    const s = await page.evaluate(() => { const el = document.querySelector('#objective'); const r = el?.getBoundingClientRect(); const cs = el ? getComputedStyle(el) : null;
      return { show: !!el?.classList.contains('show'), vis: !!cs && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && r.width > 0, text: el?.textContent ?? '', obj: window.__synes.world.objective().id }; });
    if (s.obj !== 'hunt') continue;
    n++; if (s.show && s.vis) shown++; texts.add(s.text);
  }
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  res[name] = { huntSamples: n, shownPct: n ? Math.round((shown / n) * 100) : null, texts: [...texts].slice(0, 4), errors };
  await ctx.close();
}
console.log(JSON.stringify(res));
await browser.close();
