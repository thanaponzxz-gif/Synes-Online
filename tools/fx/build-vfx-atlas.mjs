// DES-045 §7 (team A, owner approved 2026-12-07): ONE VFX atlas per tier, repacked from sprites the project already has.
//   Low           fx_vfx_atlas_low_v01.png  512 x 512, 8 x 8 cells of 64 px  = 1 MiB RGBA8 on the GPU, no mipmaps
//   Medium / High fx_vfx_atlas_v01.png     1024 x 1024, 8 x 8 cells of 128 px = 4 MiB RGBA8 on the GPU, no mipmaps
// Both have the same layout (src/render/fxAtlasCells.ts reads it), so a UV is the same on every tier. Every cell is RGB white with a
// 2 texel gutter (clear for sprites, the edge repeated for the strip cells), so the game tints it with its vertex colour and a
// linear filter never mixes two cells. Nothing is drawn by hand: each cell is a pack's own art with a levels curve on the alpha,
// or (the strip cells) that art re-mapped:
//   stroke6/8/10  a soft line across v: the edge falloff of Kenney trace_04 squeezed into 25 / 18.75 / 15 % of the width per side
//                 (= 1.5 px of a 6 / 8 / 10 px line, DES-045 §3), a clear middle, and Kenney smoke_07 noise taking at most 15 % of
//                 the alpha; along u it holds, so the game stretches it along a line of any length
//   ring          Kenney circle_03's bright band unwrapped (u = angle, v = radius): the soft 3 px decal line of §2
//   rune          one sector of Kenney magic_02 unwrapped (u = angle across one node to the next, v = radius): repeated round the field
// Sources: Kenney Particle Pack 1.1 ("PNG (Black background)" variant, CC0) and the 8 `fire_projectile` frames already in
// fx_fire_ult_atlas_v03.png (Elemental Magic VFX LITE, edited into a mask; not CC0: no resale / redistribution as a standalone asset;
// owner approved the pack in this repo 2026-12-03). Writes the two PNGs and docs/qa/vfx-mobile/atlas_v01.json (provenance, cells,
// the measured art box of each cell at alpha >= 0.2).
// Usage (Playwright + Edge, no network):
//   NODE_PATH=<codex runtime node_modules> node tools/fx/build-vfx-atlas.mjs [<kenney src dir>]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

/** the layout: index = row * 8 + column (row 0 at the top of the image). Keep in step with src/render/fxAtlasCells.ts FX_CELLS */
const CELLS = [
  { id: 'white', kind: 'white' },
  { id: 'stroke6', kind: 'stroke', ramp: 0.25 },
  { id: 'stroke8', kind: 'stroke', ramp: 0.1875 },
  { id: 'stroke10', kind: 'stroke', ramp: 0.15 },
  { id: 'ring', kind: 'unwrap', frame: 'circle_03', lo: 0.04, hi: 0.85, sector: 1, k: 0.55, pad: 0.7 },
  { id: 'rune', kind: 'unwrap', frame: 'magic_02', lo: 0.05, hi: 0.75, sector: 8, k: 0.3, rMin: 0.35, line: 0.7 },
  { id: 'slash', frame: 'slash_02', lo: 0.04, hi: 0.8 },
  { id: 'scratch', frame: 'scratch_01', lo: 0.04, hi: 0.8 },
  { id: 'trace', frame: 'trace_04', lo: 0.05, hi: 0.7 },
  { id: 'flare', frame: 'flare_01', lo: 0.02, hi: 0.6 },
  { id: 'star', frame: 'star_09', lo: 0.03, hi: 0.75 },
  { id: 'magic', frame: 'magic_02', lo: 0.05, hi: 0.75 },
  { id: 'circle', frame: 'circle_03', lo: 0.04, hi: 0.85 },
  { id: 'smoke7', frame: 'smoke_07', lo: 0.04, hi: 0.9 },
  { id: 'smoke5', frame: 'smoke_05', lo: 0.04, hi: 0.9 },
  { id: 'crack', frame: 'spark_02', lo: 0.42, hi: 0.85 },
  { id: 'dirt', frame: 'dirt_01', lo: 0.04, hi: 0.8 },
  { id: 'smoke2', frame: 'smoke_02', lo: 0.04, hi: 0.9 },
  { id: 'flame5', frame: 'flame_05', lo: 0.03, hi: 0.7 },
  { id: 'flame6', frame: 'flame_06', lo: 0.03, hi: 0.7 },
  { id: 'muzzle1', frame: 'muzzle_01', lo: 0.04, hi: 0.75 },
  { id: 'muzzle3', frame: 'muzzle_03', lo: 0.04, hi: 0.75 },
  { id: 'fire1', frame: 'fire_01', lo: 0.04, hi: 0.8 },
  { id: 'proj', kind: 'proj', frames: 8 }, // 8 cells from here, one frame each
];
const GRID = 8, GUTTER = 2;
const TIERS = [{ name: 'low', px: 512, out: 'public/assets/fx/kenney/fx_vfx_atlas_low_v01.png' }, { name: 'med', px: 1024, out: 'public/assets/fx/kenney/fx_vfx_atlas_v01.png' }];
const SRC = resolve(process.argv[2] ?? 'C:/SYNES_ASSETS/_work/kenney_particle_2026-12-02/src');
const FIRE = resolve('public/assets/fx/kenney/fx_fire_ult_atlas_v03.png');
const PROV = resolve('docs/qa/vfx-mobile/atlas_v01.json');
const EDGE = process.env.SYNES_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sha = (b) => createHash('sha256').update(b).digest('hex');

