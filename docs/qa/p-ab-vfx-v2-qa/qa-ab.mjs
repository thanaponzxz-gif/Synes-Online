// QA (independent) item 1: flag off vs main. usage: node qa-ab.mjs <base> <outdir>
// field + boss arena x q low|medium|high: calls/tris/programs/textures/geometries at fixed ticks + canvas PNG.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { createHash } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ARGS });
const res = {};
for (const scene of ['field', 'boss']) for (const q of ['low', 'medium', 'high']) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  await page.addInitScript((t) => { try { localStorage.setItem('synes.quality', t); } catch {} let s = 0x9e3779b9; Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }, q);
  await page.goto(`${base}/?ruleset=ninja-roam-1&offline&autostart&seed=1&placeholder&qafreeze&q=${q}${scene === 'boss' ? '&start=boss' : ''}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 120000 });
  const rows = [];
  for (const n of [30, 60]) {
    const r = await page.evaluate((n) => { window.__synesQA.stepTicks(n); const i = window.__synes.view.renderer.info; const cv = window.__synes.view.renderer.domElement; return { tick: window.__synes.world.tick, calls: i.render.calls, tris: i.render.triangles, programs: i.programs?.length, textures: i.memory.textures, geometries: i.memory.geometries, png: cv.toDataURL('image/png') }; }, n);
    const buf = Buffer.from(r.png.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, `${scene}-${q}-${rows.length}.png`), buf);
    rows.push({ tick: r.tick, calls: r.calls, tris: r.tris, programs: r.programs, textures: r.textures, geometries: r.geometries, sha: createHash('sha256').update(buf).digest('hex').slice(0, 16) });
  }
  res[`${scene}/${q}`] = rows; console.log(scene, q, JSON.stringify(rows)); await ctx.close();
}
fs.writeFileSync(path.join(out, 'numbers.json'), JSON.stringify(res, null, 1)); await browser.close();
