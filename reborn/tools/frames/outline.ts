// Step 7: outline B after downscale (DES-R006 outline table). T = character height (hat to foot) in px.
//   T 64: outer #211B27 1 px, inner lines .5 px, cream outermost #FEE8CF .5 px
//   T 128: 2 / 1 / .75      T 256: 4 / 2 / 1
// Cream + black surround the solid silhouette only; fire / glow get no outline and are never covered (ring drawn behind).
import { createImage, type Image } from '../atlas/png.ts';
import { deltaE00, hexToRgb, LabCache, r2, rgbToLab } from './color.ts';
import type { Assigner } from './palette.ts';

export interface OutlineSpec { outer: number; inner: number; cream: number }
export const OUTLINE_B: Record<64 | 128 | 256, OutlineSpec> = {
  64: { outer: 1, inner: 0.5, cream: 0.5 },
  128: { outer: 2, inner: 1, cream: 0.75 },
  256: { outer: 4, inner: 2, cream: 1 },
};
export const OUTLINE_TIERS = [64, 128, 256] as const;
export type OutlineTier = (typeof OUTLINE_TIERS)[number];
export const INK = '#211B27', CREAM = '#FEE8CF';
/** DES-R008: line width wobble > .25 px at 128 (after removing motion) = fail. */
export const LINE_WOBBLE_LIMIT_128 = 0.25;

/** Area-average resize with premultiplied alpha (exact fractional footprints). */
export function boxResize(src: Image, nw: number, nh: number): Image {
  const out = createImage(nw, nh), sw = src.width, sh = src.height, s = src.data, d = out.data;
  const fx = sw / nw, fy = sh / nh;
  const spans = (n: number, f: number, max: number) => Array.from({ length: n }, (_, i) => {
    const a = i * f, b = (i + 1) * f, list: [number, number][] = [];
    for (let k = Math.floor(a); k < Math.min(max, Math.ceil(b)); k++) list.push([k, Math.min(b, k + 1) - Math.max(a, k)]);
    return list;
  });
  const xs = spans(nw, fx, sw), ys = spans(nh, fy, sh);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    let r = 0, g = 0, b = 0, a = 0, wsum = 0;
    for (const [yy, wy] of ys[y]) for (const [xx, wx] of xs[x]) {
      const wt = wx * wy, o = (yy * sw + xx) * 4, al = s[o + 3] * wt;
      r += s[o] * al; g += s[o + 1] * al; b += s[o + 2] * al; a += al; wsum += wt;
    }
    const o = (y * nw + x) * 4;
    if (a > 0) { d[o] = Math.round(r / a); d[o + 1] = Math.round(g / a); d[o + 2] = Math.round(b / a); d[o + 3] = Math.round(a / wsum); }
  }
  return out;
}

/** Exact squared Euclidean distance transform (Felzenszwalb-Huttenlocher). seed[i]=1 -> distance 0. Returns distances (not squared). */
export function edt(seed: Uint8Array, w: number, h: number): Float64Array {
  const INF = 1e20, f = new Float64Array(Math.max(w, h)), dd = new Float64Array(w * h);
  const v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1), out1 = new Float64Array(Math.max(w, h));
  const pass = (n: number) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; out1[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = seed[y * w + x] ? 0 : INF; pass(h); for (let y = 0; y < h; y++) dd[y * w + x] = out1[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = dd[y * w + x]; pass(w); for (let x = 0; x < w; x++) dd[y * w + x] = Math.sqrt(out1[x]); }
  return dd;
}

/** Coverage of a band [lo, hi] (distance from the boundary) by a pixel whose centre is at boundary distance e. */
const band = (e: number, lo: number, hi: number) => Math.max(0, Math.min(1, Math.min(e + 0.5, hi) - Math.max(e - 0.5, lo)));

/** Material label per pixel of a downscaled tier, point-sampled from the full-res source (keeps hard borders). */
export function labelsAt(full: Image, w: number, h: number, asg: Assigner): Int16Array {
  const lab = new Int16Array(w * h).fill(-1), fw = full.width, fh = full.height, d = full.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.min(fw - 1, Math.floor(((x + 0.5) * fw) / w)), sy = Math.min(fh - 1, Math.floor(((y + 0.5) * fh) / h)), o = (sy * fw + sx) * 4;
    if (d[o + 3] >= 128) lab[y * w + x] = asg.materialOf(d[o], d[o + 1], d[o + 2]);
  }
  return lab;
}

