// Trim transparent border. trimOffset = top-left of the kept rect INSIDE the untrimmed canvas.
import { crop, createImage, type Image } from './png.ts';
import type { Rect } from './alpha.ts';

export interface Trimmed {
  image: Image;
  trimOffset: { x: number; y: number };
  /** untrimmed canvas size */
  fullW: number; fullH: number;
  /** true if nothing visible; image is then a 1x1 transparent pixel at offset 0,0 */
  empty: boolean;
}

export function visibleBounds(img: Image): Rect | null {
  const { width: w, height: h, data } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] === 0) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function trimFrame(img: Image): Trimmed {
  const b = visibleBounds(img);
  if (!b) return { image: createImage(1, 1), trimOffset: { x: 0, y: 0 }, fullW: img.width, fullH: img.height, empty: true };
  return { image: crop(img, b.x, b.y, b.w, b.h), trimOffset: { x: b.x, y: b.y }, fullW: img.width, fullH: img.height, empty: false };
}

/**
 * Trim all frames of one flipbook with ONE shared rect (union of visible bounds), so a single
 * trimOffset + size holds for every frame and nothing re-centres per frame (spec: same canvas/pivot).
 * Throws if every frame is empty or frames differ in size.
 */
export function trimFramesShared(frames: Image[]): { frames: Image[]; trimOffset: { x: number; y: number }; fullW: number; fullH: number } {
  if (!frames.length) throw new Error('no frames');
  const { width: fullW, height: fullH } = frames[0];
  let x0 = fullW, y0 = fullH, x1 = -1, y1 = -1;
  for (const f of frames) {
    if (f.width !== fullW || f.height !== fullH) throw new Error('frames differ in canvas size');
    const b = visibleBounds(f);
    if (!b) continue;
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w - 1); y1 = Math.max(y1, b.y + b.h - 1);
  }
  if (x1 < 0) throw new Error('all frames are fully transparent');
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  return { frames: frames.map(f => crop(f, x0, y0, w, h)), trimOffset: { x: x0, y: y0 }, fullW, fullH };
}
