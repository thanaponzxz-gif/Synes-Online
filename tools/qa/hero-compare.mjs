// DES-011: Hero 002 (trial) next to Seyrin in the real game camera at 844x390: standing and running pictures of both, the size of
// each on screen (the pixels that change when the hero is hidden), its mean colour, and how many of its pixels are close to the
// two reserved warning colours (#FF7A1A, #FF3355).
// Needs the vite dev server with the private inbox:  SYNES_SEYRIN_DIR=<inbox> npx vite --port 5181 --strictPort
// Usage: node tools/qa/hero-compare.mjs [http://localhost:5181] [outDir] [low|medium]
// The pictures show private files: keep them out of git (tools/qa/out is ignored). Emulated Chromium + SwiftShader: not a phone result.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const base = process.argv[2] || 'http://localhost:5181';
const out = process.argv[3] || 'tools/qa/out/hero-compare';
const tier = process.argv[4] || 'medium';
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const all = {};

for (const who of ['seyrin', 'hero002']) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((t) => { try { localStorage.setItem('synes.quality', t); } catch { /* storage blocked */ } }, tier);
  await page.goto(`${base}/?ruleset=ninja-roam-1&offline&autostart&seed=7&boss=old${who === 'hero002' ? '&hero=hero002' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__seyrinHero?.snapshot().attached, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const snap = await page.evaluate(() => window.__seyrinHero.snapshot());
  /** the hero's own pixels: the frame with it minus the frame without it */
  const measure = (name) => page.evaluate((name) => {
    const S = window.__synes, v = S.view, w = S.world; w.player.hp = w.player.maxHp;
    const hero = v.scene.getObjectByName('seyrin-hero'), cv = v.renderer.domElement, pr = cv.width / cv.clientWidth;
    const grab = () => { v.renderer.render(v.scene, v.camera); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0); return { c, d: g.getImageData(0, 0, c.width, c.height).data }; };
    const fx = v.scene.getObjectByName('ninja-fx'); const fxWas = fx?.visible; if (fx) fx.visible = false;
    const a = grab(); hero.visible = false; const b = grab(); hero.visible = true; if (fx) fx.visible = fxWas;
    v.renderer.render(v.scene, v.camera);
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0, r = 0, g = 0, bl = 0, warm = 0, red = 0;
    const near = (R, G, B, c) => Math.hypot(R - c[0], G - c[1], B - c[2]) < 70;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
      const i = (y * cv.width + x) * 4;
      if (Math.abs(a.d[i] - b.d[i]) + Math.abs(a.d[i + 1] - b.d[i + 1]) + Math.abs(a.d[i + 2] - b.d[i + 2]) < 24) continue;
      n++; r += a.d[i]; g += a.d[i + 1]; bl += a.d[i + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (near(a.d[i], a.d[i + 1], a.d[i + 2], [255, 122, 26])) warm++;
      if (near(a.d[i], a.d[i + 1], a.d[i + 2], [255, 51, 85])) red++;
    }
    const zoom = document.createElement('canvas'); zoom.width = 600; zoom.height = 600;
    const z = zoom.getContext('2d'); z.imageSmoothingEnabled = false;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, side = 150 * pr;
    z.drawImage(a.c, cx - side / 2, cy - side / 2, side, side, 0, 0, 600, 600);
    return { name, heightPx: (y1 - y0 + 1) / pr, widthPx: (x1 - x0 + 1) / pr, pixels: Math.round(n / pr / pr), mean: [r / n, g / n, bl / n].map((q) => Math.round(q)),
      nearOrange: Math.round(warm / pr / pr), nearRed: Math.round(red / pr / pr), full: a.c.toDataURL('image/png'), zoom: zoom.toDataURL('image/png') };
  }, name);
  const save = (m) => { for (const k of ['full', 'zoom']) { fs.writeFileSync(path.join(out, `${tier}-${who}-${m.name}${k === 'zoom' ? '-zoom' : ''}.png`), Buffer.from(m[k].split(',')[1], 'base64')); delete m[k]; } return m; };
  const rows = [];
  // standing, seen from behind (the game camera) and facing the camera
  await page.evaluate(() => { const p = window.__synes.world.player; p.fx = 0; p.fz = -1; });
  await page.waitForTimeout(600); rows.push(save(await measure('stand-back')));
  await page.evaluate(() => { const p = window.__synes.world.player; p.fx = 0; p.fz = 1; });
  await page.waitForTimeout(600); rows.push(save(await measure('stand-front')));
  await page.evaluate(() => { const p = window.__synes.world.player; p.fx = 1; p.fz = 0; });
  await page.waitForTimeout(600); rows.push(save(await measure('stand-side')));
  // running to the right, then towards the camera
  await page.keyboard.down('KeyD'); await page.waitForTimeout(900); rows.push(save(await measure('run-side'))); await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyS'); await page.waitForTimeout(900); rows.push(save(await measure('run-front'))); await page.keyboard.up('KeyS');
  all[who] = { file: snap.stats, failedChecks: snap.failedChecks, standIns: (await page.evaluate(() => window.__seyrinHero.snapshot().standIns)), rows, errors };
  console.log(`${who}: ${snap.stats.tris} tris · ${snap.stats.joints} joints · ${snap.stats.bytes} bytes · failed checks: ${snap.failedChecks.join(', ') || 'none'} · page errors: ${errors.length}`);
  for (const r of rows) console.log(`  ${r.name.padEnd(12)} ${r.heightPx.toFixed(1)} px tall · ${r.widthPx.toFixed(1)} px wide · ${r.pixels} px² · mean rgb ${r.mean.join(',')} · near #FF7A1A ${r.nearOrange} px · near #FF3355 ${r.nearRed} px`);
  await ctx.close();
}
fs.writeFileSync(path.join(out, `compare-${tier}.json`), JSON.stringify(all, null, 1));
await browser.close();
