// Deterministic shelf packer. No rotation. Items are grouped by `key`; each key gets its own pages.
// Each sprite occupies (w + 2*extrude) x (h + 2*extrude); neighbouring slots are `padding` px apart.
// Placement rect (x,y) is the SPRITE origin (extrude gutter lies outside it, inside the slot).

export interface PackItem { id: string; key: string; w: number; h: number }
export interface PackOptions { maxPage: number; padding?: number; extrude?: number; powerOfTwo?: boolean }
export interface Placement { id: string; key: string; page: number; x: number; y: number; w: number; h: number }
export interface PackPage { key: string; index: number; width: number; height: number }
export interface PackResult { pages: PackPage[]; placements: Placement[] }

const ceilPow2 = (n: number) => { let p = 1; while (p < n) p *= 2; return p; };

export function pack(items: PackItem[], opts: PackOptions): PackResult {
  const pad = opts.padding ?? 2, ext = opts.extrude ?? 2, max = opts.maxPage, pow2 = opts.powerOfTwo ?? true;
  if (!Number.isInteger(max) || max < 1) throw new Error('maxPage must be a positive integer');
  if (!Number.isInteger(pad) || pad < 0 || !Number.isInteger(ext) || ext < 0) throw new Error('padding/extrude must be integers >= 0');
  if (pow2 && (max & (max - 1)) !== 0) throw new Error(`maxPage ${max} must be a power of two when powerOfTwo is on (use powerOfTwo:false for other sizes)`);
  const seen = new Set<string>();
  for (const it of items) {
    if (!Number.isInteger(it.w) || !Number.isInteger(it.h) || it.w < 1 || it.h < 1) throw new Error(`${it.id}: bad size ${it.w}x${it.h}`);
    if (seen.has(it.id)) throw new Error(`duplicate item id ${it.id}`);
    seen.add(it.id);
    if (it.w + 2 * ext > max || it.h + 2 * ext > max) throw new Error(`${it.id}: ${it.w}x${it.h} (+${ext}px extrude each side) is too large for ${max}x${max} page`);
  }
  const byKey = new Map<string, PackItem[]>();
  for (const it of items) { const l = byKey.get(it.key); if (l) l.push(it); else byKey.set(it.key, [it]); }
  const pages: PackPage[] = [], placements: Placement[] = [];
  for (const key of [...byKey.keys()].sort()) {
    const list = byKey.get(key)!.slice().sort((a, b) => b.h - a.h || b.w - a.w || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    let pageIdx = 0, x = 0, y = 0, shelfH = 0, usedW = 0, usedH = 0, any = false;
    const closePage = () => {
      if (!any) return;
      pages.push({ key, index: pageIdx, width: pow2 ? Math.min(max, ceilPow2(usedW)) : usedW, height: pow2 ? Math.min(max, ceilPow2(usedH)) : usedH });
      pageIdx++; x = 0; y = 0; shelfH = 0; usedW = 0; usedH = 0; any = false;
    };
    for (const it of list) {
      const sw = it.w + 2 * ext, sh = it.h + 2 * ext;
      if (any && x + sw > max) { y += shelfH + pad; x = 0; shelfH = 0; } // new shelf
      if (any && y + sh > max) { closePage(); }
      if (!any || shelfH === 0) shelfH = Math.max(shelfH, sh);
      placements.push({ id: it.id, key, page: pageIdx, x: x + ext, y: y + ext, w: it.w, h: it.h });
      usedW = Math.max(usedW, x + sw); usedH = Math.max(usedH, y + sh);
      x += sw + pad; any = true;
    }
    closePage();
  }
  return { pages, placements };
}
