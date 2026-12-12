// Screen coverage and per-pixel overlap of VFX quads (VFX_STANDARD §C budgets, R14-R15).
// Rotated quads are clipped to the viewport. Texture transparency is NOT subtracted: the whole
// clipped quad counts toward coverage budgets (R14); `alpha` only feeds the cumulative-alpha
// figure 1 - prod(1 - a_i). Quads must be convex (rects, rotated rects, normal quads).

export interface Pt { x: number; y: number }
/** Axis box with optional rotation (radians, about its centre). */
export interface RectItem { id?: string; x: number; y: number; w: number; h: number; rotation?: number; alpha?: number; additive?: boolean }
/** Free convex quad (or any convex polygon), vertices in order. */
export interface QuadItem { id?: string; points: readonly Pt[]; alpha?: number; additive?: boolean }
export type Item = RectItem | QuadItem;
export interface Viewport { width: number; height: number }

export interface CoverageOptions {
  /** Raster cell size in viewport units for overlap/union. Default 2. Smaller = slower, finer. */
  cell?: number;
  /** Overlap cap to report the over-cap fraction against. Default 4 (budget: <= 4 per pixel). */
  overlapCap?: number;
}

export interface CoverageReport {
  viewportArea: number;
  items: number;
  /** Sum of clipped quad areas / viewport area. Exact (analytic). Can exceed 1. */
  coverage: number;
  /** Same without clipping to the viewport (shows how much is off screen). */
  unclippedCoverage: number;
  /** Sum for items with additive=true only. */
  additiveCoverage: number;
  /** Fraction of the viewport touched by at least one quad (raster estimate, cell-sized error). */
  unionCoverage: number;
  /** Most quads stacked on any single cell. */
  maxOverlap: number;
  /** Fraction of the viewport with more than `overlapCap` quads stacked. */
  overCapFraction: number;
  overlapCap: number;
  /** histogram[n] = fraction of the viewport covered by exactly n quads (index 0 = empty). */
  overlapHistogram: number[];
  /** Largest cumulative alpha 1 - prod(1 - a) over cells; items without alpha count as 1. */
  maxCumulativeAlpha: number;
}

export function quadPoints(item: Item): Pt[] {
  if ('points' in item) return item.points.map((p) => ({ x: p.x, y: p.y }));
  const cx = item.x + item.w / 2, cy = item.y + item.h / 2;
  const hw = item.w / 2, hh = item.h / 2;
  const c = Math.cos(item.rotation ?? 0), s = Math.sin(item.rotation ?? 0);
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => ({ x: cx + dx * c - dy * s, y: cy + dx * s + dy * c }));
}

/** Shoelace area (absolute). */
export function polygonArea(p: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; }
  return Math.abs(a) / 2;
}

/** Sutherland-Hodgman clip of a convex polygon to [0,w] x [0,h]. */
export function clipToViewport(poly: readonly Pt[], vp: Viewport): Pt[] {
  const inside: Array<(p: Pt) => number> = [
    (p) => p.x, (p) => vp.width - p.x, (p) => p.y, (p) => vp.height - p.y,
  ]; // inside when value >= 0
  let out = poly.slice();
  for (const d of inside) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      const da = d(a), db = d(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
    }
    if (out.length === 0) break;
  }
  return out;
}

function insideConvex(p: readonly Pt[], x: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const cr = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    if (cr === 0) continue;
    const sg = cr > 0 ? 1 : -1;
    if (sign === 0) sign = sg; else if (sg !== sign) return false;
  }
  return true;
}

export function analyzeCoverage(items: readonly Item[], vp: Viewport, opts: CoverageOptions = {}): CoverageReport {
  const cell = opts.cell ?? 2, cap = opts.overlapCap ?? 4;
  const vpArea = vp.width * vp.height;
  if (!(vpArea > 0)) {
    return { viewportArea: vpArea, items: items.length, coverage: 0, unclippedCoverage: 0, additiveCoverage: 0, unionCoverage: 0, maxOverlap: 0, overCapFraction: 0, overlapCap: cap, overlapHistogram: [1], maxCumulativeAlpha: 0 };
  }

  const cols = Math.ceil(vp.width / cell), rows = Math.ceil(vp.height / cell);
  const count = new Uint16Array(cols * rows);
  const clear = new Float64Array(cols * rows).fill(1); // prod(1 - a)
  let covered = 0, raw = 0, additive = 0;

  for (const it of items) {
    const poly = quadPoints(it);
    raw += polygonArea(poly);
    const clipped = clipToViewport(poly, vp);
    if (clipped.length < 3) continue;
    const area = polygonArea(clipped);
    covered += area;
    if (it.additive) additive += area;
    const a = it.alpha ?? 1;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const q of clipped) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
    const c0 = Math.max(0, Math.floor(minX / cell)), c1 = Math.min(cols - 1, Math.floor(maxX / cell));
    const r0 = Math.max(0, Math.floor(minY / cell)), r1 = Math.min(rows - 1, Math.floor(maxY / cell));
    for (let r = r0; r <= r1; r++) {
      const cy = (r + 0.5) * cell;
      for (let c = c0; c <= c1; c++) {
        if (!insideConvex(clipped, (c + 0.5) * cell, cy)) continue;
        const k = r * cols + c;
        count[k]++; clear[k] *= 1 - a;
      }
    }
  }

  const hist: number[] = [0];
  let maxOverlap = 0, minClear = 1, over = 0;
  for (let k = 0; k < count.length; k++) {
    const n = count[k];
    while (hist.length <= n) hist.push(0);
    hist[n]++;
    if (n > maxOverlap) maxOverlap = n;
    if (n > cap) over++;
    if (clear[k] < minClear) minClear = clear[k];
  }
  const total = count.length;
  return {
    viewportArea: vpArea, items: items.length,
    coverage: covered / vpArea, unclippedCoverage: raw / vpArea, additiveCoverage: additive / vpArea,
    unionCoverage: 1 - hist[0] / total, maxOverlap, overCapFraction: over / total, overlapCap: cap,
    overlapHistogram: hist.map((n) => n / total), maxCumulativeAlpha: 1 - minClear,
  };
}
