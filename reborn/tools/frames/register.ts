// Step 2: register a painted frame to its own guide with ONE uniform scale + shift about the guide pivot.
// guide = pivot + scale * (painted - pivot) + shift   (painted first resized to the guide canvas)
import { createImage, type Image } from '../atlas/png.ts';
import { downMask, iou, type Mask } from './mask.ts';

export interface Transform { scale: number; dx: number; dy: number }
export interface RegisterOptions {
  /** grid used for the search (default 128) */
  grid?: number;
  scaleMin?: number; scaleMax?: number;
  /** max |shift| searched, in guide canvas px (default canvas * 0.12) */
  maxShift?: number;
  /** do not search: keep the picture exactly where it is (scale 1, shift 0); only the IoU is measured. For callers that already aligned a whole sheet jointly. */
  identity?: boolean;
}
export interface RegisterResult extends Transform { iouAtGrid: number }

/** Uniformly resize an image to size x size (bilinear, premultiplied alpha). Used to bring painted canvases to the guide canvas. */
export function resizeTo(img: Image, size: number): Image {
  if (img.width === size && img.height === size) return img;
  return warp(img, size, size, (x, y) => [((x + 0.5) * img.width) / size - 0.5, ((y + 0.5) * img.height) / size - 0.5]);
}

/** Generic inverse-mapped bilinear resample (premultiplied). map(dstX,dstY) -> src coords. */
export function warp(src: Image, w: number, h: number, map: (x: number, y: number) => [number, number]): Image {
  const out = createImage(w, h), s = src.data, d = out.data, sw = src.width, sh = src.height;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [fx, fy] = map(x, y);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < 4; k++) {
      const xx = x0 + (k & 1), yy = y0 + (k >> 1);
      if (xx < 0 || yy < 0 || xx >= sw || yy >= sh) continue;
      const wt = ((k & 1) ? tx : 1 - tx) * ((k >> 1) ? ty : 1 - ty);
      if (wt === 0) continue;
      const o = (yy * sw + xx) * 4, al = s[o + 3] * wt;
      r += s[o] * al; g += s[o + 1] * al; b += s[o + 2] * al; a += al;
    }
    const o = (y * w + x) * 4;
    if (a > 0) { d[o] = Math.round(r / a); d[o + 1] = Math.round(g / a); d[o + 2] = Math.round(b / a); d[o + 3] = Math.min(255, Math.round(a)); }
  }
  return out;
}

/** Apply a transform: painted (already at guide canvas size) -> guide space. */
export function applyTransform(img: Image, t: Transform, pivot: [number, number]): Image {
  const [px, py] = pivot;
  return warp(img, img.width, img.height, (x, y) => [(x + 0.5 - px - t.dx) / t.scale + px - 0.5, (y + 0.5 - py - t.dy) / t.scale + py - 0.5]);
}

/** Map a painted pixel to guide coords. */
export const toGuide = (t: Transform, pivot: [number, number], x: number, y: number): [number, number] =>
  [pivot[0] + t.scale * (x - pivot[0]) + t.dx, pivot[1] + t.scale * (y - pivot[1]) + t.dy];

/** Brute-force search (coarse then fine) maximising silhouette IoU on a grid x grid raster. */
export function register(painted: Mask, guide: Mask, canvas: number, pivot: [number, number], opts: RegisterOptions = {}): RegisterResult {
  const n = opts.grid ?? 128, q = canvas / n;
  const sMin = opts.scaleMin ?? 0.85, sMax = opts.scaleMax ?? 1.35, maxShift = (opts.maxShift ?? canvas * 0.12) / q;
  const P = downMask(painted, canvas, canvas, n), G = downMask(guide, canvas, canvas, n);
  const cx = pivot[0] / q - 0.5, cy = pivot[1] / q - 0.5;
  // initial shift from centroids (after scale guess 1.0 the shift is centroid difference)
  const cen = (m: Mask) => { let sx = 0, sy = 0, a = 0; for (let i = 0; i < m.length; i++) if (m[i]) { sx += i % n; sy += Math.floor(i / n); a++; } return a ? [sx / a, sy / a] : [cx, cy]; };
  const cg = cen(G), cp = cen(P);
  const score = (s: number, dx: number, dy: number) => {
    let i = 0, u = 0;
    for (let y = 0; y < n; y++) {
      const sy = Math.round((y - cy - dy) / s + cy);
      const rowOk = sy >= 0 && sy < n;
      for (let x = 0; x < n; x++) {
        const sx = Math.round((x - cx - dx) / s + cx);
        const v = rowOk && sx >= 0 && sx < n ? P[sy * n + sx] : 0, g = G[y * n + x];
        i += v & g; u += v | g;
      }
    }
    return u ? i / u : 0;
  };
  if (opts.identity) return { scale: 1, dx: 0, dy: 0, iouAtGrid: Math.round(score(1, 0, 0) * 1000) / 1000 };
  let best = -1, bs = 1, bx = 0, by = 0;
  for (let s = sMin; s <= sMax + 1e-9; s += 0.02) {
    // shift that maps the painted centroid onto the guide centroid for this scale
    const ix = cg[0] - (cx + s * (cp[0] - cx)), iy = cg[1] - (cy + s * (cp[1] - cy));
    for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) {
      const X = Math.max(-maxShift, Math.min(maxShift, ix + dx)), Y = Math.max(-maxShift, Math.min(maxShift, iy + dy));
      const v = score(s, X, Y);
      if (v > best) { best = v; bs = s; bx = X; by = Y; }
    }
  }
  const s0 = bs, x0 = bx, y0 = by;
  for (let s = s0 - 0.02; s <= s0 + 0.0201; s += 0.005) for (let dy = y0 - 2; dy <= y0 + 2; dy += 0.5) for (let dx = x0 - 2; dx <= x0 + 2; dx += 0.5) {
    if (Math.abs(dx) > maxShift || Math.abs(dy) > maxShift) continue;
    const v = score(s, dx, dy);
    if (v > best + 1e-12) { best = v; bs = s; bx = dx; by = dy; }
  }
  return { scale: Math.round(bs * 1000) / 1000, dx: Math.round(bx * q * 100) / 100, dy: Math.round(by * q * 100) / 100, iouAtGrid: Math.round(best * 1000) / 1000 };
}

/** IoU at n x n after the transform (aligned image vs guide). */
export function iouAt(alignedMask: Mask, guide: Mask, canvas: number, n: number): number {
  return iou(downMask(alignedMask, canvas, canvas, n), downMask(guide, canvas, canvas, n));
}
