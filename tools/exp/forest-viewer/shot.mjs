// Capture the forest_v1 viewer on the real GPU (Edge headless).
// usage: node tools/exp/forest-viewer/shot.mjs <playwright module path> <out dir> [base url]
import { createRequire } from 'node:module';
const [pwPath, outDir, base = 'http://localhost:5312'] = process.argv.slice(2);
const { chromium } = createRequire(pwPath)('playwright');
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'],
});
for (const [mode, file, w, h] of [['sheet', 'contact-forest_v1.jpg', 2240, 1600], ['grove', 'mock-grove.jpg', 1920, 1080]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  await page.goto(`${base}/tools/exp/forest-viewer/?mode=${mode}&w=${w}&h=${h}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; });
  await page.screenshot({ path: `${outDir}/${file}`, type: 'jpeg', quality: 88 });
  console.log(mode, '->', file, '| GPU:', gpu);
  await page.close();
}
await browser.close();
