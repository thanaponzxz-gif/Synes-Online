// P-AB (2026-12-02) "Prismatic Flow" VFX v2 prototype, flag-gated (`?fx=v2`, `?vfxlab=1`). NOT an approved design: team A reviews.
// Engine-free drawing primitives: no three.js import, so vitest can read every colour and count every triangle.
// Everything is written as a vertex stream into a V2Sink (3 vertices = 1 triangle). No arrays are made per vertex or per hit:
// callers pass plain numbers, colours are the frozen palette objects below (or rows of the pre-built gradient table).
// Colours: cool side only (cyan / lumen-white / white / violet / lavender / deep violet / teal / orchid). The warm band
// (hue 320..50 deg: #FF7A1A orange and #FF3355 red belong to the enemy warnings, gold and blossom too) is never used; the test
// tests/fxV2.test.ts scans every colour this module and fxV2Core.ts / fxV2Concepts.ts emit.
// Blending (fxV2.ts): ONE batch with premultiplied blending (src One, dst OneMinusSrcAlpha). A vertex carries `add` in 0..1:
// 0 = normal alpha blend, 1 = pure additive light. So "bright core" layers glow and "body" layers keep their hue on the bright
// meadow, in a single draw call.

export interface RGB { readonly r: number; readonly g: number; readonly b: number; }
/** where the triangles go: `room(n)` = n more triangles fit (a primitive draws whole or not at all) */
export interface V2Sink {
  room(tris: number): boolean;
  /** one vertex of plain colour (it samples the atlas' white patch); every three make a triangle.
   *  `a` = opacity / light amount 0..1, `add` = 0 normal blend .. 1 additive */
  v(x: number, y: number, z: number, c: RGB, a: number, add: number): void;
  /** one vertex that samples the atlas at (u, v) (0..1, v up): a textured sprite */
  vt(x: number, y: number, z: number, c: RGB, a: number, add: number, u: number, v: number): void;
  /** false = no atlas (style 1, or it failed to load): sprite layers are skipped, geometry still draws */
  readonly tex: boolean;
  /** true while a layer must keep its exact colour and fade (the DES-007 §8.4.5 hit lines): the batch's soft-edge cut (DES-023 X1) skips it */
  exact?: boolean;
}

// ------------------------------------------------------------------ the atlas (Kenney Particle Pack 1.1, CC0; tools/exp/fxV2/build-atlas.mjs)
/** 4 x 4 cells of 128 px in a 512 px grayscale atlas, row-major from the top-left. Cell 0 also carries the white patch (its
 *  top-left 6 px, black around it) that every plain-colour vertex samples: a constant uv has no derivative, so it is read at
 *  full resolution and never blurs into a sprite. */
export const FRAMES = ['slash_02', 'slash_04', 'scratch_01', 'trace_06', 'circle_02', 'circle_05', 'flare_01', 'star_07',
  'star_09', 'magic_03', 'magic_02', 'twirl_02', 'smoke_07', 'spark_05', 'dirt_01', 'light_01'] as const;
export type Frame = (typeof FRAMES)[number];
export const ATLAS = { px: 512, cell: 128, grid: 4, white: { px: [1, 6] as const } } as const;
/** uv of the white patch (texture flipY: v = 1 at the top of the image) */
export const WHITE_U = 4 / ATLAS.px, WHITE_V = 1 - 4 / ATLAS.px;
const INSET = 1.5 / ATLAS.px;
/** uv rectangle of a frame: [u0, v0 (bottom), u1, v1 (top)] */
export const frameUV = (f: Frame): readonly [number, number, number, number] => FRAME_UV[FRAMES.indexOf(f)];
const FRAME_UV: readonly (readonly [number, number, number, number])[] = FRAMES.map((_, i) => {
  const c = i % ATLAS.grid, r = Math.floor(i / ATLAS.grid), k = 1 / ATLAS.grid, pad = i === 0 ? 10 / ATLAS.px : INSET; // cell 0: keep clear of the white patch
  return Object.freeze([c * k + pad, 1 - (r + 1) * k + INSET, (c + 1) * k - INSET, 1 - r * k - pad] as const);
});
/** camera right / up / forward unit vectors (world), refreshed once per frame by the caller */
export interface V2Cam {
  rx: number; ry: number; rz: number; ux: number; uy: number; uz: number; fx: number; fy: number; fz: number;
  /** optional (REQ-020 r2): the eye, the focal length in CSS px (canvas height / 2 / tan(fov / 2)) and DES-008's screen factor S, so an
   *  effect can keep its projected size under a DES-007 §8.4.5 pixel cap. Missing = the landscape game camera at 844 x 390, S = 1. */
  ex?: number; ey?: number; ez?: number; focal?: number; S?: number;
}
/** the landscape game camera (view.ts: eye 4.5 m up / 5.5 m behind, looks at 0.15 m / 5 m ahead, fov 48) at 844 x 390 */
export const GAME_CAM = Object.freeze({ eyeY: 4.5, eyeBack: 5.5, lookY: 0.15, lookAhead: 5, fov: 48, w: 844, h: 390 });
export const GAME_FOCAL = GAME_CAM.h / 2 / Math.tan((GAME_CAM.fov * Math.PI) / 360);
/** the world scale k (m per unit of a size that is 1 m across) that makes a thing `extentM` metres across at scale 1 project to at most
 *  `capPx` CSS px (x S) wherever it is: DES-007 §8.4.5 "reduce the world size when it is nearer to the camera than the cap allows". */
