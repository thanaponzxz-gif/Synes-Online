// DES-045 §7: the layout of the one VFX atlas per tier (tools/fx/build-vfx-atlas.mjs writes both PNGs; provenance and the measured
// art boxes in docs/qa/vfx-mobile/atlas_v01.json). Pure: no engine, no DOM, so the player-VFX core and the tests read it.
// Both tiers have the same 8 x 8 layout (Low 64 px cells, Medium / High 128 px), so a cell's UV is the same on every tier.

export type FxCell =
  | 'white' | 'stroke6' | 'stroke8' | 'stroke10' | 'ring' | 'rune' | 'slash' | 'scratch' | 'trace' | 'flare' | 'star' | 'magic' | 'circle'
  | 'smoke7' | 'smoke5' | 'crack' | 'dirt' | 'smoke2' | 'flame5' | 'flame6' | 'muzzle1' | 'muzzle3' | 'fire1'
  | 'proj0' | 'proj1' | 'proj2' | 'proj3' | 'proj4' | 'proj5' | 'proj6' | 'proj7';

/** index = row * 8 + column, row 0 at the top of the image (the order of CELLS in the build script) */
export const FX_CELLS: readonly FxCell[] = [
  'white', 'stroke6', 'stroke8', 'stroke10', 'ring', 'rune', 'slash', 'scratch', 'trace', 'flare', 'star', 'magic', 'circle',
  'smoke7', 'smoke5', 'crack', 'dirt', 'smoke2', 'flame5', 'flame6', 'muzzle1', 'muzzle3', 'fire1',
  'proj0', 'proj1', 'proj2', 'proj3', 'proj4', 'proj5', 'proj6', 'proj7',
];

export const FX_ATLAS = {
  grid: 8, gutter: 2,
  low: { file: 'fx_vfx_atlas_low_v01.png', px: 512 },
  /** Medium and High */
  med: { file: 'fx_vfx_atlas_v01.png', px: 1024 },
  dir: 'assets/fx/kenney/',
} as const;

/** where the art sits inside a cell at alpha >= 0.2 (x0, y0, x1, y1 as shares of the cell's inner square, y down), measured by the
 *  build script on the 1024 atlas. A sprite's size in the recipe is the size of THIS box on screen, not of the clear quad around it. */
export const FX_ART: Readonly<Record<FxCell, readonly [number, number, number, number]>> = {
  white: [0, 0, 1, 1], stroke6: [0, 0.145, 1, 0.855], stroke8: [0, 0.105, 1, 0.895], stroke10: [0, 0.081, 1, 0.911],
  ring: [0, 0.089, 1, 0.815], rune: [0, 0.056, 1, 0.927], slash: [0.194, 0.484, 0.806, 0.863], scratch: [0.145, 0.145, 0.855, 0.855],
  trace: [0.435, 0.105, 0.573, 0.839], flare: [0.315, 0.347, 0.685, 0.653], star: [0.169, 0.113, 0.831, 0.847], magic: [0.185, 0.177, 0.815, 0.815],
  circle: [0.056, 0.056, 0.944, 0.944], smoke7: [0.129, 0.153, 0.855, 0.79], smoke5: [0.145, 0.129, 0.855, 0.782], crack: [0.21, 0.185, 0.742, 0.871],
  dirt: [0.137, 0.121, 0.839, 0.903], smoke2: [0.226, 0.218, 0.806, 0.79], flame5: [0.419, 0.234, 0.597, 0.726], flame6: [0.403, 0.185, 0.613, 0.718],
  muzzle1: [0.234, 0.21, 0.774, 0.935], muzzle3: [0.274, 0.29, 0.645, 0.935], fire1: [0.25, 0.226, 0.774, 0.798],
  proj0: [0.363, 0.395, 0.806, 0.597], proj1: [0.371, 0.395, 0.806, 0.605], proj2: [0.306, 0.379, 0.798, 0.605], proj3: [0.266, 0.363, 0.806, 0.613],
  proj4: [0.274, 0.347, 0.806, 0.613], proj5: [0.347, 0.403, 0.815, 0.621], proj6: [0.274, 0.403, 0.815, 0.613], proj7: [0.315, 0.395, 0.815, 0.605],
};

/** UV rectangle of a cell's inner square [u0, v0, u1, v1] for a texture loaded with flipY (v = 1 at the top of the image), inset by
 *  half a texel of the smaller (Low) atlas so a linear filter never reaches the 2 texel gutter */
export function cellUV(cell: FxCell): [number, number, number, number] {
  const i = FX_CELLS.indexOf(cell), G = FX_ATLAS.grid, col = i % G, row = Math.floor(i / G);
  const px = FX_ATLAS.low.px, inset = (FX_ATLAS.gutter + 0.5) / px;
  const u0 = col / G + inset, u1 = (col + 1) / G - inset, top = row / G + inset, bottom = (row + 1) / G - inset;
  return [u0, 1 - bottom, u1, 1 - top];
}
const UVS = new Map<FxCell, [number, number, number, number]>(FX_CELLS.map((c) => [c, cellUV(c)]));
/** cached cellUV */
export const uvOf = (c: FxCell) => UVS.get(c)!;
/** the middle of the white cell: what an untextured triangle samples (texel = 1, so its colour is its vertex colour) */
export const WHITE_UV: readonly [number, number] = (() => { const r = cellUV('white'); return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; })();
/** a point in a cell: s, t in 0..1 across its inner square (t = 0 at the top of the image) */
export function cellPoint(cell: FxCell, s: number, t: number): [number, number] {
  const r = uvOf(cell);
  return [r[0] + (r[2] - r[0]) * s, r[3] - (r[3] - r[1]) * t];
}
/** the size of the clear quad that makes the art box `px` across (its larger side) */
export function quadFor(cell: FxCell, px: number): number {
  const a = FX_ART[cell];
  return px / Math.max(1e-3, Math.max(a[2] - a[0], a[3] - a[1]));
}
/** DES-045 §7 (fill): the part of a cell worth drawing, its art box (alpha >= 0.2) grown by `margin` (share of the cell) so the soft edge
 *  under 0.2 stays: [x0, y0, x1, y1] as shares of the cell (y down, image rows), the UV rectangle of it [u0, v0, u1, v1] (v up), and the
 *  long side of the art box. A sprite drawn as this rectangle instead of the whole clear cell covers a fraction of the pixels. */
export function artCrop(cell: FxCell, margin = 0.04): { box: [number, number, number, number]; uv: [number, number, number, number]; long: number } {
  const a = FX_ART[cell], x0 = Math.max(0, a[0] - margin), y0 = Math.max(0, a[1] - margin), x1 = Math.min(1, a[2] + margin), y1 = Math.min(1, a[3] + margin);
  const p0 = cellPoint(cell, x0, y1), p1 = cellPoint(cell, x1, y0);
  return { box: [x0, y0, x1, y1], uv: [p0[0], p0[1], p1[0], p1[1]], long: Math.max(1e-3, a[2] - a[0], a[3] - a[1]) };
}
const CROPS = new Map<FxCell, ReturnType<typeof artCrop>>();
/** cached artCrop with the default margin */
export const cropOf = (c: FxCell) => { let r = CROPS.get(c); if (!r) { r = artCrop(c); CROPS.set(c, r); } return r; };
/** GPU bytes of the atlas a tier loads (RGBA8, no mipmaps) */
export const atlasBytes = (low: boolean) => (low ? FX_ATLAS.low.px : FX_ATLAS.med.px) ** 2 * 4;
