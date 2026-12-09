// Target ring (owner 2026-12-04: "มอนที่เราตีมีวงแดงหันมาทางเรา" with a reference shot; owner picked GOLD so red / orange stay the
// attack-warning colours, docs/team/2026-12-04-target-ring-color-study.md). A thin open gold ring on the ground under the enemy the next
// basic attack will land on, with a chevron at its gap pointing at the player. Picture only: it reads World (aimTargetId) and never
// writes. Told apart from a warning by design: a warning is a FILLED area that pulses faster and fills from the middle (a countdown);
// this is an empty thin line that only breathes slowly, drawn UNDER the warnings (renderOrder 9 vs 10). One mesh, one draw call.
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, type Object3D } from 'three';

export const TARGET_RING = {
  color: 0xffc857, // palette gold (the ✦ "punish now" colour), never #FF7A1A / #FF3355
  opacity: 0.92,
  /** ring radius = enemy radius × k + pad (m) */
  k: 1.25, pad: 0.15,
  /** line width (m), the gap half-angle (rad) where the chevron sits, chevron length / half-width (m) */
  width: 0.07, gapHalf: 0.32, chevLen: 0.34, chevHalf: 0.22,
  /** after the last hit the ring stays this long on that enemy when nothing is aimed at (s) */
  linger: 1.5,
  /** seconds to slide to a new target; fade in / out speed (per s); slow breath (Hz, ± scale) */
  move: 0.12, fade: 7, breathHz: 1.2, breathAmp: 0.05,
  y: 0.05,
} as const;

/** which enemy gets the ring (pure): the aimed one, else the last one hit while it lingers, else none */
export function ringTarget(aimId: number, lastHitId: number, sinceHitS: number, linger: number = TARGET_RING.linger): number {
  if (aimId) return aimId;
  return lastHitId && sinceHitS <= linger ? lastHitId : 0;
}

/** the ring's enemy for a world: on a skill-aim ruleset (DES-040 §3) the sim's own skill lock, so the ring is exactly where skills
 *  1-3 and the ult will go (same rule: the aimed enemy, else the last one hit for 1.5 s, counted in sim ticks); elsewhere the
 *  picture rule above with the view's last hit */
export function ringFor(w: { aimTargetId?: () => number; skillAim?: boolean; skillTargetId?: () => number }, lastHitId: number, sinceHitS: number): number {
  if (w.skillAim && w.skillTargetId) return w.skillTargetId();
  return ringTarget(w.aimTargetId?.() ?? 0, lastHitId, sinceHitS);
}

/** an open ring (gap centred on local +Z) plus a chevron outside the gap pointing at +Z, flat on the ground, for one radius */
export function ringGeometry(radius: number, R: { width: number; gapHalf: number; chevLen: number; chevHalf: number } = TARGET_RING): BufferGeometry {
  const pos: number[] = [], seg = 56, w = R.width / 2, a0 = R.gapHalf, a1 = Math.PI * 2 - R.gapHalf;
  // angle measured from +Z toward +X
  const p = (a: number, r: number): [number, number, number] => [Math.sin(a) * r, 0, Math.cos(a) * r];
  for (let i = 0; i < seg; i++) {
    const t0 = a0 + ((a1 - a0) * i) / seg, t1 = a0 + ((a1 - a0) * (i + 1)) / seg;
    const A = p(t0, radius - w), B = p(t0, radius + w), C = p(t1, radius + w), D = p(t1, radius - w);
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
  }
  // chevron: a filled "V" (two quads) just outside the ring, tip toward +Z (the player)
  const z0 = radius + 0.06, tip = z0 + R.chevLen, h = R.chevHalf, t = R.width;
  const quad = (x0: number, za: number, x1: number, zb: number) => { // a thick segment from (x0,za) to (x1,zb)
    const dx = x1 - x0, dz = zb - za, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * t * 0.6, nz = (dx / l) * t * 0.6;
    const A: [number, number, number] = [x0 - nx, 0, za - nz], B: [number, number, number] = [x0 + nx, 0, za + nz];
    const C: [number, number, number] = [x1 + nx, 0, zb + nz], D: [number, number, number] = [x1 - nx, 0, zb - nz];
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
  };
  quad(-h, z0, 0, tip); quad(h, z0, 0, tip);
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  return g;
}