export function fitScale(cam: V2Cam, x: number, y: number, z: number, capPx: number, extentM: number): number {
  const f = cam.focal ?? GAME_FOCAL, S = cam.S ?? 1;
  const depth = cam.ex === undefined ? 8.4 : (x - cam.ex) * cam.fx + (y - (cam.ey ?? 0)) * cam.fy + (z - (cam.ez ?? 0)) * cam.fz;
  return (capPx * S * Math.max(depth, 1.5)) / (f * extentM);
}

const s2l = (u: number) => (u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4));
/** sRGB hex -> linear RGB (the working space of three.js `Color`), frozen */
export const lin = (hex: number): RGB => Object.freeze({ r: s2l(((hex >> 16) & 255) / 255), g: s2l(((hex >> 8) & 255) / 255), b: s2l((hex & 255) / 255) });

/** the v2 palette (sRGB hex). lumen / violet / teal from PROJECT_SYNES §2; hi = #C6FAF6 (DES-007 §8.4.5); orchid (vfxstyle.ts).
 *  lavender and deep are new for v2: ค่าทดลอง รอทีม A (violet toward white, violet toward dark, both hue ~252-254 deg) */
export const V2HEX = { lumen: 0x5cf2e6, hi: 0xc6faf6, white: 0xffffff, violet: 0xa78bfa, lavender: 0xc9b8ff, deep: 0x6b4fd8, teal: 0x2bb3a3, orchid: 0xd395e2 } as const;
export type V2Hue = keyof typeof V2HEX;
export const PAL: Readonly<Record<V2Hue, RGB>> = Object.freeze(Object.fromEntries(Object.entries(V2HEX).map(([k, v]) => [k, lin(v)])) as Record<V2Hue, RGB>);
/** the prismatic gradient cyan -> lumen-white -> lavender -> violet -> orchid -> cyan, 24 pre-built rows (no colour made at draw time) */
export const PRISM: readonly RGB[] = (() => {
  const keys: V2Hue[] = ['lumen', 'hi', 'lavender', 'violet', 'orchid', 'lumen'], out: RGB[] = [];
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * (keys.length - 1), j = Math.floor(x), f = x - j, a = PAL[keys[j]], b = PAL[keys[j + 1]];
    out.push(Object.freeze({ r: a.r + (b.r - a.r) * f, g: a.g + (b.g - a.g) * f, b: a.b + (b.b - a.b) * f }));
  }
  return Object.freeze(out);
})();
export const prism = (k: number): RGB => PRISM[(((Math.floor(k * 24) % 24) + 24) % 24)];

/** integer hash -> [0,1): deterministic, no Math.random (a replay draws the same picture) */
export const hash01 = (a: number, b: number): number => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOut = (x: number) => 1 - (1 - x) * (1 - x) * (1 - x);
export const easeIn = (x: number) => x * x;
const TAU = Math.PI * 2, SQ = Math.SQRT1_2;

