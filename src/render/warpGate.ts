// The warp gate (owner 2026-12-07; flow src/stageWarp.ts) in DES-050 §4's language (team A, owner-approved) with team A's review
// 2026-12-08 §2: an open upright frame 1.4 m wide and 2.2 m tall, its middle see-through (the hero stays visible in it), its foot out of
// the way, rising in WARP_RISE_S and turning to the camera about the vertical; NO ring on the ground, no filled or flashing circle, no
// solid light panel, not enlarged for the camera. Two slim posts and a round top, one solid colour per destination (as the hub's warps:
// lumen = the meadow / the way back, violet = the frost lake, gold = the wind-leaf forest); the destination's sign and name are the
// page's label above it (main.ts #warp-label), so colour is never the only cue.
// Budget (DES-050: every warp + its label together <= 2 draw calls / 2,000 tris): ONE mesh per gate (posts + top merged, ~420 tris),
// the label is DOM (0 calls). For several gates (the hub) `warpFrameGeometry()` is the shape to instance (one InstancedMesh with
// instanceColor = 1 call for all). Never the reserved warning orange #FF7A1A / red #FF3355. Unlit, no fog; no asset file.
// No collision (the sim never sees it).
import { BufferAttribute, BufferGeometry, CylinderGeometry, Mesh, MeshBasicMaterial, TorusGeometry, type Camera, type Object3D } from 'three';
import { WARP_RISE_S } from '../stageWarp.ts';

export const WARP_COLOURS = { lumen: 0x5cf2e6, violet: 0xa78bfa, gold: 0xffc857 } as const;
export type WarpColour = keyof typeof WARP_COLOURS;
/** the frame's size (m): width, height, tube radius */
export const WARP_FRAME = { w: 1.4, h: 2.2, tube: 0.08 } as const;

/** the frame as one geometry (two posts + the round top), its foot at y = 0, facing +z: one draw call however it is used */
export function warpFrameGeometry(): BufferGeometry {
  const { w: W, h: H, tube: T } = WARP_FRAME, postH = H - W / 2;
  const parts: BufferGeometry[] = [];
  for (const sx of [-W / 2, W / 2]) { const c = new CylinderGeometry(T, T, postH, 8, 1, true); c.translate(sx, postH / 2, 0); parts.push(c); }
  const top = new TorusGeometry(W / 2, T, 8, 24, Math.PI); top.translate(0, postH, 0); parts.push(top);
  // merged by hand (no BufferGeometryUtils import: positions + indices only, the material is unlit)
  let nv = 0, ni = 0; for (const g of parts) { nv += g.attributes.position.count; ni += g.index!.count; }
  const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let v = 0, i = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array as Float32Array, v * 3);
    const src = g.index!.array; for (let k = 0; k < src.length; k++) idx[i + k] = src[k] + v;
    v += g.attributes.position.count; i += src.length; g.dispose();
  }
  const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(pos, 3)); out.setIndex(new BufferAttribute(idx, 1));
  return out;
}

export class WarpGate {
  readonly frame: Mesh;
  readonly x: number; readonly z: number;
  private t = 0; private flare = 0;
  constructor(parent: Object3D, x: number, z: number, colour: WarpColour) {
    this.x = x; this.z = z;
    this.frame = new Mesh(warpFrameGeometry(), new MeshBasicMaterial({ color: WARP_COLOURS[colour], fog: false, toneMapped: false, transparent: true }));
    this.frame.name = 'warp-gate'; this.frame.position.set(x, 0, z); this.frame.renderOrder = 6; this.frame.frustumCulled = false;
    this.frame.scale.set(1, 1e-3, 1);
    parent.add(this.frame);
  }
  /** fully risen: it may take the hero */
  get ready(): boolean { return this.t >= WARP_RISE_S; }
  /** the top of the frame (world y), for the label above it */
  get topY(): number { return WARP_FRAME.h * this.frame.scale.y; }
  /** the hero goes through: the frame brightens (the travel follows) */
  enter() { this.flare = 1e-6; }
  update(dt: number, camera: Camera) {
    this.t += dt;
    const k = Math.min(1, this.t / WARP_RISE_S), e = 1 - (1 - k) * (1 - k);
    this.frame.scale.set(1, Math.max(1e-3, e), 1); // grows up out of the ground
    this.frame.rotation.y = Math.atan2(camera.position.x - this.x, camera.position.z - this.z);
    if (this.flare > 0) this.flare = Math.min(1, this.flare + dt / 0.5);
    (this.frame.material as MeshBasicMaterial).opacity = Math.min(1, 0.88 + 0.12 * Math.sin(this.t * 3) + this.flare);
  }
  dispose() { this.frame.removeFromParent(); this.frame.geometry.dispose(); (this.frame.material as MeshBasicMaterial).dispose(); }
}