export interface OutlineResult { image: Image; inkWidthPx: number; nominalOuter: number }

/** Apply outline B to a downscaled tier image. `labels` from labelsAt (-1 = unassigned/transparent). */
export function applyOutlineB(tier: Image, labels: Int16Array, asg: Assigner, spec: OutlineSpec): OutlineResult {
  const { width: w, height: h } = tier, n = w * h, td = tier.data;
  const mats = asg.palette.materials;
  const isFireGlow = (i: number) => labels[i] >= 0 && !mats[labels[i]].outlined;
  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) solid[i] = td[i * 4 + 3] >= 128 && !isFireGlow(i) ? 1 : 0;
  const dOut = edt(solid, w, h);
  // inner boundaries: solid pixels with a 4-neighbour of a different, assigned, outlined label
  const border = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!solid[i] || labels[i] < 0) continue;
    const x = i % w, y = (i - x) / w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
      if (j >= 0 && solid[j] && labels[j] >= 0 && labels[j] !== labels[i]) { border[i] = 1; break; }
  }
  const dIn = edt(border, w, h);
  const ink = hexToRgb(INK), cream = hexToRgb(CREAM);
  const out = createImage(w, h), d = out.data;
  let inkArea = 0, perimeter = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    let r = td[o], g = td[o + 1], b = td[o + 2], a = td[o + 3] / 255;
    if (solid[i]) {
      const x = i % w, y = (i - x) / w;
      if ((x > 0 && !solid[i - 1]) || (x < w - 1 && !solid[i + 1]) || (y > 0 && !solid[i - w]) || (y < h - 1 && !solid[i + w])) perimeter++;
      if (labels[i] >= 0) {
        const cov = band(dIn[i] + 0.5, 0, spec.inner / 2);
        if (cov > 0) { r = r + (ink[0] - r) * cov; g = g + (ink[1] - g) * cov; b = b + (ink[2] - b) * cov; }
      }
    } else {
      const e = dOut[i] - 0.5;
      const cb = band(e, 0, spec.outer), cc = band(e, spec.outer, spec.outer + spec.cream);
      // ring colour (ink over cream), then the existing pixel composited OVER the ring (fire / glow stay on top)
      const ra = cb + cc * (1 - cb);
      if (ra > 0) {
        inkArea += cb;
        const rr = (ink[0] * cb + cream[0] * cc * (1 - cb)) / ra, rg = (ink[1] * cb + cream[1] * cc * (1 - cb)) / ra, rb = (ink[2] * cb + cream[2] * cc * (1 - cb)) / ra;
        const na = a + ra * (1 - a);
        r = (r * a + rr * ra * (1 - a)) / na; g = (g * a + rg * ra * (1 - a)) / na; b = (b * a + rb * ra * (1 - a)) / na; a = na;
      }
    }
    d[o] = Math.round(r); d[o + 1] = Math.round(g); d[o + 2] = Math.round(b); d[o + 3] = Math.round(a * 255);
  }
  return { image: out, inkWidthPx: perimeter ? r2(inkArea / perimeter) : 0, nominalOuter: spec.outer };
}

/** Painted dark contour thickness at a tier (before outline B): dark ink inside a 4 px band of the silhouette / perimeter. */
export function paintedLineWidth(tier: Image, labCache = new LabCache(), darkDeltaE = 18, bandPx = 4): number {
  const { width: w, height: h, data: d } = tier, n = w * h;
  const solid = new Uint8Array(n), outside = new Uint8Array(n);
  for (let i = 0; i < n; i++) { solid[i] = d[i * 4 + 3] >= 128 ? 1 : 0; outside[i] = 1 - solid[i]; }
  const dist = edt(outside, w, h);
  const inkLab = rgbToLab(...hexToRgb(INK));
  let ink = 0, per = 0;
  for (let i = 0; i < n; i++) {
    if (!solid[i]) continue;
    if (dist[i] <= 1) per++;
    if (dist[i] <= bandPx) {
      const o = i * 4, l = labCache.get(d[o], d[o + 1], d[o + 2]);
      if (deltaE00(l, inkLab) <= darkDeltaE) ink += d[o + 3] / 255;
    }
  }
  return per ? ink / per : 0;
}