// ------------------------------------------------------------------ the two building blocks
export function tri(s: V2Sink, ax: number, ay: number, az: number, ca: RGB, aa: number, bx: number, by: number, bz: number, cb: RGB, ab: number,
  cx: number, cy: number, cz: number, cc: RGB, ac: number, add: number) {
  if (!s.room(1)) return false;
  s.v(ax, ay, az, ca, aa, add); s.v(bx, by, bz, cb, ab, add); s.v(cx, cy, cz, cc, ac, add);
  return true;
}
export function quad(s: V2Sink, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number,
  ca: RGB, aa: number, cb: RGB, ab: number, cc: RGB, ac: number, cd: RGB, ad: number, add: number) {
  if (!s.room(2)) return false;
  s.v(ax, ay, az, ca, aa, add); s.v(bx, by, bz, cb, ab, add); s.v(cx, cy, cz, cc, ac, add);
  s.v(ax, ay, az, ca, aa, add); s.v(cx, cy, cz, cc, ac, add); s.v(dx, dy, dz, cd, ad, add);
  return true;
}

// ------------------------------------------------------------------ camera-facing shapes
/** a soft light: hexagon fan facing the camera, alpha a at the centre -> 0 at radius R (6 tris) */
export function glow(s: V2Sink, cam: V2Cam, x: number, y: number, z: number, R: number, c: RGB, a: number, add = 1) {
  if (R <= 0.005 || a <= 0.01 || !s.room(6)) return;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * TAU, a1 = ((i + 1) / 6) * TAU, c0 = Math.cos(a0) * R, s0 = Math.sin(a0) * R, c1 = Math.cos(a1) * R, s1 = Math.sin(a1) * R;
    tri(s, x, y, z, c, a, x + cam.rx * c0 + cam.ux * s0, y + cam.ry * c0 + cam.uy * s0, z + cam.rz * c0 + cam.uz * s0, c, 0,
      x + cam.rx * c1 + cam.ux * s1, y + cam.ry * c1 + cam.uy * s1, z + cam.rz * c1 + cam.uz * s1, c, 0, add);
  }
}
/** an n-ray star facing the camera: thin diamonds bright at the centre (core colour) to clear tips (tip colour); 2n tris */
export function star(s: V2Sink, cam: V2Cam, x: number, y: number, z: number, R: number, rays: number, spin: number, core: RGB, tip: RGB, a: number, width = 0.12, add = 1) {
  if (R <= 0.005 || a <= 0.01 || !s.room(rays * 2)) return;
  const w = R * width;
  for (let i = 0; i < rays; i++) {
    const th = spin + (i / rays) * TAU, len = R * (i % 2 ? 0.6 : 1), dx = Math.cos(th), dy = Math.sin(th);
    const ex = x + (cam.rx * dx + cam.ux * dy) * len, ey = y + (cam.ry * dx + cam.uy * dy) * len, ez = z + (cam.rz * dx + cam.uz * dy) * len;
    const px = (cam.rx * -dy + cam.ux * dx) * w, py = (cam.ry * -dy + cam.uy * dx) * w, pz = (cam.rz * -dy + cam.uz * dx) * w;
    tri(s, x + px, y + py, z + pz, tip, a * 0.8, ex, ey, ez, tip, 0, x - px, y - py, z - pz, tip, a * 0.8, add);
    tri(s, x + px, y + py, z + pz, tip, a * 0.8, x - px, y - py, z - pz, tip, a * 0.8, x, y, z, core, a, add);
  }
}
/** a small diamond facing the camera (a mote), 2 tris */
export function mote(s: V2Sink, cam: V2Cam, x: number, y: number, z: number, h: number, c: RGB, a: number, add = 1) {
  if (h <= 0.002 || a <= 0.01) return;
  quad(s, x + cam.ux * h, y + cam.uy * h, z + cam.uz * h, x + cam.rx * h, y + cam.ry * h, z + cam.rz * h, x - cam.ux * h, y - cam.uy * h, z - cam.uz * h,
    x - cam.rx * h, y - cam.ry * h, z - cam.rz * h, c, a, c, a, c, a, c, a, add);
}
/** a ring in the camera plane around (x,y,z): radius r, line w, n pieces (2 tris each), soft outside */
export function hoop(s: V2Sink, cam: V2Cam, x: number, y: number, z: number, r: number, w: number, n: number, c: RGB, a: number, add = 1) {
  if (r <= 0.01 || a <= 0.01 || !s.room(n * 2)) return;
  const ri = Math.max(0, r - w / 2), ro = r + w / 2;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    const d0x = cam.rx * Math.cos(a0) + cam.ux * Math.sin(a0), d0y = cam.ry * Math.cos(a0) + cam.uy * Math.sin(a0), d0z = cam.rz * Math.cos(a0) + cam.uz * Math.sin(a0);
    const d1x = cam.rx * Math.cos(a1) + cam.ux * Math.sin(a1), d1y = cam.ry * Math.cos(a1) + cam.uy * Math.sin(a1), d1z = cam.rz * Math.cos(a1) + cam.uz * Math.sin(a1);
    quad(s, x + d0x * ri, y + d0y * ri, z + d0z * ri, x + d1x * ri, y + d1y * ri, z + d1z * ri, x + d1x * ro, y + d1y * ro, z + d1z * ro,
      x + d0x * ro, y + d0y * ro, z + d0z * ro, c, a, c, a, c, a * 0.2, c, a * 0.2, add);
  }
}
/** a streak from (x,y,z) back along the unit direction (dx,dy,dz) for `len`: a thin diamond turned to the camera (a spark), 2 tris */
export function streak(s: V2Sink, cam: V2Cam, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, w: number, head: RGB, tail: RGB, a: number, add = 1) {
  if (len <= 0.002 || a <= 0.01) return;
  // side = dir x camera forward (screen-space width)
  let sx = dy * cam.fz - dz * cam.fy, sy = dz * cam.fx - dx * cam.fz, sz = dx * cam.fy - dy * cam.fx;
  const l = Math.hypot(sx, sy, sz); if (l < 1e-6) { sx = cam.rx; sy = cam.ry; sz = cam.rz; } else { sx /= l; sy /= l; sz /= l; }
  const mx = x - dx * len * 0.3, my = y - dy * len * 0.3, mz = z - dz * len * 0.3, hw = w / 2;
  quad(s, x, y, z, mx + sx * hw, my + sy * hw, mz + sz * hw, x - dx * len, y - dy * len, z - dz * len, mx - sx * hw, my - sy * hw, mz - sz * hw, head, a, head, a * 0.8, tail, 0, head, a * 0.8, add);
}
/** a faceted crystal shard facing the camera, long axis along the unit (dx,dy,dz) in the camera plane as much as it can; 4 tris,
 *  light / mid / dark facets (cut-crystal read without lighting) */
