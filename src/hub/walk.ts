// DES-050 §2 / §7: walking in the town. Picture only: no sim step, no input log, nothing sent. The stick (or keys) moves the hero at
// the town's speed (the camp: 4 m/s) inside its walk area; the level's own collision circles (copied from the town level's obstacles,
// never written back) stop it like they do in the run. Pure functions (no DOM, no three.js), tested in tests/hub.test.ts.
import { AXIS } from '../../shared/sim/input.ts';
import type { Point, TownDef } from './route.ts';

export interface Circle { x: number; z: number; r: number }
export interface Disc { x: number; z: number; r: number }

/** the obstacles whose circle reaches into the town's walk area (a copy: the level data is never changed) */
export function townColliders(obstacles: readonly { x: number; z: number; r: number }[], area: Disc): Circle[] {
  return obstacles.filter((o) => Math.hypot(o.x - area.x, o.z - area.z) - o.r < area.r).map((o) => ({ x: o.x, z: o.z, r: o.r }));
}

export interface WalkOut {
  x: number; z: number;
  /** facing (unit), kept when the hero stands */
  fx: number; fz: number;
  /** the hero pushed against the town's edge this step (the "choose a warp" note) */
  edge: boolean;
}

/** one walk step: stick (mx, mz in -AXIS..AXIS, already turned with the camera) for dt seconds, `pr` = the hero's radius */
export function walkStep(x: number, z: number, fx: number, fz: number, mx: number, mz: number, dt: number, cols: readonly Circle[], pr: number, area: Disc, speed: number): WalkOut {
  let ix = mx / AXIS, iz = mz / AXIS;
  const m = Math.hypot(ix, iz);
  if (m < 0.08) return { x, z, fx, fz, edge: false }; // the stick's dead zone: stand
  if (m > 1) { ix /= m; iz /= m; }
  const step = speed * Math.min(1, dt);
  let nx = x + ix * step, nz = z + iz * step;
  for (let k = 0; k < 2; k++) for (const c of cols) { // push out of each circle (twice: two circles side by side)
    const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), min = c.r + pr;
    if (d >= min) continue;
    if (d < 1e-6) { nx = c.x + min; continue; }
    nx = c.x + (dx / d) * min; nz = c.z + (dz / d) * min;
  }
  const lim = Math.max(0, area.r - pr), ex = nx - area.x, ez = nz - area.z, de = Math.hypot(ex, ez);
  let edge = false;
  if (de > lim) { nx = area.x + (ex / de) * lim; nz = area.z + (ez / de) * lim; edge = true; }
  const n = Math.hypot(ix, iz) || 1;
  return { x: nx, z: nz, fx: ix / n, fz: iz / n, edge };
}

/** DES-050 §4: when a warp's card may open. Stepping within `enterR` of a frame opens it once; after "ยกเลิก" that frame stays shut
 *  until the hero has been farther than `rearmR` from it, so a card never pops up again and again while the hero stands there. */
export class GateTrigger {
  private armed: boolean[];
  private gates: readonly Point[]; private enterR: number; private rearmR: number;
  constructor(gates: readonly Point[], enterR: number, rearmR: number) {
    this.gates = gates; this.enterR = enterR; this.rearmR = rearmR;
    this.armed = gates.map(() => true);
  }
  /** the index of the frame whose card opens now, or -1. Call once per walk step. */
  check(x: number, z: number): number {
    let hit = -1;
    this.gates.forEach((g, i) => {
      const d = Math.hypot(x - g.x, z - g.z);
      if (!this.armed[i]) { if (d > this.rearmR) this.armed[i] = true; return; }
      if (hit < 0 && d <= this.enterR) hit = i;
    });
    if (hit >= 0) this.armed[hit] = false;
    return hit;
  }
  /** the hero arrives (spawn / back from a run): every frame the hero does not stand in is open */
  reset(x: number, z: number) { this.gates.forEach((g, i) => { this.armed[i] = Math.hypot(x - g.x, z - g.z) > this.rearmR; }); }
  isArmed(i: number) { return this.armed[i]; }
}

/** DES-050 §5: the hero is close enough to the town's supply point for its "กระเป๋า / ร้าน" button */
export const nearShop = (town: TownDef, x: number, z: number) => !!town.shop && Math.hypot(x - town.shop.x, z - town.shop.z) <= town.shop.r;
