// P-AB (VFX v2 prototype): pack the 16 Kenney Particle Pack 1.1 (CC0) textures used by `?fx=v2` / `?vfxlab=1` into ONE 512 px
// grayscale atlas (4 x 4 cells of 128 px) + a provenance JSON. Experimental, flag-only, NOT APPROVED (ADR-006 / ADR-007).
// Source: the "PNG (Black background)" variant (white shape on black = a coverage mask), downscaled 512 -> 256 -> 128 with
// canvas smoothing. Cell 0 also gets the 6 px white patch (pixels 1..6) that plain-colour vertices sample (fxV2Prims.ts WHITE_U/V).
// Usage (Playwright + Edge, no network):
//   NODE_PATH=<codex runtime node_modules> node tools/exp/fxV2/build-atlas.mjs <kenney src dir> [manifest.json]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FRAMES = ['slash_02', 'slash_04', 'scratch_01', 'trace_06', 'circle_02', 'circle_05', 'flare_01', 'star_07',
  'star_09', 'magic_03', 'magic_02', 'twirl_02', 'smoke_07', 'spark_05', 'dirt_01', 'light_01'];
const SRC = resolve(process.argv[2] ?? 'C:/SYNES_ASSETS/_work/kenney_particle_2026-12-02/src');
const MANIFEST = process.argv[3] ?? join(SRC, '..', 'out', 'manifest.json');
const OUT = resolve('public/assets/exp/fx/vfx_prismatic_atlas_v01.png');
const PROV = resolve('docs/qa/p-ab-vfx-v2/atlas_v01.json');
const EDGE = process.env.SYNES_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sha = (b) => createHash('sha256').update(b).digest('hex');

let manifest = null; try { manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')); } catch { /* optional */ }
const items = FRAMES.map((f) => {
  const file = `PNG (Black background)/${f}.png`, bytes = readFileSync(join(SRC, file));
  const m = manifest?.items?.find((it) => it.file === file);
  if (m && m.sha256 !== sha(bytes)) throw new Error(`${file}: sha256 differs from the manifest`);
  return { frame: f, file, sha256: sha(bytes), bytes: bytes.length, b64: bytes.toString('base64') };
});

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  const dataUrl = await page.evaluate(async (list) => {
    const atlas = document.createElement('canvas'); atlas.width = atlas.height = 512;
    const ax = atlas.getContext('2d'); ax.fillStyle = '#000'; ax.fillRect(0, 0, 512, 512);
    const step = (img, w) => { const c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, w); return c; };
    for (let i = 0; i < list.length; i++) {
      const img = new Image(); img.src = 'data:image/png;base64,' + list[i]; await img.decode();
      const c128 = step(step(img, 256), 128);
      // grayscale: luminance of the black-background art (it is already gray; this drops any tint)
      const cx = c128.getContext('2d'), d = cx.getImageData(0, 0, 128, 128);
      for (let p = 0; p < d.data.length; p += 4) { const y = Math.round(0.2126 * d.data[p] + 0.7152 * d.data[p + 1] + 0.0722 * d.data[p + 2]); d.data[p] = d.data[p + 1] = d.data[p + 2] = y; d.data[p + 3] = 255; }
      cx.putImageData(d, 0, 0);
      ax.drawImage(c128, (i % 4) * 128, Math.floor(i / 4) * 128);
    }
    // white patch for plain-colour vertices (cell 0 top-left), black ring around it up to pixel 9
    ax.fillStyle = '#000'; ax.fillRect(0, 0, 9, 9); ax.fillStyle = '#fff'; ax.fillRect(1, 1, 6, 6);
    return atlas.toDataURL('image/png');
  }, items.map((it) => it.b64));
  const png = Buffer.from(dataUrl.split(',')[1], 'base64');
  mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, png);
  mkdirSync(dirname(PROV), { recursive: true });
  writeFileSync(PROV, JSON.stringify({
    atlas: 'public/assets/exp/fx/vfx_prismatic_atlas_v01.png', sha256: sha(png), bytes: png.length, px: 512, cell: 128, grid: 4,
    status: 'experimental, flag-only (?fx=v2 / ?vfxlab=1), NOT APPROVED',
    whitePatch: { cell: 0, px: [1, 6] }, source: 'Kenney Particle Pack 1.1, "PNG (Black background)" variant, downscaled 512->256->128, luminance only',
    pack: { name: 'Kenney Particle Pack 1.1', zipSha256: manifest?.zipSha256 ?? 'b631d4b07f7002549fdcf155f01141ad482f79f3440e4e301eed49ce5f1d8958', license: 'CC0 1.0 (License.txt in the zip)', url: 'https://kenney.nl/assets/particle-pack' },
    frames: items.map((it, i) => ({ index: i, frame: it.frame, cell: [i % 4, Math.floor(i / 4)], source: it.file, sha256: it.sha256, bytes: it.bytes })),
  }, null, 1) + '\n');
  console.log(`atlas ${OUT} ${png.length} B sha256 ${sha(png)}`);
} finally { await browser.close(); }