export function shard(s: V2Sink, cam: V2Cam, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, wid: number, light: RGB, dark: RGB, a: number, add = 0) {
  if (len <= 0.004 || a <= 0.01 || !s.room(4)) return;
  let sx = dy * cam.fz - dz * cam.fy, sy = dz * cam.fx - dx * cam.fz, sz = dx * cam.fy - dy * cam.fx;
  const l = Math.hypot(sx, sy, sz); if (l < 1e-6) { sx = cam.rx; sy = cam.ry; sz = cam.rz; } else { sx /= l; sy /= l; sz /= l; }
  const tx = x + dx * len, ty = y + dy * len, tz = z + dz * len, bx = x - dx * len * 0.35, by = y - dy * len * 0.35, bz = z - dz * len * 0.35;
  const lx = x - sx * wid, ly = y - sy * wid, lz = z - sz * wid, rx = x + sx * wid, ry = y + sy * wid, rz = z + sz * wid;
  const mx = x + sx * wid * 0.15 + dx * len * 0.1, my = y + sy * wid * 0.15 + dy * len * 0.1, mz = z + sz * wid * 0.15 + dz * len * 0.1;
  tri(s, tx, ty, tz, light, a, lx, ly, lz, light, a, mx, my, mz, light, a * 0.85, add);
  tri(s, tx, ty, tz, light, a * 0.9, mx, my, mz, light, a * 0.85, rx, ry, rz, dark, a, add);
  tri(s, lx, ly, lz, light, a * 0.9, bx, by, bz, dark, a, mx, my, mz, light, a * 0.8, add);
  tri(s, mx, my, mz, dark, a * 0.85, bx, by, bz, dark, a, rx, ry, rz, dark, a, add);
}
/** a two-facet petal / leaf: base at (x,y,z), pointing along unit d, `wid` across unit side (not camera-facing: it has a place) */
export function petal(s: V2Sink, x: number, y: number, z: number, dx: number, dy: number, dz: number, sx: number, sy: number, sz: number, len: number, wid: number, c: RGB, edge: RGB, a: number, add = 0) {
  if (len <= 0.004 || a <= 0.01 || !s.room(2)) return;
  const tx = x + dx * len, ty = y + dy * len, tz = z + dz * len, m = 0.45;
  const cx = x + dx * len * m, cy = y + dy * len * m, cz = z + dz * len * m;
  tri(s, tx, ty, tz, edge, a, cx - sx * wid, cy - sy * wid, cz - sz * wid, c, a * 0.8, x, y, z, c, a * 0.3, add);
  tri(s, tx, ty, tz, edge, a, x, y, z, c, a * 0.3, cx + sx * wid, cy + sy * wid, cz + sz * wid, c, a * 0.8, add);
}

