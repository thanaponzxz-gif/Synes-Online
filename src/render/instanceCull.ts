// Owner 2026-12-04 "แลค และเล่นจบด่าน1เครื่องร้อน" (docs/qa/perf-stage1/README.md, set A3). The forest is one InstancedMesh per
// model part holding every copy on the stage, so its bounding sphere covers the whole stage and three.js can never leave it out:
// the whole forest (~575k triangles on Low) was drawn every frame. Here each mesh keeps a copy of all its instances and draws only
// the ones in view (plus a margin), and shadow casters also when they are inside the sun's shadow box (their shadow can fall into
// view). Same meshes, same draw calls, same per-instance data (matrix + colour; the forest shaders read nothing else per instance).
// The GPU buffers are rewritten only when the set of kept instances changes.
import { Frustum, Matrix4, Sphere, type Camera, type InstancedMesh } from 'three';

interface Entry {
  im: InstancedMesh; all: Float32Array; allColor: Float32Array | null;
  /** per instance: centre x, y, z and radius of its bounding sphere in world space */
  spheres: Float32Array; kept: Int32Array; n: number;
}

export class InstanceCuller {
  private list: Entry[] = [];
  private margin: number;
  private fr = new Frustum(); private sfr = new Frustum(); private m = new Matrix4(); private s = new Sphere(); private tmp = new Matrix4();
  /** `margin`: metres beyond each instance's bounding sphere that still count as in view (wind sway, the near-fade edge) */
  constructor(meshes: Iterable<InstancedMesh>, margin = 2) {
    this.margin = margin;
    for (const im of meshes) {
      const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const gs = g.boundingSphere!, n = im.count, spheres = new Float32Array(n * 4), world = im.matrixWorld;
      im.updateMatrixWorld(true);
      for (let i = 0; i < n; i++) {
        this.tmp.fromArray(im.instanceMatrix.array, i * 16).premultiply(world);
        this.s.copy(gs).applyMatrix4(this.tmp);
        spheres.set([this.s.center.x, this.s.center.y, this.s.center.z, this.s.radius], i * 4);
      }
      this.list.push({ im, all: Float32Array.from(im.instanceMatrix.array.subarray(0, n * 16)), allColor: im.instanceColor ? Float32Array.from(im.instanceColor.array.subarray(0, n * 3)) : null,
        spheres, kept: new Int32Array(n).fill(-1), n: -1 });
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
  }
  /** after the camera moved this frame. `shadow` = the sun's shadow camera when shadows are drawn, else null. True = some mesh changed. */
  update(camera: Camera, shadow: Camera | null): boolean {
    camera.updateMatrixWorld();
    this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (shadow) { shadow.updateMatrixWorld(); this.sfr.setFromProjectionMatrix(this.m.multiplyMatrices(shadow.projectionMatrix, shadow.matrixWorldInverse)); }
    let changed = false;
    for (const e of this.list) {
      const { im, spheres, kept } = e, total = spheres.length / 4, caster = !!shadow && im.castShadow;
      let n = 0, same = true;
      for (let i = 0; i < total; i++) {
        const o = i * 4; this.s.center.set(spheres[o], spheres[o + 1], spheres[o + 2]);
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
