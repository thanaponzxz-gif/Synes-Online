// P-AB: the Codex CX-V "VFX mesh kit v01" (project-original geometry from build_fx_kit.py, no external asset; experimental, NOT
// APPROVED) stamped into the one fx-v2 batch: no extra draw call, no extra material or program. Engine-free (the loader lives in
// fxV2.ts): a kit mesh here is a plain triangle list (glTF space, Y-up, metres) with the kit's own COLOR_0 alpha (its feathered
// edges) and its U (along the arc / height / length). Every call works without the kit too: callers fall back to the geometric
// primitives of fxV2Prims.ts when a mesh is not loaded (style 1, a missing file, the unit tests).
import { sat, type RGB, type V2Sink, type V2Cam } from './fxV2Prims.ts';

export interface KitMesh { /** vertices (3 per triangle) */ n: number; p: Float32Array; /** COLOR_0 alpha x luminance */ a: Float32Array; u: Float32Array; v: Float32Array; }
/** the kit files the prototype loads (public/assets/exp/fx/kit/) */
export const KIT_FILES = {
  slash_a: 'fx_slash_arc_a', slash_b: 'fx_slash_arc_b', slash_c: 'fx_slash_arc_c', meteor: 'fx_meteor_crystal', ring_wall: 'fx_ring_wall',
  rune_ring: 'fx_ground_rune_ring_segments', pillar: 'fx_light_pillar', vortex: 'fx_vortex_spiral', shard_a: 'fx_crystal_shard_a', shard_b: 'fx_crystal_shard_b',
  /** REQ-020 r2 (DES-023 V9): the two pieces whose edge was hard in the kit (boundary alpha 0.35 / a flat quad): loaded raw, the batch
   *  makes the soft versions (`ring_soft`, `star_soft`) from them: a vertex alpha falloff, no texture and no shader */
  ring_flat: 'fx_ring_flat', star: 'fx_star_quad_cross',
} as const;
/** kit pieces that are NOT used on purpose: `afterimage_plane` stays disabled (DES-023 V4 / V9: a flat copy of a character is prohibited;
 *  abstract motion streaks are a separate flag), the rest has no use yet (listed on the contact sheet) */
export const KIT_DISABLED = ['fx_afterimage_plane'] as const;
export type KitName = keyof typeof KIT_FILES;
/** loaded meshes; rune_ring also has its 8 children as rune_ring_0..7 */
export const KIT: Partial<Record<string, KitMesh>> = {};
export const kitReady = () => Object.keys(KIT).length > 0;
/** `&fxkit=0` / the lab's switch: draw the geometric fallbacks even when the kit is loaded (before / after of the kit itself).
 *  `soft` = the soft-edge versions of ring_flat / star (DES-023 V9); off = the raw kit pieces, for the before / after sheet */
export const KIT_STATE = { on: true, soft: true };
/** a loaded kit mesh, or undefined (not loaded / switched off) */
export const kit = (name: string): KitMesh | undefined => (KIT_STATE.on ? KIT[name] : undefined);
/** ring_flat / star: the soft version (a vertex-alpha falloff) or, with the lab's switch off, the raw piece with its hard edge */
export const kitSoft = (which: 'ring' | 'ring_s' | 'star'): KitMesh | undefined => (KIT_STATE.on ? (KIT_STATE.soft ? KIT[which === 'ring_s' ? 'ring_soft_s' : which + '_soft'] : KIT[which === 'star' ? 'star' : 'ring_flat']) : undefined);

/** a soft ring from the raw fx_ring_flat (a 0.8..1 m band, one row of 48 segments, alpha 0.35 on both edges = a hard edge): read its inner /
 *  outer radius, rebuild it as `segs` segments in 2 bands (3 rows) whose middle row is alpha 1 and whose edges are 0. U = around, V = across.
 *  The piece lies in the x-z plane (glTF y up). 4 * segs triangles. */