// ------------------------------------------------------------------ shapes on the ground
/** a flat ring on the ground, soft on both edges: `n` pieces, 4 tris each */
export function ring(s: V2Sink, x: number, z: number, r: number, w: number, c: RGB, a: number, n: number, y = 0.05, add = 0) {
  if (a <= 0.01 || r <= 0.01 || !s.room(n * 4)) return;
  const ri = Math.max(0, r - w), ro = r + w;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    quad(s, x + c0 * ri, y, z + s0 * ri, x + c1 * ri, y, z + s1 * ri, x + c1 * r, y, z + s1 * r, x + c0 * r, y, z + s0 * r, c, 0, c, 0, c, a, c, a, add);
    quad(s, x + c0 * r, y, z + s0 * r, x + c1 * r, y, z + s1 * r, x + c1 * ro, y, z + s1 * ro, x + c0 * ro, y, z + s0 * ro, c, a, c, a, c, 0, c, 0, add);
  }
}
/** a soft filled disc on the ground (centre alpha ac -> rim alpha ae, short fade outside): `n` pieces, 3 tris each */
export function disc(s: V2Sink, x: number, z: number, r: number, cc: RGB, ac: number, ce: RGB, ae: number, n: number, y = 0.03, add = 0) {
  if (Math.max(ac, ae) <= 0.01 || r <= 0.01 || !s.room(n * 3)) return;
  const ro = r * 1.12;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    tri(s, x, y, z, cc, ac, x + c1 * r, y, z + s1 * r, ce, ae, x + c0 * r, y, z + s0 * r, ce, ae, add);
    quad(s, x + c0 * r, y, z + s0 * r, x + c1 * r, y, z + s1 * r, x + c1 * ro, y, z + s1 * ro, x + c0 * ro, y, z + s0 * ro, ce, ae, ce, ae, ce, 0, ce, 0, add);
  }
}
/** the radius of a rune curve at angle th: 'lobes' R (1 + amp cos(k th)), 'rose' R (1 - amp + amp |cos(k th / 2)|), 'poly' a k-gon of radius R */
export const curveR = (kind: 'lobes' | 'rose' | 'poly', R: number, k: number, amp: number, th: number) => {
  if (kind === 'lobes') return R * (1 + amp * Math.cos(k * th));
  if (kind === 'rose') return R * (1 - amp + amp * Math.abs(Math.cos((k * th) / 2)));
  const seg = TAU / k, m = (((th % seg) + seg) % seg) - seg / 2;
  return (R * Math.cos(seg / 2)) / Math.cos(m);
};
/** a closed rune curve (curveR) on the ground as a line `w` wide, turned by `rot`: `n` pieces, 2 tris each */
export function polar(s: V2Sink, x: number, z: number, rot: number, w: number, c: RGB, a: number, kind: 'lobes' | 'rose' | 'poly', R: number, k: number, amp: number, n: number, y = 0.06, add = 0) {
  if (a <= 0.01 || R <= 0.01 || !s.room(n * 2)) return;
  let px = 0, pz = 0;
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * TAU, r = curveR(kind, R, k, amp, th), qx = x + Math.cos(th + rot) * r, qz = z + Math.sin(th + rot) * r;
    if (i > 0) {
      const dx = qx - px, dz = qz - pz, l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * w, sz = (dx / l) * w;
      quad(s, px - sx, y, pz - sz, qx - sx, y, qz - sz, qx + sx, y, qz + sz, px + sx, y, pz + sz, c, a, c, a, c, a, c, a, add);
    }
    px = qx; pz = qz;
  }
}

// ------------------------------------------------------------------ the slash crescent
/** A crescent on an arc around (x,z): radius R, from facing angle `face` across +-half (radians), drawn from arc parameter `tail`
 *  to `head` (0..1 along the sweep; `dir` -1 sweeps the other way). Height goes y0 -> y1 along the sweep (a diagonal cut).
 *  The band is `w` wide at its thickest (towards the head), its width turned half inward, half up (readable from the game camera).
 *  Outer edge `cOut` at alpha `a`, inner edge `cIn` at a*inA; the tail fades. 2 tris per piece. */
