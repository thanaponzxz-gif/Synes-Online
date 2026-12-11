/// <reference path="./earcut.d.ts" />
import earcut from 'earcut';
import type { Ground, ShapeView, TelegraphView } from './types';
const TAU = Math.PI * 2, SEGMENTS = 128;
export function inShape(s: ShapeView, p: Ground): boolean {
  if (s.type === 'circle') return Math.hypot(p.x - s.x, p.z - s.z) <= s.r;
  const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.min(1, Math.max(0, ((p.x - s.ax) * dx + (p.z - s.az) * dz) / l2)) : 0;
  return Math.hypot(p.x - s.ax - t * dx, p.z - s.az - t * dz) <= s.r;
}
/** Mirrors sim geometry at pad=0, for geometry checks only; never used to decide a hit. */
export function inTelegraph(t: TelegraphView, p: Ground): boolean {
  const x = p.x - t.foot.x, z = p.z - t.foot.z, d = Math.hypot(x, z);
  if (t.shape === 'line') {
    const along = x * t.direction.x + z * t.direction.z;
    return along >= 0 && along <= t.r && Math.abs(-x * t.direction.z + z * t.direction.x) <= t.w / 2;
  }
  if (d > t.r) return false;
  if (t.shape === 'ring') return d >= t.innerRadius && !(t.gap && d > 1e-9 && (x * t.gap.direction.x + z * t.gap.direction.z) / d >= t.gap.cos);
  if (t.shape === 'arena') return !t.safe.some(s => Math.hypot(p.x - s.foot.x, p.z - s.foot.z) <= s.r);
  if (t.shape === 'cone') return d < t.coneInner || (d > 0 && (x * t.direction.x + z * t.direction.z) / d >= t.cos);
  return true;
}
function arc(c: Ground, r: number, start = 0, end = TAU): Ground[] {
  const n = Math.max(2, Math.ceil(Math.abs(end - start) / TAU * SEGMENTS));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: c.x + r * Math.cos(start + (end - start) * i / n), z: c.z + r * Math.sin(start + (end - start) * i / n) }));
}
/** Each contour is closed implicitly. Holes remain holes in both backends. */
export function telegraphContours(t: TelegraphView): readonly (readonly Ground[])[] {
  const c = t.foot, dir = Math.atan2(t.direction.z, t.direction.x);
  if (t.shape === 'line') {
    const dx = t.direction.x, dz = t.direction.z, h = t.w / 2;
    return [[{ x: c.x - dz * h, z: c.z + dx * h }, { x: c.x + dx * t.r - dz * h, z: c.z + dz * t.r + dx * h },
      { x: c.x + dx * t.r + dz * h, z: c.z + dz * t.r - dx * h }, { x: c.x + dz * h, z: c.z - dx * h }]];
  }
  if (t.shape === 'cone') {
    const half = Math.acos(Math.max(-1, Math.min(1, t.cos)));
    return [[...arc(c, t.r, dir - half, dir + half), ...(t.coneInner > 0 ? arc(c, Math.min(t.r, t.coneInner), dir + half, dir + TAU - half) : [c])]];
  }
  if (t.shape === 'ring' && t.gap) {
    const g = Math.atan2(t.gap.direction.z, t.gap.direction.x), half = Math.acos(t.gap.cos);
    return [[...arc(c, t.r, g + half, g + TAU - half),
      ...(t.innerRadius > 0 ? arc(c, t.innerRadius, g + TAU - half, g + half) : [c])]];
  }
  const contours = [arc(c, t.r).slice(0, -1)];
  if (t.shape === 'ring' && t.innerRadius > 0) contours.push(arc(c, t.innerRadius).slice(0, -1));
  if (t.shape === 'arena') for (const s of t.safe) contours.push(arc(s.foot, s.r).slice(0, -1));
  return contours;
}
export function triangulate(contours: readonly (readonly Ground[])[]): Ground[] {
  const flat: number[] = [], holes: number[] = [];
  contours.forEach((c, i) => { if (i) holes.push(flat.length / 2); for (const p of c) flat.push(p.x, p.z); });
  const indices = earcut(flat, holes, 2);
  return indices.map(i => ({ x: flat[i * 2], z: flat[i * 2 + 1] }));
}
