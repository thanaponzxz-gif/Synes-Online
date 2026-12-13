// Cutter: crop one cell out of a painted sheet, whiten grid-line edges and the bottom margin, remove the background
// reachable from the border (enclosed white regions are kept as candidates for the pocket decision later).
import { createImage, type Image } from '../atlas/png.ts';
import { removeWhiteBackground, type BgOptions, type BgResult } from '../frames/mask.ts';

export interface CutOptions { edgePct?: number; bottomPct?: number; background?: BgOptions }
export interface CutCell { bg: BgResult; empty: boolean }

export function cellRect(img: Image, cols: number, rows: number, j: number) {
  const c = j % cols, r = Math.floor(j / cols);
  const x0 = Math.round((c * img.width) / cols), x1 = Math.round(((c + 1) * img.width) / cols);
  const y0 = Math.round((r * img.height) / rows), y1 = Math.round(((r + 1) * img.height) / rows);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function cutCell(sheet: Image, cols: number, rows: number, j: number, opt: CutOptions = {}): CutCell {
  const { x, y, w, h } = cellRect(sheet, cols, rows, j);
  const cell = createImage(w, h);
  for (let yy = 0; yy < h; yy++) cell.data.set(sheet.data.subarray(((y + yy) * sheet.width + x) * 4, ((y + yy) * sheet.width + x + w) * 4), yy * w * 4);
  // grid lines and chip margin are painted white (opaque) so the background flood treats them as background
  const edge = Math.ceil((w * (opt.edgePct ?? 0.9)) / 100), bottom = Math.floor(h * (1 - (opt.bottomPct ?? 4.5) / 100));
  const d = cell.data;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (xx < edge || xx >= w - edge || yy < edge || yy >= h - edge || yy >= bottom) { const o = (yy * w + xx) * 4; d[o] = d[o + 1] = d[o + 2] = d[o + 3] = 255; }
  const bg = removeWhiteBackground(cell, opt.background);
  let any = false;
  for (let i = 3; i < bg.image.data.length; i += 4) if (bg.image.data[i] >= 128) { any = true; break; }
  return { bg, empty: !any };
}