export function crescent(s: V2Sink, x: number, z: number, face: number, half: number, dir: number, R: number, y0: number, y1: number, w: number,
  tail: number, head: number, cIn: RGB, inA: number, cOut: RGB, a: number, segs: number, add = 0, lift = SQ) {
  if (a <= 0.01 || head <= tail || w <= 0.002 || !s.room(segs * 2)) return;
  const inw = Math.sqrt(Math.max(0, 1 - lift * lift));
  let pox = 0, poy = 0, poz = 0, pix = 0, piy = 0, piz = 0, pa = 0;
  for (let i = 0; i <= segs; i++) {
    const v = i / segs, u = tail + (head - tail) * v, th = face + dir * (-half + 2 * half * u), c = Math.cos(th), sn = Math.sin(th);
    const prof = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.04)), 0.7) * (0.35 + 0.65 * v), ww = w * prof, y = y0 + (y1 - y0) * u;
    const ox = x + c * R, oy = y, oz = z + sn * R, ix = ox - c * ww * inw, iy = oy - ww * lift, iz = oz - sn * ww * inw;
    const av = a * (0.15 + 0.85 * v) * Math.min(1, (1 - v) * 10 + 0.35);
    if (i > 0) quad(s, pix, piy, piz, ix, iy, iz, ox, oy, oz, pox, poy, poz, cIn, pa * inA, cIn, av * inA, cOut, av, cOut, pa, add);
    pox = ox; poy = oy; poz = oz; pix = ix; piy = iy; piz = iz; pa = av;
  }
}
/** the thin bright rim of a crescent (outer edge only), `w` wide, same parameters; 2 tris per piece */
export function crescentRim(s: V2Sink, x: number, z: number, face: number, half: number, dir: number, R: number, y0: number, y1: number, w: number,
  tail: number, head: number, c: RGB, a: number, segs: number, add = 1) {
  if (a <= 0.01 || head <= tail || !s.room(segs * 2)) return;
  let p0x = 0, p0y = 0, p0z = 0, p1x = 0, p1y = 0, p1z = 0, pa = 0;
  for (let i = 0; i <= segs; i++) {
    const v = i / segs, u = tail + (head - tail) * v, th = face + dir * (-half + 2 * half * u), cs = Math.cos(th), sn = Math.sin(th), y = y0 + (y1 - y0) * u;
    const hw = w * (0.3 + 0.7 * v) * 0.5, ax = x + cs * (R + hw * SQ), ay = y + hw * SQ, az = z + sn * (R + hw * SQ), bx = x + cs * (R - hw * SQ), by = y - hw * SQ, bz = z + sn * (R - hw * SQ);
    const av = a * v * Math.min(1, (1 - v) * 14 + 0.5);
    if (i > 0) quad(s, p1x, p1y, p1z, bx, by, bz, ax, ay, az, p0x, p0y, p0z, c, pa, c, av, c, av, c, pa, add);
    p0x = ax; p0y = ay; p0z = az; p1x = bx; p1y = by; p1z = bz; pa = av;
  }
}
/** one point on the arc of a crescent (for sparks / motes along it) */
export function arcPoint(out: { x: number; y: number; z: number; c: number; s: number }, x: number, z: number, face: number, half: number, dir: number, R: number, y0: number, y1: number, u: number) {
  const th = face + dir * (-half + 2 * half * u);
  out.c = Math.cos(th); out.s = Math.sin(th); out.x = x + out.c * R; out.z = z + out.s * R; out.y = y0 + (y1 - y0) * u;
  return out;
}

// ------------------------------------------------------------------ colour pairs (pre-built, so a fade from one hue to another makes no object)
const GRAD = new Map<string, readonly RGB[]>();
/** the colour k (0..1) of the way from hue a to hue b, from an 8-step table built once per pair */
export function grad(a: V2Hue, b: V2Hue, k: number): RGB {
  if (a === b) return PAL[a];
  const key = a + '|' + b;
  let row = GRAD.get(key);
  if (!row) {
    const A = PAL[a], B = PAL[b], r: RGB[] = [];
    for (let i = 0; i < 8; i++) { const f = i / 7; r.push(Object.freeze({ r: A.r + (B.r - A.r) * f, g: A.g + (B.g - A.g) * f, b: A.b + (B.b - A.b) * f })); }
    GRAD.set(key, (row = Object.freeze(r)));
  }
  return row[Math.min(7, Math.max(0, Math.round(k * 7)))];
}
/** every colour a v2 effect can emit (the test scans them all) */
export const allColours = (): RGB[] => { const out: RGB[] = [...Object.values(PAL), ...PRISM]; for (const r of GRAD.values()) out.push(...r); return out; };

