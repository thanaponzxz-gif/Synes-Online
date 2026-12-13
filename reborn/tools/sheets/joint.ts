// One uniform scale + shift per sheet, fitted jointly over all its frames (mean silhouette IoU against the guides).
// Transform maps cell px -> canvas px:  canvas = s * cell + d.  Never fitted per frame.
import type { Image } from '../atlas/png.ts';
import { downMask, type Mask } from '../frames/mask.ts';
import { warp } from '../frames/register.ts';

export interface Joint { s: number; dx: number; dy: number }
export interface JointFit extends Joint { meanIoU: number; iou: number[] }

export function jointScore(masks: { m: Mask; w: number; h: number }[], guides: Mask[], canvas: number, tr: Joint, n: number): { mean: number; each: number[] } {
  const each = masks.map(({ m, w, h }, k) => {
    const G = guides[k], q = canvas / n;
    let i = 0, u = 0;
    for (let gy = 0; gy < n; gy++) {
      const cy = Math.floor(((gy + 0.5) * q - tr.dy) / tr.s);
      for (let gx = 0; gx < n; gx++) {
        const cx = Math.floor(((gx + 0.5) * q - tr.dx) / tr.s);
        const a = cx >= 0 && cy >= 0 && cx < w && cy < h && m[cy * w + cx] ? 1 : 0, b = G[gy * n + gx];
        i += a & b; u += a | b;
      }
    }
    return u ? i / u : 0;
  });
  return { mean: each.reduce((a, b) => a + b, 0) / each.length, each };
}

/** Coarse-to-fine search around `start` (5x5x5 neighbourhoods, three levels, coarse level repeated while the best sits on its edge). */
export function jointFit(masks: { m: Mask; w: number; h: number }[], guideMasks: Mask[], canvas: number, start: Joint): JointFit {
  const gs = new Map<number, Mask[]>();
  const guidesAt = (n: number) => { if (!gs.has(n)) gs.set(n, guideMasks.map(g => downMask(g, canvas, canvas, n))); return gs.get(n)!; };
  const ev = (t: Joint, n: number) => jointScore(masks, guidesAt(n), canvas, t, n).mean;
  const k = canvas / 1024;
  let best: Joint & { v: number } = { ...start, v: ev(start, 64) };
  const levels: [number, number, number][] = [[start.s * 0.015, 12 * k, 64], [start.s * 0.004, 3 * k, 128], [start.s * 0.001, 1 * k, 128]];
  levels.forEach(([ss, px, n], li) => {
    for (let round = 0; round < (li === 0 ? 4 : 1); round++) {
      const base = { ...best }; best.v = ev(best, n);
      let edge = false;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) {
        const t = { s: base.s + a * ss, dx: base.dx + b * px, dy: base.dy + c * px };
        if (t.s <= 0) continue;
        const v = ev(t, n);
        if (v > best.v) { best = { ...t, v }; edge = Math.abs(a) === 2 || Math.abs(b) === 2 || Math.abs(c) === 2; }
      }
      if (!edge) break;
    }
  });
  const fin = jointScore(masks, guidesAt(128), canvas, best, 128);
  return { s: best.s, dx: best.dx, dy: best.dy, meanIoU: fin.mean, iou: fin.each };
}

/** Apply the sheet transform to a cut cell: result is canvas x canvas. */
export function applyJoint(cell: Image, tr: Joint, canvas: number): Image {
  return warp(cell, canvas, canvas, (x, y) => [(x + 0.5 - tr.dx) / tr.s - 0.5, (y + 0.5 - tr.dy) / tr.s - 0.5]);
}
/** Start transform from a guide cell layout and the raw cell size. */
export function startFromLayout(layout: { size: number; scale: number; shift: [number, number] }, rawCellPx: number): Joint {
  const k = rawCellPx / layout.size;
  return { s: 1 / (k * layout.scale), dx: -layout.shift[0] / layout.scale, dy: -layout.shift[1] / layout.scale };
}