export function softRing(raw: KitMesh, segs = 24): KitMesh {
  let r0 = Infinity, r1 = 0;
  for (let i = 0; i < raw.n; i++) { const r = Math.hypot(raw.p[i * 3], raw.p[i * 3 + 2]); if (r < r0) r0 = r; if (r > r1) r1 = r; }
  if (!(r1 > r0)) { r0 = 0.8; r1 = 1; }
  const rm = (r0 + r1) / 2, rows = [r0, rm, r1], al = [0, 1, 0], n = segs * 2 * 2 * 3;
  const p = new Float32Array(n * 3), a = new Float32Array(n), u = new Float32Array(n), v = new Float32Array(n);
  let o = 0;
  const put = (th: number, row: number, uu: number) => { p[o * 3] = Math.cos(th) * rows[row]; p[o * 3 + 1] = 0; p[o * 3 + 2] = Math.sin(th) * rows[row]; a[o] = al[row]; u[o] = uu; v[o] = row / 2; o++; };
  for (let i = 0; i < segs; i++) {
    const t0 = (i / segs) * Math.PI * 2, t1 = ((i + 1) / segs) * Math.PI * 2, u0 = i / segs, u1 = (i + 1) / segs;
    for (let b = 0; b < 2; b++) { put(t0, b, u0); put(t1, b, u1); put(t1, b + 1, u1); put(t0, b, u0); put(t1, b + 1, u1); put(t0, b + 1, u0); }
  }
  return { n, p, a, u, v };
}
/** a soft star from the raw fx_star_quad_cross (two upright 1 x 1 m quads crossing at 90 degrees, a flat quad = a hard edge): each quad becomes
 *  a fan of 4 triangles around its centre, alpha 1 at the centre and 0 on the quad's edge, so it fades out toward the rim. 8 triangles. */
export function softStar(raw: KitMesh): KitMesh {
  // the raw piece = 4 triangles = 2 upright quads; group the corners by the plane they lie in (x constant, or z constant)
  const groups = new Map<string, number[][]>();
  for (let t = 0; t + 2 < raw.n; t += 3) {
    const q = [0, 1, 2].map((j) => [raw.p[(t + j) * 3], raw.p[(t + j) * 3 + 1], raw.p[(t + j) * 3 + 2]]);
    const key = q.every((e) => Math.abs(e[0] - q[0][0]) < 1e-5) ? 'x' + q[0][0].toFixed(4) : q.every((e) => Math.abs(e[2] - q[0][2]) < 1e-5) ? 'z' + q[0][2].toFixed(4) : 'o';
    const g = groups.get(key) ?? groups.set(key, []).get(key)!;
    for (const e of q) if (!g.some((f) => Math.hypot(f[0] - e[0], f[1] - e[1], f[2] - e[2]) < 1e-5)) g.push(e);
  }
  const quads: { c: number[]; v: number[][] }[] = [];
  for (const [key, pts] of groups) {
    if (pts.length !== 4) continue;
    const c = [0, 1, 2].map((k) => pts.reduce((m, e) => m + e[k], 0) / 4), ui = key[0] === 'x' ? 2 : 0;
    pts.sort((m, q) => Math.atan2(m[1] - c[1], m[ui] - c[ui]) - Math.atan2(q[1] - c[1], q[ui] - c[ui]));
    quads.push({ c, v: pts });
  }
  const n = quads.length * 4 * 3, p = new Float32Array(n * 3), a = new Float32Array(n), u = new Float32Array(n), v = new Float32Array(n);
  let o = 0;
  const put = (q: number[], al: number, uu: number, vv: number) => { p[o * 3] = q[0]; p[o * 3 + 1] = q[1]; p[o * 3 + 2] = q[2]; a[o] = al; u[o] = uu; v[o] = vv; o++; };
  for (const q of quads) for (let i = 0; i < 4; i++) { put(q.c, 1, 0.5, 0.5); put(q.v[i], 0, i / 4, 0); put(q.v[(i + 1) % 4], 0, (i + 1) / 4, 0); }
  return { n: o, p: p.subarray(0, o * 3), a: a.subarray(0, o), u: u.subarray(0, o), v: v.subarray(0, o) };
}
/** build the soft pieces once the raw ones are loaded (idempotent) */
export function buildSoftKit() {
  if (KIT.ring_flat) { KIT.ring_soft = softRing(KIT.ring_flat); KIT.ring_soft_s = softRing(KIT.ring_flat, 12); } // _s: a 12-segment ring (48 triangles) for small ripples
  if (KIT.star) { const m = softStar(KIT.star); if (m.n) KIT.star_soft = m; }
}