// ------------------------------------------------------------------ textured sprites (atlas frames)
/** a sprite facing the camera, turned by `rot` in the screen plane; `size` = half width (m); 2 tris */
export function sprite(s: V2Sink, cam: V2Cam, f: Frame, x: number, y: number, z: number, size: number, rot: number, c: RGB, a: number, add: number, stretchY = 1) {
  if (!s.tex || size <= 0.003 || a <= 0.01 || !s.room(2)) return;
  const [u0, v0, u1, v1] = frameUV(f), cs = Math.cos(rot) * size, sn = Math.sin(rot) * size, h = stretchY;
  // corners (-1,-1) (1,-1) (1,1) (-1,1) in the camera plane, turned
  const ax = cam.rx * cs + cam.ux * sn, ay = cam.ry * cs + cam.uy * sn, az = cam.rz * cs + cam.uz * sn; // turned right
  const bx = (cam.ux * cs - cam.rx * sn) * h, by = (cam.uy * cs - cam.ry * sn) * h, bz = (cam.uz * cs - cam.rz * sn) * h; // turned up
  s.vt(x - ax - bx, y - ay - by, z - az - bz, c, a, add, u0, v0); s.vt(x + ax - bx, y + ay - by, z + az - bz, c, a, add, u1, v0); s.vt(x + ax + bx, y + ay + by, z + az + bz, c, a, add, u1, v1);
  s.vt(x - ax - bx, y - ay - by, z - az - bz, c, a, add, u0, v0); s.vt(x + ax + bx, y + ay + by, z + az + bz, c, a, add, u1, v1); s.vt(x - ax + bx, y - ay + by, z - az + bz, c, a, add, u0, v1);
}
/** a sprite lying on the ground (y), turned by `rot`; `size` = half width (m); 2 tris */
export function spriteGround(s: V2Sink, f: Frame, x: number, y: number, z: number, size: number, rot: number, c: RGB, a: number, add: number) {
  spritePlane(s, f, x, y, z, Math.cos(rot) * size, 0, Math.sin(rot) * size, -Math.sin(rot) * size, 0, Math.cos(rot) * size, c, a, add);
}
/** a sprite on any plane: centre + half-axis A (along the frame's u) + half-axis B (along its v); 2 tris */
export function spritePlane(s: V2Sink, f: Frame, x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: RGB, a: number, add: number) {
  if (!s.tex || a <= 0.01 || !s.room(2)) return;
  const [u0, v0, u1, v1] = frameUV(f);
  s.vt(x - ax - bx, y - ay - by, z - az - bz, c, a, add, u0, v0); s.vt(x + ax - bx, y + ay - by, z + az - bz, c, a, add, u1, v0); s.vt(x + ax + bx, y + ay + by, z + az + bz, c, a, add, u1, v1);
  s.vt(x - ax - bx, y - ay - by, z - az - bz, c, a, add, u0, v0); s.vt(x + ax + bx, y + ay + by, z + az + bz, c, a, add, u1, v1); s.vt(x - ax + bx, y - ay + by, z - az + bz, c, a, add, u0, v1);
}
/** a sprite stretched from (x,y,z) back along unit d for `len`, `wid` wide across the screen (the frame's v runs along d): a
 *  streak / trail / falling light; 2 tris */
export function spriteStreak(s: V2Sink, cam: V2Cam, f: Frame, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, wid: number, c: RGB, a: number, add: number) {
  if (!s.tex || len <= 0.003 || a <= 0.01) return;
  let sx = dy * cam.fz - dz * cam.fy, sy = dz * cam.fx - dx * cam.fz, sz = dx * cam.fy - dy * cam.fx;
  const l = Math.hypot(sx, sy, sz); if (l < 1e-6) { sx = cam.rx; sy = cam.ry; sz = cam.rz; } else { sx /= l; sy /= l; sz /= l; }
  const h = len / 2, w = wid / 2;
  spritePlane(s, f, x - dx * h, y - dy * h, z - dz * h, sx * w, sy * w, sz * w, dx * h, dy * h, dz * h, c, a, add);
}
