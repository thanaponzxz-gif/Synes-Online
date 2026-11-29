// Counts pixels close to the two warning-only colours (#FF7A1A orange, #FF3355 red) in PNG files served by serve.mjs.
//   node tools/exp/vfx-research/color-check.mjs <base> <path under the server>...   e.g. /tex/effects/holy/holy-nova/lit/grid/sprite-sheet.png
// "close" = RGB distance <= 60 to either colour and alpha >= 32. Also counts the warm band the stage-1 VFX rule avoids
// (hue 320..50 deg with saturation >= 0.45 and value >= 0.45). Prints one JSON line per file.
import fs from 'node:fs';
import { chromium } from '../../qa/pw.mjs';
const [base, ...files] = process.argv.slice(2);
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {});
const page = await browser.newPage();
await page.goto(`${base}/sheet.html`).catch(() => {});
for (const f of files) {
  const r = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let vis = 0, orange = 0, red = 0, warm = 0;
    const near = (r, g2, b, R, G, B) => (r - R) ** 2 + (g2 - G) ** 2 + (b - B) ** 2 <= 3600;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 32) continue; const r = d[i], g2 = d[i + 1], b = d[i + 2]; vis++;
      if (near(r, g2, b, 255, 122, 26)) orange++; if (near(r, g2, b, 255, 51, 85)) red++;
      const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), s = mx ? (mx - mn) / mx : 0, v = mx / 255;
      if (s >= 0.45 && v >= 0.45) { let h = 0; const dd = mx - mn; if (mx === r) h = ((g2 - b) / dd) % 6; else if (mx === g2) h = (b - r) / dd + 2; else h = (r - g2) / dd + 4; h = (h * 60 + 360) % 360; if (h >= 320 || h <= 50) warm++; }
    }
    return { w: c.width, h: c.height, visible: vis, nearOrange: orange, nearRed: red, warmBand: warm };
  }, base + f).catch((e) => ({ error: String(e) }));
  console.log(JSON.stringify({ file: f, ...r }));
}
await browser.close();