/** the window of U that shows (soft both ends): u0..u1 */
const win = (u: number, u0: number, u1: number, soft: number) => sat((u - u0) / soft + 0.5) * sat((u1 - u) / soft + 0.5);

/** a rigid stamp: world = o + x*A + y*B + z*C (x,y,z in the kit's glTF space). Alpha = a * kit alpha * U window. */
export function kitStamp(s: V2Sink, m: KitMesh, ox: number, oy: number, oz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number, c: RGB, a: number, add: number, u0 = -1, u1 = 2, soft = 0.12) {
  if (a <= 0.01 || !s.room(m.n / 3)) return;
  const P = m.p;
  for (let i = 0; i < m.n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    s.v(ox + x * ax + y * bx + z * cx, oy + x * ay + y * by + z * cy, oz + x * az + y * bz + z * cz, c, a * m.a[i] * win(m.u[i], u0, u1, soft), add);
  }
}

/** a faceted stamp (crystals): each triangle shaded from `dark` to `light` by how much its face looks toward the camera and up */
export function kitFacets(s: V2Sink, cam: V2Cam, m: KitMesh, ox: number, oy: number, oz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number, light: RGB, dark: RGB, a: number, add: number) {
  if (a <= 0.01 || !s.room(m.n / 3)) return;
  const P = m.p;
  for (let t = 0; t < m.n; t += 3) {
    let w0x = 0, w0y = 0, w0z = 0, w1x = 0, w1y = 0, w1z = 0, w2x = 0, w2y = 0, w2z = 0;
    for (let j = 0; j < 3; j++) {
      const i = (t + j) * 3, x = P[i], y = P[i + 1], z = P[i + 2];
      const X = ox + x * ax + y * bx + z * cx, Y = oy + x * ay + y * by + z * cy, Z = oz + x * az + y * bz + z * cz;
      if (j === 0) { w0x = X; w0y = Y; w0z = Z; } else if (j === 1) { w1x = X; w1y = Y; w1z = Z; } else { w2x = X; w2y = Y; w2z = Z; }
    }
    const ux = w1x - w0x, uy = w1y - w0y, uz = w1z - w0z, vx = w2x - w0x, vy = w2y - w0y, vz = w2z - w0z;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const k = Math.abs(-(nx * cam.fx + ny * cam.fy + nz * cam.fz)) * 0.6 + Math.max(0, ny) * 0.4, c = k > 0.55 ? light : dark;
    const aa = a * (0.55 + 0.45 * k);
    s.v(w0x, w0y, w0z, c, aa * m.a[t], add); s.v(w1x, w1y, w1z, c, aa * m.a[t + 1], add); s.v(w2x, w2y, w2z, c, aa * m.a[t + 2], add);
  }
}

/** a kit slash arc bent onto a Prismatic Slash: the kit's U runs along the arc and is mapped to the sim's cone (face +- half), its
 *  centre line (r = 1) to radius R, its width (0.35 m at the middle) to `w`, its height drifting y0 -> y1 along the cut. The U window
 *  tail..head is the part of the arc shown (the sweep). */
export function kitArc(s: V2Sink, m: KitMesh, x: number, z: number, face: number, half: number, dir: number, R: number, y0: number, y1: number, w: number,
  tail: number, head: number, c: RGB, a: number, add: number) {
  if (a <= 0.01 || head <= tail || !s.room(m.n / 3)) return;
  const P = m.p, k = w / 0.35;
  for (let i = 0; i < m.n; i++) {
    const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], u = m.u[i];
    const r = R + (Math.hypot(px, pz) - 1) * k, th = face + dir * (-half + 2 * half * u);
    s.v(x + Math.cos(th) * r, y0 + (y1 - y0) * u + py * k, z + Math.sin(th) * r, c, a * m.a[i] * win(u, tail, head, 0.08), add);
  }
}
