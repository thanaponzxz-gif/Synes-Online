// Fire ult VFX atlas v03 (DES-040, DES-041 meteors; owner 2026-12-05 "ถ้ามีลูกไฟลูกยังหล่นมาจากไฟล" + concept): ONE 1024 x 768 RGBA texture + a
// provenance JSON. Asset first (owner 2026-12-03): nothing is drawn by hand, every cell is a pack's own art with a levels curve on the alpha.
//   rows 0-1 (cells of 256 px, Kenney Particle Pack 1.1, CC0) - the same 8 as v01:
//     cell 0 flame_05  a rising flame tongue          cell 4 fire_01   a fireball burst
//     cell 1 flame_06  a second tongue (bent)         cell 5 smoke_05  smoke
//     cell 2 muzzle_01 an eruption from the ground    cell 6 trace_04  an ember streak
//     cell 3 muzzle_03 a second eruption shape        cell 7 flare_01  a flash
//   row 2 (y 512-640, 8 cells of 128 px): Elemental Magic VFX LITE `fire_projectile` (8-frame loop, faces right: head at the right,
//     tail to the left), the falling meteor. Licence (README in the pack): free in games, edits allowed, no resale / redistribution as
//     standalone assets; the owner approved keeping this pack's sheets in this repo (2026-12-03, docs/ASSETS.md).
//   row 3 (y 640-768, cells of 128 px): Kenney spark_02 -> the thin fire cracks on the ground (alpha = smoothstep(0.42, 0.85): only the
//     branching strokes, no haze; the same curve the rock-burst atlas uses)
// RGB is white everywhere, alpha = smoothstep(lo, hi, luminance): the game tints each sprite with its vertex colour (the DES-040 dark reds and
// golden core; the projectile's own baked orange is dropped, it sat near the reserved warning orange). Kenney source: the "PNG (Black
// background)" variant 512 -> 256; the projectile: the 192 px HD sheet 192 -> 128.
// Usage (Playwright + Edge, no network):
//   NODE_PATH=<codex runtime node_modules> node tools/exp/fireUlt/build-atlas.mjs [<kenney src dir>] [<fire_projectile_sheet_192px_8f.png>]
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
const PROJ = { lo: 0.06, hi: 0.8, frames: 8, src: 192, cell: 128 };
const CRACK = { frame: 'spark_02', lo: 0.42, hi: 0.85, cell: 128, y: 640 };
const CELL = 256, COLS = 4, W = 1024, H = 512 + PROJ.cell + CRACK.cell;
const SRC = resolve(process.argv[2] ?? 'C:/SYNES_ASSETS/_work/kenney_particle_2026-12-02/src');
const PROJ_SRC = resolve(process.argv[3] ?? 'C:/SYNES_ASSETS/_work/elemental_magic_lite_2026-12-05/Elemental_Magic_VFX_LITE/Fire/fire_projectile/fire_projectile_sheet_192px_8f.png');
const MANIFEST = join(SRC, '..', 'out', 'manifest.json');
const OUT = resolve('public/assets/fx/kenney/fx_fire_ult_atlas_v03.png');
const PROV = resolve('docs/qa/ult-fire/atlas_v03.json');
const EDGE = process.env.SYNES_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sha = (b) => createHash('sha256').update(b).digest('hex');

