// Guide-sheet builder: per-frame guides (canvas size) -> one grid picture, cells row-major, blank cells allowed.
// Cell mapping: cell px = scale * canvas px + shift. Same scale for every cell of the sheet (never per frame).
import { createImage, type Image } from '../atlas/png.ts';
import { guideMask } from '../frames/mask.ts';
import { resizeTo, warp } from '../frames/register.ts';
import type { CellSpec, Vec2 } from './config.ts';

export interface CellLayout { size: number; scale: number; shift: Vec2; margin: number; fits: boolean; pivotInCell: Vec2; union: { x0: number; y0: number; x1: number; y1: number } | null }
export interface GuideSheet { image: Image; layout: CellLayout & { cols: number; rows: number; cells: (string | null)[]; sheetPx: [number, number] } }

/** Union bbox (canvas px) of the guide silhouettes of one sheet. */
export function unionBox(guides: Image[], canvas: number) {
  let x0 = canvas, y0 = canvas, x1 = -1, y1 = -1;
  for (const g of guides) {
    const m = guideMask(g.width === canvas ? g : resizeTo(g, canvas));
    for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % canvas, y = (i - x) / canvas; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

/** Cell mapping for one sheet. Explicit scale/shift are kept; missing ones are chosen so the union of all poses sits
 *  inside the cell with `margin` px (shared scale; scale is reduced only if the union does not fit). */
export function chooseCell(spec: CellSpec, guides: Image[], canvas: number, pivot: Vec2): CellLayout {
  const margin = spec.margin ?? 8, union = unionBox(guides, canvas);
  let scale = spec.scale ?? (spec.size / canvas);
  if (spec.scale === undefined && union) scale = Math.min(0.4, (spec.size - 2 * margin) / Math.max(union.x1 - union.x0, union.y1 - union.y0));
  let shift = spec.shift;
  if (!shift) shift = union ? [spec.size / 2 - scale * (union.x0 + union.x1) / 2, spec.size / 2 - scale * (union.y0 + union.y1) / 2] : [0, 0];
  const fits = !union || (scale * union.x0 + shift[0] >= margin - 1e-6 && scale * union.y0 + shift[1] >= margin - 1e-6 && scale * union.x1 + shift[0] <= spec.size - margin + 1e-6 && scale * union.y1 + shift[1] <= spec.size - margin + 1e-6);
  return { size: spec.size, scale, shift: [shift[0], shift[1]], margin, fits, pivotInCell: [scale * pivot[0] + shift[0], scale * pivot[1] + shift[1]], union };
}

export function buildGuideSheet(cells: (string | null)[], cols: number, rows: number, guideImages: Map<string, Image>, canvas: number, pivot: Vec2, spec: CellSpec): GuideSheet {
  const ids = cells.filter((c): c is string => !!c);
  const imgs = ids.map(id => guideImages.get(id) ?? (() => { throw new Error(`guide image missing: ${id}`); })());
  const lay = chooseCell(spec, imgs, canvas, pivot), S = lay.size;
  const out = createImage(cols * S, rows * S, [255, 255, 255, 255]);
  cells.forEach((id, j) => {
    if (!id) return;
    const g = guideImages.get(id)!, src = g.width === canvas ? g : resizeTo(g, canvas);
    const cell = warp(src, S, S, (x, y) => [(x + 0.5 - lay.shift[0]) / lay.scale - 0.5, (y + 0.5 - lay.shift[1]) / lay.scale - 0.5]);
    const ox = (j % cols) * S, oy = Math.floor(j / cols) * S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = cell.data[(y * S + x) * 4 + 3] / 255, o = ((oy + y) * out.width + ox + x) * 4, c = (y * S + x) * 4;
      for (let k = 0; k < 3; k++) out.data[o + k] = Math.round(cell.data[c + k] * a + 255 * (1 - a));
    }
  });
  // thin grid lines between cells
  const line = (x: number, y: number) => { const o = (y * out.width + x) * 4; out.data[o] = out.data[o + 1] = out.data[o + 2] = 190; };
  for (let c = 1; c < cols; c++) for (let y = 0; y < out.height; y++) line(c * S, y);
  for (let r = 1; r < rows; r++) for (let x = 0; x < out.width; x++) line(x, r * S);
  return { image: out, layout: { ...lay, cols, rows, cells, sheetPx: [out.width, out.height] } };
}
