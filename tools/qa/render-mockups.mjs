// render-mockups.mjs: renders static HTML mockups to PNG at phone size (UI layout pictures, not game builds).
// The viewport comes from the file name: name-844x390.html -> 844 x 390 CSS px at 2x (a phone held landscape).
//   node tools/qa/render-mockups.mjs <folder> [scale=2]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { chromium } from './pw.mjs';
const [dir, scale = '2'] = process.argv.slice(2);
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const files = fs.readdirSync(dir).filter((f) => /-(\d+)x(\d+)\.html$/.test(f));
for (const f of files) {
  const [, w, h] = f.match(/-(\d+)x(\d+)\.html$/);
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve(dir, f)).href); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(dir, f.replace(/\.html$/, '.png')) });
  console.log('rendered', f); await ctx.close();
}
await browser.close();
