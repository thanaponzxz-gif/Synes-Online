// Contact sheet: one row per clip, one cell per frame (play order). Cell = corrected frame on a checker,
// guide silhouette edge in cyan, status bar on top (green pass / amber warn / red fail / grey missing). No text (no font).
import { createImage, type Image } from '../atlas/png.ts';
import { boxResize } from './outline.ts';
import type { RunResult } from './pipeline.ts';
import { clipsOf, type GuideSet } from './guides.ts';

const STATUS: Record<string, [number, number, number]> = { pass: [46, 170, 90], warn: [235, 170, 40], fail: [215, 50, 60], none: [120, 120, 120] };

export function contactSheet(res: RunResult, guides: GuideSet, cell = 160): Image {
  const clips = clipsOf(guides);
  const cols = Math.max(...clips.map(c => c.ids.length)), bar = 6, gap = 4;
  const W = cols * (cell + gap) + gap, H = clips.length * (cell + bar + gap) + gap;
  const img = createImage(W, H, [24, 22, 30, 255]);
  const C = guides.canvas;
  const statusOf = new Map(res.report.frames.map(f => [f.id, f.status]));
  clips.forEach((c, row) => c.ids.forEach((id, col) => {
    const ox = gap + col * (cell + gap), oy = gap + row * (cell + bar + gap);
    const st = STATUS[statusOf.get(id) ?? 'none'] ?? STATUS.none;
    for (let y = 0; y < bar; y++) for (let x = 0; x < cell; x++) img.data.set([...st, 255], ((oy + y) * W + ox + x) * 4);
    const out = res.outputs.get(id);
    const small = out ? boxResize(out.corrected, cell, cell) : null;
    const gm = res.guideMasks.get(id);
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const checker = ((x >> 3) + (y >> 3)) & 1 ? 200 : 235;
      let r = checker, g = checker, b = checker;
      if (small) { const o = (y * cell + x) * 4, a = small.data[o + 3] / 255; r = r * (1 - a) + small.data[o] * a; g = g * (1 - a) + small.data[o + 1] * a; b = b * (1 - a) + small.data[o + 2] * a; }
      if (gm) {
        const at = (xx: number, yy: number) => { const gx = Math.min(C - 1, Math.floor(((xx + 0.5) * C) / cell)), gy = Math.min(C - 1, Math.floor(((yy + 0.5) * C) / cell)); return gm[gy * C + gx]; };
        const v = at(x, y);
        if ((x > 0 && at(x - 1, y) !== v) || (y > 0 && at(x, y - 1) !== v)) { r = 0; g = 200; b = 230; }
      }
      img.data.set([Math.round(r), Math.round(g), Math.round(b), 255], ((oy + bar + y) * W + ox + x) * 4);
    }
  }));
  return img;
}
