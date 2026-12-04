// Owner 2026-12-04 "แลค และเล่นจบด่าน1เครื่องร้อน" (docs/qa/perf-stage1/README.md, set A3). The forest is one InstancedMesh per
// model part holding every copy on the stage, so its bounding sphere covers the whole stage and three.js can never leave it out:
// the whole forest (~575k triangles on Low) was drawn every frame. Here each mesh keeps a copy of all its instances and draws only
// the ones in view (plus a margin), and shadow casters also when they are inside the sun's shadow box (their shadow can fall into
// view). Same meshes, same draw calls, same per-instance data (matrix + colour; the forest shaders read nothing else per instance).
// The GPU buffers are rewritten only when the set of kept instances changes.
// Wide camera plan step 2 (docs/team/2026-12-05-wide-camera-plan.md): optional per-mesh distance rules (`CullRule`), measured from
// the eye to each instance's base point:
//   - `far`: the model is left out past this distance (a far card can stand in for it, impostor.ts)
//   - `thin`: small plants thin out with distance; which ones stay is a fixed per-instance hash, so nothing flickers as the camera moves
//   - `nearGone`: an instance whose whole sphere sits inside the near fade (every fragment dithered away) is left out: nothing visible changes
//   - `near`: only instances at least this far are kept (the far cards themselves)
// The kept set is worked out again only when the camera (or the sun's shadow box, or the near fade) has moved enough to matter:
// the 2 m margin covers the 0.5 m step.
import { Frustum, Matrix4, Sphere, Vector3, Quaternion, type Camera, type InstancedMesh } from 'three';

export interface CullRule {
  /** keep the model only up to this distance from the eye (m) */
  far?: number;
  /** keep only instances at least this far from the eye (m) */
  near?: number;
  /** thin with distance from the eye: all kept up to d0, a share f1 at d1, none past d2 (linear between) */
  thin?: readonly [d0: number, d1: number, f1: number, d2: number];
  /** leave out instances that sit wholly inside the near fade (needs the plain near fade: no per-instance `aSolid`) */
  nearGone?: boolean;
}

interface Entry {
  im: InstancedMesh; all: Float32Array; allColor: Float32Array | null;
  /** per instance: centre x, y, z and radius of its bounding sphere in world space */
  spheres: Float32Array;
  /** per instance: base point x, y, z (the instance's origin in world space) and a fixed hash in [0, 1) */
  base: Float32Array;
  kept: Int32Array; n: number; rule: CullRule | null;
}

