// Step 1 (background removal incl. enclosed pockets) + mask helpers (guide mask, downscale, IoU, centroid).
import { createImage, type Image } from '../atlas/png.ts';

export type Mask = Uint8Array; // 0/1, row-major, same size as its image

export interface Component { pixels: number; bbox: { x: number; y: number; w: number; h: number }; idx: Int32Array }
export interface BgResult {
  image: Image;
  /** pixels removed because they touch the border / existing transparency */
  removedBorderPx: number;
  /** near-white opaque regions NOT reachable from the border (pockets or eye whites) */
  candidates: Component[];
  hadAlpha: boolean;
}
export interface BgOptions {
  /** a pixel is "white" when all of R,G,B >= whiteMin (default 242) */
  whiteMin?: number;
  /** light edge pixels next to removed background are un-blended from white (default true) */
  softEdge?: boolean;
  /** min channel above which an edge pixel is treated as partly white (default 200) */
  softFrom?: number;
}

const isWhite = (d: Uint8Array, o: number, t: number) => d[o] >= t && d[o + 1] >= t && d[o + 2] >= t;

/** Remove white background reachable from the border (or from existing transparent pixels). */
export function removeWhiteBackground(src: Image, opts: BgOptions = {}): BgResult {
  const t = opts.whiteMin ?? 242, softFrom = opts.softFrom ?? 200;
  const { width: w, height: h } = src;
  const img = createImage(w, h); img.data.set(src.data);
  const d = img.data, n = w * h;
  let hadAlpha = false;
  for (let i = 0; i < n; i++) if (d[i * 4 + 3] < 255) { hadAlpha = true; break; }
  const bg = new Uint8Array(n); // 1 = background
  const stack: number[] = [];
  const passable = (i: number) => d[i * 4 + 3] <= 8 || isWhite(d, i * 4, t);
  const push = (i: number) => { if (!bg[i] && passable(i)) { bg[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  for (let i = 0; i < n; i++) if (d[i * 4 + 3] <= 8) push(i);
  while (stack.length) {
    const i = stack.pop()!, x = i % w, y = (i - x) / w;
    if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (y > 0) push(i - w); if (y < h - 1) push(i + w);
  }
  let removed = 0;
  for (let i = 0; i < n; i++) if (bg[i]) { if (d[i * 4 + 3] > 8) removed++; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = 0; }
  if (opts.softEdge ?? true) softenEdges(img, bg, softFrom);
  // enclosed near-white opaque components
  const seen = new Uint8Array(n);
  const candidates: Component[] = [];
  for (let s = 0; s < n; s++) {
    if (seen[s] || bg[s] || !isWhite(d, s * 4, t) || d[s * 4 + 3] < 128) continue;
    const list: number[] = []; seen[s] = 1; stack.push(s);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    while (stack.length) {
      const i = stack.pop()!; list.push(i);
      const x = i % w, y = (i - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of nb) if (j >= 0 && !seen[j] && !bg[j] && isWhite(d, j * 4, t) && d[j * 4 + 3] >= 128) { seen[j] = 1; stack.push(j); }
    }
    candidates.push({ pixels: list.length, bbox: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, idx: Int32Array.from(list) });
  }
  return { image: img, removedBorderPx: removed, candidates, hadAlpha };
}

function softenEdges(img: Image, bg: Uint8Array, softFrom: number): void {
  const { width: w, height: h, data: d } = img;
  for (let i = 0; i < w * h; i++) {
    if (bg[i] || d[i * 4 + 3] === 0) continue;
    const x = i % w, y = (i - x) / w;
    const edge = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w]);
    if (!edge) continue;
    const o = i * 4, mn = Math.min(d[o], d[o + 1], d[o + 2]);
    if (mn <= softFrom) continue;
    const a = Math.max(0.05, (255 - mn) / (255 - softFrom));
    for (let k = 0; k < 3; k++) d[o + k] = Math.max(0, Math.min(255, Math.round((d[o + k] - 255 * (1 - a)) / a)));
    d[o + 3] = Math.min(d[o + 3], Math.round(255 * a));
  }
}

export interface PocketOptions {
  /** with a guide: remove when >= this share of the pocket lies outside the guide silhouette (default 0.6) */
  guideBgShare?: number;
  /** never remove pockets smaller than this many px (default 12) */
  minPx?: number;
  /** without a guide: remove pockets with area >= this share of the canvas (default 0.0004) */
  noGuideMinShare?: number;
}
export interface PocketDecision { pixels: number; bbox: Component['bbox']; removed: boolean; outsideGuideShare: number | null }

/** Decide which enclosed white regions are background pockets (removed) vs eye whites/highlights (kept).
 *  `outsideGuide(x,y)` returns true when the painted pixel maps outside the guide silhouette (null = no guide). */
export function removePockets(img: Image, candidates: Component[], outsideGuide: ((x: number, y: number) => boolean) | null, opts: PocketOptions = {}): PocketDecision[] {
  const share = opts.guideBgShare ?? 0.6, minPx = opts.minPx ?? 12, ng = opts.noGuideMinShare ?? 0.0004;
  const w = img.width, out: PocketDecision[] = [];
  for (const c of candidates) {
    let outside: number | null = null, remove: boolean;
    if (outsideGuide) {
      let o = 0;
      const step = Math.max(1, Math.floor(c.idx.length / 2000));
      let cnt = 0;
      for (let k = 0; k < c.idx.length; k += step) { const i = c.idx[k]; if (outsideGuide(i % w, Math.floor(i / w))) o++; cnt++; }
      outside = o / cnt;
      remove = c.pixels >= minPx && outside >= share;
    } else remove = c.pixels >= Math.max(minPx, ng * img.width * img.height);
    if (remove) for (const i of c.idx) { const o = i * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = img.data[o + 3] = 0; }
    out.push({ pixels: c.pixels, bbox: c.bbox, removed: remove, outsideGuideShare: outside === null ? null : Math.round(outside * 1000) / 1000 });
  }
  return out;
}

export function alphaMask(img: Image, thr = 128): Mask {
  const m = new Uint8Array(img.width * img.height);
  for (let i = 0; i < m.length; i++) m[i] = img.data[i * 4 + 3] >= thr ? 1 : 0;
  return m;
}

/** Guide silhouette: alpha when the guide has transparency, else "not paper white" (min<236 or chroma>18). */
export function guideMask(img: Image): Mask {
  const d = img.data, m = new Uint8Array(img.width * img.height);
  let hasAlpha = false;
  for (let i = 0; i < m.length; i++) if (d[i * 4 + 3] < 255) { hasAlpha = true; break; }
  for (let i = 0; i < m.length; i++) {
    const o = i * 4;
    if (hasAlpha) m[i] = d[o + 3] >= 128 ? 1 : 0;
    else { const mn = Math.min(d[o], d[o + 1], d[o + 2]), mx = Math.max(d[o], d[o + 1], d[o + 2]); m[i] = mn < 236 || mx - mn > 18 ? 1 : 0; }
  }
  return m;
}

/** Box-downscale a mask to n x n (coverage >= 0.5). */
export function downMask(m: Mask, w: number, h: number, n: number): Mask {
  const sum = new Float64Array(n * n), cnt = new Float64Array(n * n);
  for (let y = 0; y < h; y++) {
    const ty = Math.min(n - 1, Math.floor((y * n) / h));
    for (let x = 0; x < w; x++) { const c = ty * n + Math.min(n - 1, Math.floor((x * n) / w)); sum[c] += m[y * w + x]; cnt[c]++; }
  }
  const out = new Uint8Array(n * n);
  for (let i = 0; i < out.length; i++) out[i] = cnt[i] && sum[i] / cnt[i] >= 0.5 ? 1 : 0;
  return out;
}

export function iou(a: Mask, b: Mask): number {
  let i = 0, u = 0;
  for (let k = 0; k < a.length; k++) { i += a[k] & b[k]; u += a[k] | b[k]; }
  return u ? i / u : 1;
}

export function centroid(m: Mask, w: number): { x: number; y: number; area: number } {
  let sx = 0, sy = 0, a = 0;
  for (let i = 0; i < m.length; i++) if (m[i]) { sx += i % w; sy += Math.floor(i / w); a++; }
  return a ? { x: sx / a, y: sy / a, area: a } : { x: NaN, y: NaN, area: 0 };
}
