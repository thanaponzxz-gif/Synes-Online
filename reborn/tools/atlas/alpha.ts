// Alpha report per frame. Thresholds are starting values (NOT TESTED against real art).
import type { Image } from './png.ts';

export interface Rect { x: number; y: number; w: number; h: number }
export type Side = 'left' | 'right' | 'top' | 'bottom';
export interface FrameAlpha {
  index: number;
  fullyTransparent: boolean;
  /** bbox of pixels with alpha > 0, null if none */
  visibleBbox: Rect | null;
  /** bbox of pixels with alpha >= opaqueThreshold, null if none */
  opaqueBbox: Rect | null;
  /** percent (0..100, 2 decimals) of ALL pixels with alpha > 0 */
  coveragePct: number;
  visiblePixels: number;
  semiPixels: number;
  /** percent of visible pixels that are semi-transparent (0 < alpha < opaqueThreshold) */
  semiPctOfVisible: number;
  /** canvas sides touched by a visible pixel (art may be cut off) */
  edgeTouching: Side[];
}
export interface AlphaReport { frames: FrameAlpha[]; fullyTransparentFrames: number[]; warnings: string[] }
export interface AlphaOptions { opaqueThreshold?: number; semiFringeWarnPct?: number }

const r2 = (n: number) => Math.round(n * 100) / 100;

export function frameAlpha(img: Image, index = 0, opaqueThreshold = 250): FrameAlpha {
  const { width: w, height: h, data } = img;
  let vx0 = w, vy0 = h, vx1 = -1, vy1 = -1, ox0 = w, oy0 = h, ox1 = -1, oy1 = -1, vis = 0, semi = 0;
  const edges = { left: false, right: false, top: false, bottom: false };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = data[(y * w + x) * 4 + 3];
    if (a === 0) continue;
    vis++;
    if (x < vx0) vx0 = x;
    if (x > vx1) vx1 = x;
    if (y < vy0) vy0 = y;
    if (y > vy1) vy1 = y;
    if (a >= opaqueThreshold) {
      if (x < ox0) ox0 = x;
      if (x > ox1) ox1 = x;
      if (y < oy0) oy0 = y;
      if (y > oy1) oy1 = y;
    } else semi++;
    if (x === 0) edges.left = true;
    if (x === w - 1) edges.right = true;
    if (y === 0) edges.top = true;
    if (y === h - 1) edges.bottom = true;
  }
  const rect = (x0: number, y0: number, x1: number, y1: number): Rect | null => (x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  return {
    index, fullyTransparent: vis === 0,
    visibleBbox: rect(vx0, vy0, vx1, vy1), opaqueBbox: rect(ox0, oy0, ox1, oy1),
    coveragePct: r2((vis / (w * h)) * 100), visiblePixels: vis, semiPixels: semi,
    semiPctOfVisible: vis ? r2((semi / vis) * 100) : 0,
    edgeTouching: (['left', 'right', 'top', 'bottom'] as Side[]).filter(s => edges[s]),
  };
}

export function alphaReport(frames: Image[], opts: AlphaOptions = {}): AlphaReport {
  const thr = opts.opaqueThreshold ?? 250, fringe = opts.semiFringeWarnPct ?? 90;
  const fa = frames.map((f, i) => frameAlpha(f, i, thr));
  const warnings: string[] = [];
  for (const f of fa) {
    if (f.fullyTransparent) warnings.push(`frame ${f.index}: fully transparent`);
    if (f.edgeTouching.length) warnings.push(`frame ${f.index}: art touches canvas edge (${f.edgeTouching.join(',')}), may be cut off`);
    if (!f.fullyTransparent && f.opaqueBbox === null) warnings.push(`frame ${f.index}: no opaque pixels (alpha < ${thr} everywhere)`);
    else if (f.semiPctOfVisible > fringe) warnings.push(`frame ${f.index}: ${f.semiPctOfVisible}% of visible pixels are semi-transparent (> ${fringe}%)`);
  }
  return { frames: fa, fullyTransparentFrames: fa.filter(f => f.fullyTransparent).map(f => f.index), warnings };
}
