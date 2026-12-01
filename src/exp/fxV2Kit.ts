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
} as const;
export type KitName = keyof typeof KIT_FILES;
/** loaded meshes; rune_ring also has its 8 children as rune_ring_0..7 */
export const KIT: Partial<Record<string, KitMesh>> = {};
export const kitReady = () => Object.keys(KIT).length > 0;
/** `&fxkit=0` / the lab's switch: draw the geometric fallbacks even when the kit is loaded (before / after of the kit itself) */
export const KIT_STATE = { on: true };
/** a loaded kit mesh, or undefined (not loaded / switched off) */
export const kit = (name: string): KitMesh | undefined => (KIT_STATE.on ? KIT[name] : undefined);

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
