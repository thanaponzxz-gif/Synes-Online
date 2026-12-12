// Slice a sprite sheet (regular grid) into frames, row-major.
import { crop, type Image } from './png.ts';

export interface SliceOptions {
  cols: number; rows: number;
  /** keep only the first N cells (partially filled last row); default cols*rows */
  count?: number;
}

export function sliceSheet(sheet: Image, opts: SliceOptions): Image[] {
  const { cols, rows } = opts;
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) throw new Error('cols/rows must be positive integers');
  if (sheet.width % cols !== 0 || sheet.height % rows !== 0) throw new Error(`sheet ${sheet.width}x${sheet.height} is not divisible by grid ${cols}x${rows}`);
  const count = opts.count ?? cols * rows;
  if (!Number.isInteger(count) || count < 1 || count > cols * rows) throw new Error(`count ${count} out of range 1..${cols * rows}`);
  const fw = sheet.width / cols, fh = sheet.height / rows;
  const out: Image[] = [];
  for (let i = 0; i < count; i++) out.push(crop(sheet, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh));
  return out;
}