/** a fixed hash in [0, 1) of a place on the ground: the same plant stays or goes at the same distance on every load and every frame */
export function placeHash(x: number, z: number): number {
  let h = Math.imul(Math.round(x * 64) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 64) | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** share of plants kept at distance d under a `thin` rule */
export function thinShare(t: NonNullable<CullRule['thin']>, d: number): number {
  const [d0, d1, f1, d2] = t;
  if (d <= d0) return 1;
  if (d >= d2) return 0;
  return d <= d1 ? 1 + ((f1 - 1) * (d - d0)) / Math.max(1e-6, d1 - d0) : f1 * (1 - (d - d1) / Math.max(1e-6, d2 - d1));
}

/** how far the camera may move (m) / turn (1 - cos) before the kept set is worked out again; the 2 m margin covers it */
const STEP = 0.5, TURN = 1 - Math.cos((1.5 * Math.PI) / 180);

export class InstanceCuller {
  private list: Entry[] = [];
  private margin: number;
  private fr = new Frustum(); private sfr = new Frustum(); private m = new Matrix4(); private s = new Sphere(); private tmp = new Matrix4();
  private lastPos = new Vector3(Infinity, 0, 0); private lastQ = new Quaternion(); private lastProj = new Float32Array(16);
  private lastSun = new Vector3(Infinity, 0, 0); private lastFade = -1; private lastShadow = false;
  /** `margin`: metres beyond each instance's bounding sphere that still count as in view (wind sway, the near-fade edge).
   *  `rule`: optional distance rule per mesh (null = view only, as before) */
  constructor(meshes: Iterable<InstancedMesh>, margin = 2, rule: (im: InstancedMesh) => CullRule | null = () => null) {
    this.margin = margin;
    const p = new Vector3();
    for (const im of meshes) {
      const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const gs = g.boundingSphere!, n = im.count, spheres = new Float32Array(n * 4), base = new Float32Array(n * 4), world = im.matrixWorld;
      im.updateMatrixWorld(true);
      for (let i = 0; i < n; i++) {
        this.tmp.fromArray(im.instanceMatrix.array, i * 16).premultiply(world);
        this.s.copy(gs).applyMatrix4(this.tmp);
        spheres.set([this.s.center.x, this.s.center.y, this.s.center.z, this.s.radius], i * 4);
        p.setFromMatrixPosition(this.tmp); base.set([p.x, p.y, p.z, placeHash(p.x, p.z)], i * 4);
      }
      this.list.push({ im, all: Float32Array.from(im.instanceMatrix.array.subarray(0, n * 16)), allColor: im.instanceColor ? Float32Array.from(im.instanceColor.array.subarray(0, n * 3)) : null,
        spheres, base, kept: new Int32Array(n).fill(-1), n: -1, rule: rule(im) });
    }
  }
  /** every instance back in place (for a one-off render from another camera, the HUD portrait); the next update culls again */
  showAll() {
    for (const e of this.list) {
      const { im } = e, total = e.spheres.length / 4;
      (im.instanceMatrix.array as Float32Array).set(e.all); if (im.instanceColor && e.allColor) (im.instanceColor.array as Float32Array).set(e.allColor);
      im.count = total; im.visible = total > 0; e.n = -1;
      im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) { im.instanceColor.clearUpdateRanges(); im.instanceColor.needsUpdate = true; }
    }
    this.lastPos.set(Infinity, 0, 0);
  }
  /** has the camera (or the shadow box / near fade) moved enough since the last worked-out set? Remembers the new pose when it has */
  private moved(camera: Camera, shadow: Camera | null, nearFade: number): boolean {
    const P = camera.projectionMatrix.elements, cp = camera.position;
    let proj = false; for (let i = 0; i < 16; i++) if (Math.abs(P[i] - this.lastProj[i]) > 1e-5) { proj = true; break; }
    const q = camera.quaternion, dq = Math.abs(q.x * this.lastQ.x + q.y * this.lastQ.y + q.z * this.lastQ.z + q.w * this.lastQ.w);
    const sp = shadow?.position;
    const moved = proj || cp.distanceToSquared(this.lastPos) > STEP * STEP || 1 - dq * dq > TURN * 0.5 || !!shadow !== this.lastShadow
      || (!!sp && sp.distanceToSquared(this.lastSun) > STEP * STEP) || Math.abs(nearFade - this.lastFade) > STEP;
    if (!moved) return false;
    this.lastPos.copy(cp); this.lastQ.copy(q); this.lastProj.set(P); this.lastShadow = !!shadow; if (sp) this.lastSun.copy(sp); this.lastFade = nearFade;
    return true;
  }
  /** after the camera moved this frame. `shadow` = the sun's shadow camera when shadows are drawn, else null. `nearFade` = the near
   *  fade's distance (View.nearFadeU), for `nearGone` rules. True = some mesh changed. */
  update(camera: Camera, shadow: Camera | null, nearFade = 0): boolean {
    camera.updateMatrixWorld();
    if (shadow) shadow.updateMatrixWorld();
    if (!this.moved(camera, shadow, nearFade)) return false;
    this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (shadow) this.sfr.setFromProjectionMatrix(this.m.multiplyMatrices(shadow.projectionMatrix, shadow.matrixWorldInverse));
    const ex = camera.position.x, ey = camera.position.y, ez = camera.position.z;
    let changed = false;
    for (const e of this.list) {
      const { im, spheres, kept, base, rule } = e, total = spheres.length / 4, caster = !!shadow && im.castShadow;
      const far = rule?.far ?? Infinity, near = rule?.near ?? 0, thin = rule?.thin, gone = !!rule?.nearGone && nearFade > 0;
      let n = 0, same = true;
      for (let i = 0; i < total; i++) {
        const o = i * 4; this.s.center.set(spheres[o], spheres[o + 1], spheres[o + 2]);
        if (rule) {
          const bx = base[o] - ex, by = base[o + 1] - ey, bz = base[o + 2] - ez, d = Math.sqrt(bx * bx + by * by + bz * bz);
          if (d > far || d < near) continue;
          if (thin && base[o + 3] >= thinShare(thin, d)) continue;
          // wholly inside the near fade: its farthest point is still closer than the fade's start (+0.5 m for the wind sway).
          // Not while it casts a real shadow: the shadow pass draws it without the fade.
          if (gone && !caster) { const sx = spheres[o] - ex, sy = spheres[o + 1] - ey, sz = spheres[o + 2] - ez; if (Math.sqrt(sx * sx + sy * sy + sz * sz) + spheres[o + 3] + 0.5 < nearFade) continue; }
        }
        this.s.radius = spheres[o + 3] + this.margin;
        let keep = this.fr.intersectsSphere(this.s);
        if (!keep && caster) { this.s.radius = spheres[o + 3]; keep = this.sfr.intersectsSphere(this.s); }
        if (!keep) continue;
        if (same && kept[n] !== i) same = false;
        kept[n++] = i;
      }
      if (same && n === e.n) continue;
      e.n = n; changed = true;
      const mat = im.instanceMatrix.array as Float32Array, col = im.instanceColor?.array as Float32Array | undefined;
      for (let j = 0; j < n; j++) { const i = kept[j]; mat.set(e.all.subarray(i * 16, i * 16 + 16), j * 16); if (col && e.allColor) col.set(e.allColor.subarray(i * 3, i * 3 + 3), j * 3); }
      im.count = n; im.visible = n > 0;
      im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) { im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true; }
    }
    return changed;
  }
}