const frames = [...new Set(CELLS.filter((c) => c.frame).map((c) => c.frame).concat(['trace_04', 'smoke_07']))];
const src = Object.fromEntries(frames.map((f) => { const file = `PNG (Black background)/${f}.png`, b = readFileSync(join(SRC, file)); return [f, { file, b64: b.toString('base64'), sha256: sha(b), bytes: b.length }]; }));
const fireBytes = readFileSync(FIRE);

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  const result = await page.evaluate(async ([cells, srcB64, fireB64, tiers, GRID, GUTTER]) => {
    const load = async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); return img; };
    const imgs = {}; for (const [k, v] of Object.entries(srcB64)) imgs[k] = await load(v);
    const fire = await load(fireB64);
    const ss = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
    const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    /** luminance x alpha of an image as a Float32Array (w x h), drawn at w x h with high-quality smoothing */
    const lumOf = (img, w, h = w, sx = 0, sy = 0, sw = img.width, sh = img.height) => {
      const c = canvas(w, h), x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) out[i] = ((0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255) * (d[i * 4 + 3] / 255);
      return out;
    };
    // the edge falloff of trace_04: its mean cross-section (middle half of its rows), from the peak outward, normalised to 0..1
    const T = 256, tr = lumOf(imgs.trace_04, T), cross = new Float32Array(T);
    for (let y = T / 4; y < (3 * T) / 4; y++) for (let x = 0; x < T; x++) cross[x] += tr[y * T + x];
    let peak = 0; for (let x = 1; x < T; x++) if (cross[x] > cross[peak]) peak = x;
    const fall = []; for (let x = peak; x < T && cross[x] > cross[peak] * 0.02; x++) fall.push(cross[x] / cross[peak]);
    /** 0 at the edge .. 1 at the inner end of the ramp (q in 0..1), following trace_04's falloff mirrored */
    const ramp = (q) => { if (q >= 1) return 1; if (q <= 0) return 0; const i = (1 - q) * (fall.length - 1), a = Math.floor(i), f = i - a; return fall[a] * (1 - f) + (fall[Math.min(fall.length - 1, a + 1)] ?? 0) * f; };
    const noiseImg = imgs.smoke_07;
    /** polar unwrap of a square image: u = angle over [a0, a0 + span], v = radius over [r0, r1] (shares of the half size) */
    const unwrap = (lum, N, inner, a0, span, r0, r1) => {
      const out = new Float32Array(inner * inner);
      for (let y = 0; y < inner; y++) for (let x = 0; x < inner; x++) {
        const a = a0 + span * ((x + 0.5) / inner), r = (r0 + (r1 - r0) * ((y + 0.5) / inner)) * (N / 2);
        const px = N / 2 + Math.cos(a) * r - 0.5, py = N / 2 + Math.sin(a) * r - 0.5, ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
        const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= N || yy >= N ? 0 : lum[yy * N + xx]);
        out[y * inner + x] = g(ix, iy) * (1 - fx) * (1 - fy) + g(ix + 1, iy) * fx * (1 - fy) + g(ix, iy + 1) * (1 - fx) * fy + g(ix + 1, iy + 1) * fx * fy;
      }
      return out;
    };
    /** the radius band (shares of the half size) where an image's ring sits: the peak of its profile over the angle (the mean, or the
     *  max for a ring of separate nodes), out to `k` of that peak; radii under `rMin` are not looked at */
    const bandOf = (lum, N, useMax = false, k = 0.12, rMin = 0) => {
      const bins = new Float32Array(N / 2), n = new Float32Array(N / 2);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.floor(Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2)); if (r < N / 2) { const v = lum[y * N + x]; if (useMax) bins[r] = Math.max(bins[r], v); else bins[r] += v; n[r]++; } }
      if (!useMax) for (let r = 0; r < N / 2; r++) bins[r] /= Math.max(1, n[r]);
      const r0 = Math.ceil(rMin * (N / 2)); let pk = r0; for (let r = r0 + 1; r < N / 2; r++) if (bins[r] > bins[pk]) pk = r;
      let lo = pk, hi = pk; while (lo > r0 && bins[lo - 1] > bins[pk] * k) lo--; while (hi < N / 2 - 1 && bins[hi + 1] > bins[pk] * k) hi++;
      return [lo / (N / 2), (hi + 1) / (N / 2), pk / (N / 2)];
    };
    const meta = {};
    const outs = [];
    for (const tier of tiers) {
      const C = tier.px / GRID, inner = C - 2 * GUTTER, atlas = canvas(tier.px), ax = atlas.getContext('2d');
      const img = ax.createImageData(tier.px, tier.px), D = img.data;
      /** write alpha a (0..1) at inner pixel (x, y) of cell i; RGB is always white */
      const put = (i, x, y, a) => { const X = (i % GRID) * C + x, Y = Math.floor(i / GRID) * C + y, k = (Y * tier.px + X) * 4; D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = Math.round(255 * Math.min(1, Math.max(0, a))); };
      for (let k = 0; k < tier.px * tier.px; k++) { D[k * 4] = D[k * 4 + 1] = D[k * 4 + 2] = 255; D[k * 4 + 3] = 0; } // white everywhere: clear texels never darken an edge
      let idx = 0;
      for (const cell of cells) {
        const n = cell.kind === 'proj' ? cell.frames : 1;
        for (let f = 0; f < n; f++, idx++) {
          let a = null, edge = 'clear';
          if (cell.kind === 'white') { for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) put(idx, x, y, 1); continue; }
          if (cell.kind === 'stroke') {
            // the textured middle of smoke_07 (its centre 36 %), so the grain covers the whole strip; normalised to its own range
            const noise = lumOf(noiseImg, inner, inner, noiseImg.width * 0.32, noiseImg.height * 0.32, noiseImg.width * 0.36, noiseImg.height * 0.36);
            let nMin = Infinity, nMax = -Infinity; for (const v of noise) { nMin = Math.min(nMin, v); nMax = Math.max(nMax, v); }
            a = new Float32Array(inner * inner);
            for (let y = 0; y < inner; y++) for (let x = 0; x < inner; x++) {
              const v = (y + 0.5) / inner, e = Math.min(v, 1 - v) / cell.ramp;
              a[y * inner + x] = ramp(e) * (1 - 0.15 * ((noise[y * inner + x] - nMin) / Math.max(1e-6, nMax - nMin)));
            }
            edge = 'repeat-u';
          } else if (cell.kind === 'unwrap') {
            const N = 512, lum = lumOf(imgs[cell.frame], N), [r0, r1] = bandOf(lum, N, cell.sector > 1, cell.k, cell.rMin ?? 0), pad = (r1 - r0) * (cell.pad ?? 0.15);
            const span = (2 * Math.PI) / cell.sector, a0 = -Math.PI / 2 - span / 2; // one sector centred on the top of the image
            const raw = unwrap(lum, N, inner, a0, span, Math.max(0, r0 - pad), Math.min(1, r1 + pad));
            a = raw.map((v) => ss(cell.lo, cell.hi, v));
            // `line`: the beads sit on a soft line across the strip (the stroke profile at this share of alpha), so the stroke
            // stays a readable line where the art's thin outlines vanish at 6-8 px (2026-12-07 first look: the field ring was barely there)
            if (cell.line) for (let y = 0; y < inner; y++) for (let x = 0; x < inner; x++) {
              const v = (y + 0.5) / inner, e = (0.5 - Math.abs(v - 0.5)) / 0.25;
              a[y * inner + x] = Math.max(a[y * inner + x], cell.line * ramp(e));
            }
            edge = 'repeat-u';
            if (tier.name === 'med') meta[cell.id] = { ...(meta[cell.id] ?? {}), band: [+(r0).toFixed(3), +(r1).toFixed(3)], sectorDeg: 360 / cell.sector };
          } else if (cell.kind === 'proj') {
            const raw = lumOf(fire, inner, inner, f * 128 + 2, 512 + 2, 124, 124); a = raw; // already a mask (v03 row 2)
          } else {
            const raw = lumOf(imgs[cell.frame], inner); a = raw.map((v) => ss(cell.lo, cell.hi, v));
          }
          for (let y = 0; y < inner; y++) for (let x = 0; x < inner; x++) put(idx, x + GUTTER, y + GUTTER, a[y * inner + x]);
          if (edge === 'repeat-u') for (let y = 0; y < inner; y++) for (let g = 0; g < GUTTER; g++) { put(idx, g, y + GUTTER, a[y * inner]); put(idx, C - 1 - g, y + GUTTER, a[y * inner + inner - 1]); }
          if (tier.name === 'med') { // the art box at alpha >= 0.2, as shares of the inner square (x0, y0, x1, y1; y down)
            let x0 = inner, y0 = inner, x1 = -1, y1 = -1;
            for (let y = 0; y < inner; y++) for (let x = 0; x < inner; x++) if (a[y * inner + x] >= 0.2) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
            const id = cell.kind === 'proj' ? `proj${f}` : cell.id;
            meta[id] = { ...(meta[id] ?? {}), index: idx, art: x1 < 0 ? null : [+(x0 / inner).toFixed(3), +(y0 / inner).toFixed(3), +((x1 + 1) / inner).toFixed(3), +((y1 + 1) / inner).toFixed(3)] };
          }
        }
      }
      ax.putImageData(img, 0, 0);
      outs.push({ name: tier.name, url: atlas.toDataURL('image/png') });
    }
    return { outs, meta, fall: fall.length };
  }, [CELLS, Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.b64])), fireBytes.toString('base64'), TIERS, GRID, GUTTER]);
  const files = [];
  for (const o of result.outs) {
    const tier = TIERS.find((t) => t.name === o.name), png = Buffer.from(o.url.split(',')[1], 'base64'), out = resolve(tier.out);
    mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, png);
    files.push({ tier: o.name, file: tier.out, px: tier.px, cellPx: tier.px / GRID, gpuBytes: tier.px * tier.px * 4, sha256: sha(png), bytes: png.length });
    console.log(`${tier.out} ${png.length} B sha256 ${sha(png)}`);
  }
  mkdirSync(dirname(PROV), { recursive: true });
  writeFileSync(PROV, JSON.stringify({
    design: 'DES-045 §7', grid: GRID, gutterTexels: GUTTER, files,
    rgb: 'white everywhere (clear texels too): the game tints with its vertex colour; alpha = smoothstep(lo, hi, luminance x source alpha)',
    cells: CELLS.map((c) => ({ ...c })), measured: result.meta,
    kenney: { name: 'Kenney Particle Pack 1.1', variant: 'PNG (Black background)', zipSha256: 'b631d4b07f7002549fdcf155f01141ad482f79f3440e4e301eed49ce5f1d8958', license: 'CC0 1.0 (License.txt in the zip)', url: 'https://kenney.nl/assets/particle-pack',
      frames: Object.entries(src).map(([frame, s]) => ({ frame, source: s.file, sha256: s.sha256, bytes: s.bytes })) },
    projectile: { from: 'public/assets/fx/kenney/fx_fire_ult_atlas_v03.png row 2 (y 512, 8 cells of 128 px, 2 px border dropped)', sha256: sha(fireBytes),
      pack: 'Elemental Magic VFX LITE (FREE), walrussoundqueen (itch.io)', license: 'free in games, edits allowed, no resale / redistribution as a standalone asset (not CC0); owner approved the pack in this repo 2026-12-03' },
  }, null, 1) + '\n');
} finally { await browser.close(); }
