// Fire ult VFX (DES-040 §1, owner 2026-12-04 "ปรับสกิลอันติเป็นสายไฟเน้นสีแดง"): pack the 8 Kenney Particle Pack 1.1 (CC0) textures the
// effect uses into ONE 1024 x 512 RGBA atlas (4 x 2 cells of 256 px) + a provenance JSON. Asset first (owner 2026-12-03): nothing is drawn
// by hand, the cells are the pack's own art with a levels curve on the alpha.
//   cell 0 flame_05  -> a rising flame tongue          cell 4 fire_01   -> the fireball on an enemy hit
//   cell 1 flame_06  -> a second tongue (bent)         cell 5 smoke_05  -> the smoke after the burn
//   cell 2 muzzle_01 -> the eruption from the ground   cell 6 trace_04  -> an ember streak
//   cell 3 muzzle_03 -> a second eruption shape        cell 7 flare_01  -> the flash of the heavy blow
// RGB is white everywhere, so the game tints each sprite with its vertex colour (dark crimson / blood / pale gold; never the reserved
// warning colours, tests/fireUlt.test.ts). Source: the "PNG (Black background)" variant (white art on black = a coverage mask), 512 -> 256.
// Usage (Playwright + Edge, no network):
//   NODE_PATH=<codex runtime node_modules> node tools/exp/fireUlt/build-atlas.mjs [<kenney src dir>] [manifest.json]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FRAMES = [
  { frame: 'flame_05', lo: 0.03, hi: 0.7 },
  { frame: 'flame_06', lo: 0.03, hi: 0.7 },
  { frame: 'muzzle_01', lo: 0.04, hi: 0.75 },
  { frame: 'muzzle_03', lo: 0.04, hi: 0.75 },
  { frame: 'fire_01', lo: 0.04, hi: 0.8 },
  { frame: 'smoke_05', lo: 0.04, hi: 0.9 },
  { frame: 'trace_04', lo: 0.05, hi: 0.7 },
  { frame: 'flare_01', lo: 0.02, hi: 0.6 },
];
const CELL = 256, COLS = 4, ROWS = 2;
const SRC = resolve(process.argv[2] ?? 'C:/SYNES_ASSETS/_work/kenney_particle_2026-12-02/src');
const MANIFEST = process.argv[3] ?? join(SRC, '..', 'out', 'manifest.json');
const OUT = resolve('public/assets/fx/kenney/fx_fire_ult_atlas_v01.png');
const PROV = resolve('docs/qa/ult-fire/atlas_v01.json');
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
  const dataUrl = await page.evaluate(async ([list, CELL, COLS, ROWS]) => {
    const atlas = document.createElement('canvas'); atlas.width = CELL * COLS; atlas.height = CELL * ROWS;
    const ax = atlas.getContext('2d'); ax.clearRect(0, 0, atlas.width, atlas.height);
    const ss = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < list.length; i++) {
      const it = list[i], img = new Image(); img.src = 'data:image/png;base64,' + it.b64; await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = CELL; const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, CELL, CELL);
      const d = cx.getImageData(0, 0, CELL, CELL);
      for (let p = 0; p < d.data.length; p += 4) {
        const y = (0.2126 * d.data[p] + 0.7152 * d.data[p + 1] + 0.0722 * d.data[p + 2]) / 255;
        d.data[p] = d.data[p + 1] = d.data[p + 2] = 255; d.data[p + 3] = Math.round(255 * ss(it.lo, it.hi, y));
      }
      // a 2 px clear border so neighbouring cells never bleed into each other (mipmaps, filtering)
      for (let yy = 0; yy < CELL; yy++) for (let xx = 0; xx < CELL; xx++) if (xx < 2 || yy < 2 || xx >= CELL - 2 || yy >= CELL - 2) d.data[(yy * CELL + xx) * 4 + 3] = 0;
      cx.putImageData(d, 0, 0);
      ax.drawImage(c, (i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    }
    return atlas.toDataURL('image/png');
  }, [items.map(({ b64, lo, hi }) => ({ b64, lo, hi })), CELL, COLS, ROWS]);
  const png = Buffer.from(dataUrl.split(',')[1], 'base64');
  mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, png);
  mkdirSync(dirname(PROV), { recursive: true });
  writeFileSync(PROV, JSON.stringify({
    atlas: 'public/assets/fx/kenney/fx_fire_ult_atlas_v01.png', sha256: sha(png), bytes: png.length, w: CELL * COLS, h: CELL * ROWS, cell: CELL, cols: COLS, rows: ROWS,
    use: 'fire ult VFX (src/render/fireUltFx.ts): tongue, tongue 2, eruption, eruption 2, fireball, smoke, ember, flash',
    source: 'Kenney Particle Pack 1.1, "PNG (Black background)" variant, 512->256; RGB white, alpha = smoothstep(lo, hi, luminance), 2 px clear border',
    pack: { name: 'Kenney Particle Pack 1.1', zipSha256: manifest?.zipSha256 ?? 'b631d4b07f7002549fdcf155f01141ad482f79f3440e4e301eed49ce5f1d8958', license: 'CC0 1.0 (License.txt in the zip)', url: 'https://kenney.nl/assets/particle-pack' },
    frames: items.map((it, i) => ({ index: i, frame: it.frame, cell: [i % COLS, Math.floor(i / COLS)], alphaCurve: [it.lo, it.hi], source: it.file, sha256: it.sha256, bytes: it.bytes })),
  }, null, 1) + '\n');
  console.log(`atlas ${OUT} ${png.length} B sha256 ${sha(png)}`);
} finally { await browser.close(); }
