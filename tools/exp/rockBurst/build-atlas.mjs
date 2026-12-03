// Rock-shatter VFX (owner 2026-12-04 "อยากให้มีเอฟเฟคหินแตกกระจายบริเวณที่สกิล"): pack the 4 Kenney Particle Pack 1.1 (CC0)
// textures the effect uses into ONE 256 px RGBA atlas (2 x 2 cells of 128 px) + a provenance JSON. Asset-first (owner 2026-12-03):
// nothing here is drawn by hand, the cells are the pack's own art with a levels curve on the alpha.
//   cell 0 smoke_07  -> the dust / snow puff (alpha = luminance)
//   cell 1 spark_02  -> the ground crack: the branching lines only (alpha = smoothstep(0.42, 0.85, luminance) drops the glow haze)
//   cell 2 dirt_01   -> the rubble scatter on the ground (alpha = luminance)
//   cell 3 smoke_02  -> a second puff shape (alpha = luminance)
// RGB is white everywhere, so the game tints each sprite with its vertex colour (never the reserved warning colours).
// Source: the "PNG (Black background)" variant (white art on black = a coverage mask), downscaled 512 -> 256 -> 128 with canvas smoothing.
// Usage (Playwright + Edge, no network):
//   NODE_PATH=<codex runtime node_modules> node tools/exp/rockBurst/build-atlas.mjs [<kenney src dir>] [manifest.json]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FRAMES = [
  { frame: 'smoke_07', lo: 0.04, hi: 0.9 },
  { frame: 'spark_02', lo: 0.42, hi: 0.85 },
  { frame: 'dirt_01', lo: 0.04, hi: 0.8 },
  { frame: 'smoke_02', lo: 0.04, hi: 0.9 },
];
const SRC = resolve(process.argv[2] ?? 'C:/SYNES_ASSETS/_work/kenney_particle_2026-12-02/src');
const MANIFEST = process.argv[3] ?? join(SRC, '..', 'out', 'manifest.json');
const OUT = resolve('public/assets/fx/kenney/fx_rock_burst_atlas_v01.png');
const PROV = resolve('docs/qa/rock-burst/atlas_v01.json');
const EDGE = process.env.SYNES_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sha = (b) => createHash('sha256').update(b).digest('hex');

let manifest = null; try { manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')); } catch { /* optional */ }
const items = FRAMES.map((f) => {
  const file = `PNG (Black background)/${f.frame}.png`, bytes = readFileSync(join(SRC, file));
  const m = manifest?.items?.find((it) => it.file === file);
  if (m && m.sha256 !== sha(bytes)) throw new Error(`${file}: sha256 differs from the manifest`);
  return { ...f, file, sha256: sha(bytes), bytes: bytes.length, b64: bytes.toString('base64') };
});

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  const dataUrl = await page.evaluate(async (list) => {
    const atlas = document.createElement('canvas'); atlas.width = atlas.height = 256;
    const ax = atlas.getContext('2d'); ax.clearRect(0, 0, 256, 256);
    const step = (img, w) => { const c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, w); return c; };
    const ss = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < list.length; i++) {
      const it = list[i], img = new Image(); img.src = 'data:image/png;base64,' + it.b64; await img.decode();
      const c128 = step(step(img, 256), 128), cx = c128.getContext('2d'), d = cx.getImageData(0, 0, 128, 128);
      for (let p = 0; p < d.data.length; p += 4) {
        const y = (0.2126 * d.data[p] + 0.7152 * d.data[p + 1] + 0.0722 * d.data[p + 2]) / 255;
        d.data[p] = d.data[p + 1] = d.data[p + 2] = 255; d.data[p + 3] = Math.round(255 * ss(it.lo, it.hi, y));
      }
      cx.putImageData(d, 0, 0);
      ax.drawImage(c128, (i % 2) * 128, Math.floor(i / 2) * 128);
    }
    return atlas.toDataURL('image/png');
  }, items.map(({ b64, lo, hi }) => ({ b64, lo, hi })));
  const png = Buffer.from(dataUrl.split(',')[1], 'base64');
  mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, png);
  mkdirSync(dirname(PROV), { recursive: true });
  writeFileSync(PROV, JSON.stringify({
    atlas: 'public/assets/fx/kenney/fx_rock_burst_atlas_v01.png', sha256: sha(png), bytes: png.length, px: 256, cell: 128, grid: 2,
    use: 'rock-shatter VFX (src/render/rockBurstFx.ts): puff, crack, rubble, puff 2',
    source: 'Kenney Particle Pack 1.1, "PNG (Black background)" variant, downscaled 512->256->128; RGB white, alpha = smoothstep(lo, hi, luminance)',
    pack: { name: 'Kenney Particle Pack 1.1', zipSha256: manifest?.zipSha256 ?? 'b631d4b07f7002549fdcf155f01141ad482f79f3440e4e301eed49ce5f1d8958', license: 'CC0 1.0 (License.txt in the zip)', url: 'https://kenney.nl/assets/particle-pack' },
    frames: items.map((it, i) => ({ index: i, frame: it.frame, cell: [i % 2, Math.floor(i / 2)], alphaCurve: [it.lo, it.hi], source: it.file, sha256: it.sha256, bytes: it.bytes })),
  }, null, 1) + '\n');
  console.log(`atlas ${OUT} ${png.length} B sha256 ${sha(png)}`);
} finally { await browser.close(); }
