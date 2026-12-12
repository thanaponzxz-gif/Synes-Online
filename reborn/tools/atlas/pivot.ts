// Pivot is ALWAYS stored in px on the untrimmed full canvas (same for every frame).
import type { Image } from './png.ts';
import { visibleBounds } from './trim.ts';

export interface Point { x: number; y: number }
export type PivotMode = 'center' | 'bottom-center' | 'top-center' | 'bbox-bottom-center';

export function computePivot(canvasW: number, canvasH: number, mode: PivotMode, frames: Image[] = []): Point {
  switch (mode) {
    case 'center': return { x: Math.floor(canvasW / 2), y: Math.floor(canvasH / 2) };
    case 'bottom-center': return { x: Math.floor(canvasW / 2), y: canvasH };
    case 'top-center': return { x: Math.floor(canvasW / 2), y: 0 };
    case 'bbox-bottom-center': { // foot anchor from the union of all frames' visible bounds
      let x0 = canvasW, x1 = -1, y1 = -1;
      for (const f of frames) { const b = visibleBounds(f); if (b) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); } }
      if (x1 < 0) throw new Error('no visible pixels to compute pivot from');
      return { x: Math.floor((x0 + x1) / 2), y: y1 };
    }
  }
}

export function checkPivot(p: Point, w: number, h: number): void {
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 0 || p.y < 0 || p.x > w || p.y > h) throw new Error(`pivot (${p.x},${p.y}) must be integer px inside canvas ${w}x${h}`);
}

/** Pivot relative to the trimmed image top-left (may be negative or beyond the rect: pivot can sit outside the art). */
export const pivotInTrimmed = (pivot: Point, trimOffset: Point): Point => ({ x: pivot.x - trimOffset.x, y: pivot.y - trimOffset.y });
/** Pivot in atlas page px = sprite rect origin (excluding extrude) + trimmed-relative pivot. */
export const pivotInAtlas = (pivot: Point, trimOffset: Point, rect: { x: number; y: number }): Point => ({ x: rect.x + pivot.x - trimOffset.x, y: rect.y + pivot.y - trimOffset.y });