interface Placed { x: number; z: number; r: number }

/** the ring object: call update() once a frame after the actors are placed */
export class TargetRing {
  readonly mesh: Mesh;
  private mat: MeshBasicMaterial;
  private geos = new Map<number, BufferGeometry>();
  /** forest-ref-A2 (forestRef.ts FR_RINGS.target): opacity and line width (m) put in by the view each frame; null = the values above */
  private fr: { opacity: number; width: number } | null = null; private builtW: number = TARGET_RING.width;
  private id = 0; private alpha = 0; private t = 0;
  private x = 0; private z = 0; private r = 0; private yaw = 0;
  constructor() {
    this.mat = new MeshBasicMaterial({ color: TARGET_RING.color, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    this.mesh = new Mesh(ringGeometry(1), this.mat);
    this.mesh.renderOrder = 9; // under the warnings (10) and the player (11-13): a warning always draws over it
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'target-ring';
  }
  /** forest-ref-A2: gold #FFC857 at `opacity`, `widthM` wide (2 CSS px); null = back to the default look. A new width rebuilds the cached rings. */
  setLook(fr: { opacity: number; width: number } | null) {
    const w = fr?.width ?? TARGET_RING.width;
    this.fr = fr;
    if (Math.abs(w - this.builtW) > 0.002) { for (const g of this.geos.values()) g.dispose(); this.geos.clear(); this.r = 0; this.builtW = w; } // a new width rebuilds the cached rings
  }
  private geo(r: number) {
    const key = Math.round(r * 100) / 100;
    let g = this.geos.get(key); if (!g) { g = ringGeometry(key, this.fr ? { ...TARGET_RING, width: this.builtW } : TARGET_RING); this.geos.set(key, g); }
    return g;
  }
  /** `id` = the enemy to mark (0 = none); `at` = its drawn position and body radius; (px, pz) = the player's drawn position */
  update(id: number, at: Placed | null, px: number, pz: number, dt: number, parent: Object3D) {
    if (this.mesh.parent !== parent) parent.add(this.mesh);
    this.t += dt;
    const want = id && at ? 1 : 0;
    if (want && at) {
      const r = at.r * TARGET_RING.k + TARGET_RING.pad;
      if (this.id !== id || this.alpha <= 0.01) {
        if (this.alpha <= 0.01) { this.x = at.x; this.z = at.z; } // appears in place; a switch slides from the old target
        if (Math.abs(r - this.r) > 1e-3) { this.r = r; this.mesh.geometry = this.geo(r); }
        this.id = id;
      }
      const k = Math.min(1, dt / TARGET_RING.move);
      this.x += (at.x - this.x) * k; this.z += (at.z - this.z) * k;
      const face = Math.atan2(px - this.x, pz - this.z); // local +Z (the gap and chevron) turns to the player
      let d = face - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 12);
    }
    this.alpha += ((want ? 1 : 0) - this.alpha) * Math.min(1, dt * TARGET_RING.fade);
    const on = this.alpha > 0.02;
    this.mesh.visible = on;
    if (!on) { this.id = 0; return; }
    const s = 1 + Math.sin(this.t * Math.PI * 2 * TARGET_RING.breathHz) * TARGET_RING.breathAmp;
    this.mesh.position.set(this.x, TARGET_RING.y, this.z); this.mesh.rotation.set(0, this.yaw, 0); this.mesh.scale.set(s, 1, s);
    this.mat.opacity = (this.fr ? this.fr.opacity : TARGET_RING.opacity) * this.alpha;
  }
  dispose() { this.mesh.removeFromParent(); for (const g of this.geos.values()) g.dispose(); this.mat.dispose(); }
}
