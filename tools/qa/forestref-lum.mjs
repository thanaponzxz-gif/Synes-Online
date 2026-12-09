// forest-ref-A: how bright / contrasty each level's 3D picture is (idle frame, HUD hidden), plain Node. The review's aim: a warm light path in
// deep green, not a darker screen. Prints mean display luminance (0-255, Rec.709 on sRGB values), p05 / p95, the path-to-grass ratio is NOT
// estimated here (no masks). Corner mean = the outer 12 % ring of the picture against the centre third: what the vignette does.
//   node tools/qa/forestref-lum.mjs <shots dir> [scene=idle]
import fs from 'node:fs';
import { readPng } from './pngdiff.mjs';
const [dir, scene = 'idle'] = process.argv.slice(2);
for (const tier of ['low', 'medium']) for (const orient of ['port', 'land']) {
  const out = [];
  for (const L of ['B0', 'A1', 'A2', 'A3', 'A4']) {
    const f = `${dir}/${tier}-${orient}-${L}-${scene}-3d.png`; if (!fs.existsSync(f)) continue;
    const P = readPng(f), n = P.w * P.h, ys = new Float64Array(n); let sum = 0, cs = 0, cn = 0, es = 0, en = 0;
    for (let k = 0, i = 0; k < n; k++, i += 4) { const y = 0.2126 * P.px[i] + 0.7152 * P.px[i + 1] + 0.0722 * P.px[i + 2]; ys[k] = y; sum += y;
      const x = k % P.w, yy = (k / P.w) | 0, ex = Math.min(x, P.w - 1 - x) / P.w, ey = Math.min(yy, P.h - 1 - yy) / P.h;
      if (Math.min(ex, ey) < 0.06) { es += y; en++; } else if (x > P.w / 3 && x < 2 * P.w / 3 && yy > P.h / 3 && yy < 2 * P.h / 3) { cs += y; cn++; } }
    const s = Float64Array.from(ys).sort(), q = (p) => s[Math.floor(p * (n - 1))];
    out.push(`${L}: mean ${(sum / n).toFixed(1)} p05 ${q(0.05).toFixed(0)} p95 ${q(0.95).toFixed(0)} edge/centre ${(es / en / (cs / cn)).toFixed(3)}`);
  }
  console.log(`${tier}-${orient} ${scene} | ${out.join(' | ')}`);
}
