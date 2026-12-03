// Owner 2026-12-04 "แลค และเล่นจบด่าน1เครื่องร้อน" (docs/qa/perf-stage1/README.md, set A2). The library monsters are skinned meshes
// that are never frustum-culled (their bind-pose bounds do not follow the animation, monlib.ts), so every monster of the stage was
// drawn, skinned and animated every frame wherever it stood: in the boss fight about half the triangles and draw calls of a frame.
// Here a monster whose sphere (its model size + a margin) is outside the camera's view is hidden; its clip choices still follow the
// states every frame, only the mixer (the pose) waits and catches up with the whole time when it is drawn again (monlib.ts), so
// the pose it comes back with is the one it would have had. The margin keeps a limb or a shadow just past the screen edge drawn.
import { Frustum, Matrix4, Sphere, type Camera, type Vector3 } from 'three';

/** metres beyond the model's own bounding sphere that still count as "in view" */
export const PUPPET_MARGIN = 3;

export interface PuppetView {
  a: { alive: boolean; state: string; x: number; z: number; r: number };
  root: { position: Vector3 };
  flash: number; deathT: number;
  lib?: { model: { visible: boolean }; extent: number; update(alive: boolean, st: string, flash: number, dt: number, animate?: boolean): void; catchUp?(): void };
}

export class PuppetCuller {
  private fr = new Frustum(); private m = new Matrix4(); private s = new Sphere();
  /** after the camera moved this frame, before the scene is drawn */
  update(views: Iterable<PuppetView>, camera: Camera, dt: number) {
    camera.updateMatrixWorld();
    this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const v of views) {
      const lib = v.lib;
      if (!lib || !(v.a.alive || v.deathT < 0.9)) continue; // the same puppets the view animated before
      const p = v.root.position, e = lib.extent;
      this.s.center.set(p.x, p.y + e * 0.5, p.z); this.s.radius = e * 0.9 + PUPPET_MARGIN; // a box of max side e fits in 0.87 e
      const on = this.fr.intersectsSphere(this.s);
      lib.model.visible = on;
      lib.update(v.a.alive, v.a.state, v.flash, dt, on);
    }
  }
  /** every puppet drawn, posed as if never hidden: for a one-off render from another camera (the HUD portrait). The next update
   *  hides the off-screen ones again. */
  showAll(views: Iterable<PuppetView>) {
    for (const v of views) { const lib = v.lib; if (!lib || !(v.a.alive || v.deathT < 0.9)) continue; lib.catchUp?.(); lib.model.visible = true; }
  }
}