let manifest = null; try { manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')); } catch { /* optional */ }
const items = FRAMES.map((f) => {
  const file = `PNG (Black background)/${f.frame}.png`, bytes = readFileSync(join(SRC, file));
  const m = manifest?.items?.find((it) => it.file === file);
  if (m && m.sha256 !== sha(bytes)) throw new Error(`${file}: sha256 differs from the manifest`);
  return { ...f, file, sha256: sha(bytes), bytes: bytes.length, b64: bytes.toString('base64') };
});
const projBytes = readFileSync(PROJ_SRC);
const crackFile = `PNG (Black background)/${CRACK.frame}.png`, crackBytes = readFileSync(join(SRC, crackFile));

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  const dataUrl = await page.evaluate(async ([list, proj, P, CELL, COLS, W, H, crack, CR]) => {
    const atlas = document.createElement('canvas'); atlas.width = W; atlas.height = H;
    const ax = atlas.getContext('2d'); ax.clearRect(0, 0, W, H);
    const ss = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
    /** draw `img` (sx, sy, sw, sh) into a size x size cell at (dx, dy): RGB white, alpha = levels(luminance x source alpha), 2 px clear border */
    const cell = (img, sx, sy, sw, sh, size, dx, dy, lo, hi) => {
      const c = document.createElement('canvas'); c.width = c.height = size; const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
      const d = cx.getImageData(0, 0, size, size);
      for (let p = 0; p < d.data.length; p += 4) {
        const y = ((0.2126 * d.data[p] + 0.7152 * d.data[p + 1] + 0.0722 * d.data[p + 2]) / 255) * (d.data[p + 3] / 255);
        d.data[p] = d.data[p + 1] = d.data[p + 2] = 255; d.data[p + 3] = Math.round(255 * ss(lo, hi, y));
      }
      for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) if (xx < 2 || yy < 2 || xx >= size - 2 || yy >= size - 2) d.data[(yy * size + xx) * 4 + 3] = 0;
      cx.putImageData(d, 0, 0); ax.drawImage(c, dx, dy);
    };
    for (let i = 0; i < list.length; i++) {
      const it = list[i], img = new Image(); img.src = 'data:image/png;base64,' + it.b64; await img.decode();
      cell(img, 0, 0, img.width, img.height, CELL, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, it.lo, it.hi);
    }
    const sheet = new Image(); sheet.src = 'data:image/png;base64,' + proj; await sheet.decode();
    for (let f = 0; f < P.frames; f++) cell(sheet, f * P.src, 0, P.src, P.src, P.cell, f * P.cell, 512, P.lo, P.hi);
    const ck = new Image(); ck.src = 'data:image/png;base64,' + crack; await ck.decode();
    cell(ck, 0, 0, ck.width, ck.height, CR.cell, 0, CR.y, CR.lo, CR.hi);
    return atlas.toDataURL('image/png');
  }, [items.map(({ b64, lo, hi }) => ({ b64, lo, hi })), projBytes.toString('base64'), PROJ, CELL, COLS, W, H, crackBytes.toString('base64'), CRACK]);
  const png = Buffer.from(dataUrl.split(',')[1], 'base64');
  mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, png);
  mkdirSync(dirname(PROV), { recursive: true });
  writeFileSync(PROV, JSON.stringify({
    atlas: 'public/assets/fx/kenney/fx_fire_ult_atlas_v03.png', sha256: sha(png), bytes: png.length, w: W, h: H,
    use: 'fire ult VFX (src/render/fireUltFx.ts): 8 Kenney cells (256 px, rows 0-1) + 8 projectile frames (128 px, row 2) + the crack (128 px, row 3)',
    crack: { frame: CRACK.frame, source: crackFile, sha256: sha(crackBytes), bytes: crackBytes.length, cellPx: CRACK.cell, y: CRACK.y, alphaCurve: [CRACK.lo, CRACK.hi], license: 'CC0 1.0 (Kenney)' },
    kenney: { name: 'Kenney Particle Pack 1.1', zipSha256: manifest?.zipSha256 ?? 'b631d4b07f7002549fdcf155f01141ad482f79f3440e4e301eed49ce5f1d8958', license: 'CC0 1.0 (License.txt in the zip)',
      frames: items.map((it, i) => ({ index: i, frame: it.frame, cell: [i % COLS, Math.floor(i / COLS)], alphaCurve: [it.lo, it.hi], source: it.file, sha256: it.sha256, bytes: it.bytes })) },
    projectile: { pack: 'Elemental Magic VFX LITE (FREE), walrussoundqueen (itch.io)', zipSha256: '670e3bb7a2b0d1ff (Elemental_Magic_VFX_LITE.zip, as in docs/ASSETS.md)',
      license: 'README in the pack: free in commercial and non-commercial games, edits allowed, no resale / redistribution as standalone assets; owner approved this pack in this repo 2026-12-03',
      source: 'Fire/fire_projectile/fire_projectile_sheet_192px_8f.png', sha256: sha(projBytes), bytes: projBytes.length, frames: PROJ.frames, cellPx: PROJ.cell, y: 512,
      edit: 'recoloured to a white luminance mask (alpha = smoothstep(lo, hi, luminance x alpha)), 192 -> 128 px', alphaCurve: [PROJ.lo, PROJ.hi] },
  }, null, 1) + '\n');
  console.log(`atlas ${OUT} ${png.length} B sha256 ${sha(png)}`);
} finally { await browser.close(); }
