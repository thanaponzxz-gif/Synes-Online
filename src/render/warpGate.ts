// The post-boss warp gate (owner 2026-12-07; flow src/stageWarp.ts) in the town warps' language (team A hub review 2026-12-09 A7, applying
// DES-050 §4 to the post-boss warp; the town's own frames are lane/camp-hub src/hub/hubGates.ts): an upright open arch 1.4 m wide and
// 2.2 m tall: two posts in a darker shade of the destination's colour, the round top and a thin inner line in the colour itself, the
// destination's sign as a flat shape above the arch (snowflake = the frost lake, leaf = the wind-leaf forest, tent = the way back at the
// end of the demo route: colour is never the only cue), and a faint veil inside the opening (additive, alpha 0.20 at the foot, nearly
// clear at the top; A3) that the hero stays visible through. NO ring or fill on the ground, nothing pulses or flashes, no light, no pass.
// The frame fades to alpha 0.30 while it stands between the camera and the hero (A3). It rises in WARP_RISE_S and turns to the camera.
// Palette lumen #5CF2E6 / violet #A78BFA / gold #FFC857 only; the posts keep the hue (gold stays clear of the reserved orange band,
// as hubGates.postShade). Never the warning #FF7A1A / #FF3355. The name is the page's tag above it (main.ts #warp-label).
// Budget (DES-050: warps + labels <= 2 draw calls / 2,000 tris): the frame + sign = ONE mesh (vertex colours), the veil ONE more.
// No collision (the sim never sees it).
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry,
  SRGBColorSpace, TorusGeometry, Vector3, type Camera, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WARP_RISE_S } from '../stageWarp.ts';

export const WARP_COLOURS = { lumen: 0x5cf2e6, violet: 0xa78bfa, gold: 0xffc857 } as const;
export type WarpColour = keyof typeof WARP_COLOURS;
export type WarpSign = 'snow' | 'leaf' | 'camp';
/** the arch (m): outer width, height, post radius; the sign's centre height; the tag's anchor height (over the sign, as the town's) */
export const WARP_FRAME = { w: 1.4, h: 2.2, post: 0.07, signY: 2.2 + 0.32, tagY: 2.2 + 0.7 } as const;

/** the posts' darker shade: the same hue in sRGB, less saturation and lightness (hubGates.postShade: gold stays clear of the orange band) */
export function postShade(c: Color): Color {
  const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl, SRGBColorSpace);
  return new Color().setHSL(hsl.h, hsl.s * 0.55, hsl.l * 0.55, SRGBColorSpace);
}
/** a geometry's vertices coloured `c` with alpha `a`, non-indexed, position + color only (so they all merge) */
function paint(g: BufferGeometry, c: Color, a = 1): BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose();
  for (const k of Object.keys(n.attributes)) if (k !== 'position') n.deleteAttribute(k);
  const cnt = n.getAttribute('position').count, col = new Float32Array(cnt * 4);
  for (let i = 0; i < cnt; i++) col.set([c.r, c.g, c.b, a], i * 4);
  n.setAttribute('color', new BufferAttribute(col, 4));
  return n;
}
/** the destination's sign: a flat shape ~0.55 m, centred on (0, 0), facing +z (the town's snowflake / leaf; a tent for the way back) */
function signShapes(sign: WarpSign): BufferGeometry[] {
  if (sign === 'leaf') {
    const s = new Shape(); s.moveTo(0, -0.26); s.quadraticCurveTo(0.24, -0.06, 0, 0.28); s.quadraticCurveTo(-0.24, -0.06, 0, -0.26);
    const stem = new Shape(); stem.moveTo(-0.015, -0.34); stem.lineTo(0.015, -0.34); stem.lineTo(0.015, -0.2); stem.lineTo(-0.015, -0.2);
    return [new ShapeGeometry(s, 6), new ShapeGeometry(stem)];
  }
  if (sign === 'snow') {
    const out: BufferGeometry[] = [];
    const bar = (len: number, w: number, ang: number, ox = 0, oy = 0) => {
      const c = Math.cos(ang), s = Math.sin(ang), px = -s * w / 2, py = c * w / 2, sh = new Shape();
      sh.moveTo(ox + px, oy + py); sh.lineTo(ox + c * len + px, oy + s * len + py); sh.lineTo(ox + c * len - px, oy + s * len - py); sh.lineTo(ox - px, oy - py);
      return new ShapeGeometry(sh);
    };
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 2, tx = Math.cos(a) * 0.17, ty = Math.sin(a) * 0.17;
      out.push(bar(0.27, 0.045, a), bar(0.09, 0.03, a + 0.7, tx, ty), bar(0.09, 0.03, a - 0.7, tx, ty));
    }
    return out;
  }
  // camp: a tent (a triangle with its door cut out as a gap) on a ground line
  const t = new Shape(); t.moveTo(-0.27, -0.2); t.lineTo(0, 0.24); t.lineTo(0.27, -0.2); t.lineTo(0.06, -0.2); t.lineTo(0, -0.06); t.lineTo(-0.06, -0.2); t.lineTo(-0.27, -0.2);
  const g = new Shape(); g.moveTo(-0.32, -0.26); g.lineTo(0.32, -0.26); g.lineTo(0.32, -0.22); g.lineTo(-0.32, -0.22);
  return [new ShapeGeometry(t), new ShapeGeometry(g)];
}

/** one gate's two geometries, local (foot at y = 0, facing +z): the frame + sign (vertex colours) and the veil (vertex alpha) */
export function warpGateGeometry(colour: WarpColour, sign: WarpSign): { frame: BufferGeometry; veil: BufferGeometry } {
  const F = WARP_FRAME, c = new Color(WARP_COLOURS[colour]), dark = postShade(c);
  const ARCH_R = F.w / 2 - F.post, POST_H = F.h - ARCH_R - F.post, parts: BufferGeometry[] = [];
  for (const side of [-1, 1]) { const p = new CylinderGeometry(F.post, F.post * 1.25, POST_H, 6, 1); p.translate(side * ARCH_R, POST_H / 2, 0); parts.push(paint(p, dark)); }
  const arch = new TorusGeometry(ARCH_R, F.post, 6, 16, Math.PI); arch.translate(0, POST_H, 0); parts.push(paint(arch, c));
  for (const side of [-1, 1]) { const l = new CylinderGeometry(0.025, 0.025, POST_H, 4, 1); l.translate(side * (ARCH_R - F.post * 0.9), POST_H / 2, 0.02); parts.push(paint(l, c)); }
  for (const g of signShapes(sign)) { g.translate(0, F.signY, 0); parts.push(paint(g, c)); }
  const frame = mergeGeometries(parts, false)!; for (const g of parts) g.dispose();
  // the veil: the arch's opening, alpha 0.20 at the foot -> 0.04 at the top (A3: no base, no pulse)
  const o = new Shape(), w = ARCH_R - F.post;
  o.moveTo(-w, 0); o.lineTo(-w, POST_H); o.absarc(0, POST_H, w, Math.PI, 0, true); o.lineTo(w, 0); o.lineTo(-w, 0);
  const veil = paint(new ShapeGeometry(o, 8), c), pos = veil.getAttribute('position'), col = veil.getAttribute('color') as BufferAttribute;
  for (let i = 0; i < pos.count; i++) col.setW(i, 0.2 * (1 - Math.min(1, pos.getY(i) / F.h) * 0.8));
  return { frame, veil };
}

export class WarpGate {
  readonly root = new Group();
  readonly x: number; readonly z: number;
  private frame: Mesh; private veil: Mesh;
  private t = 0; private fade = 1;
  private cam = new Vector3();
  constructor(parent: Object3D, x: number, z: number, colour: WarpColour, sign: WarpSign) {
    this.x = x; this.z = z;
    const g = warpGateGeometry(colour, sign);
    // unlit palette colours, not tone-mapped (the exact palette on screen), as the town's frames. forceSinglePass: three.js draws a
    // transparent double-sided material twice (back faces, then front) = 2 calls per mesh; the arch is thin and the veil flat, so one
    // pass looks the same and the gate stays at 2 calls (measured: 4 without it, tools/qa/owner-fixes-shots.mjs callsAdded)
    this.frame = new Mesh(g.frame, new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, forceSinglePass: true, depthWrite: true, toneMapped: false }));
    this.veil = new Mesh(g.veil, new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, forceSinglePass: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
    this.frame.name = 'warp-gate-frame'; this.veil.name = 'warp-gate-veil'; this.veil.renderOrder = 5;
    for (const m of [this.frame, this.veil]) m.frustumCulled = false;
    this.root.name = 'warp-gate'; this.root.position.set(x, 0, z); this.root.scale.set(1, 1e-3, 1);
    this.root.add(this.frame, this.veil);
    parent.add(this.root);
  }
  /** fully risen: it may take the hero */
  get ready(): boolean { return this.t >= WARP_RISE_S; }
  /** the tag's anchor (world y), over the sign */
  get tagY(): number { return WARP_FRAME.tagY * this.root.scale.y; }
  /** triangles drawn (frame + sign + veil) */
  get triangles(): number { return (this.frame.geometry.getAttribute('position').count + this.veil.geometry.getAttribute('position').count) / 3; }
  /** the frame's current alpha (1 = solid, 0.3 while it covers the hero) */
  get alpha(): number { return this.fade; }
  /** the hero steps through: nothing flashes on the gate itself (the screen's flash covers the trip) */
  enter() { /* A7: no flashing */ }
  /** once per drawn frame; `hx` / `hz` = the hero (m) for the fade while the frame stands in front of it */
  update(dt: number, camera: Camera, hx?: number, hz?: number) {
    this.t += dt;
    const k = Math.min(1, this.t / WARP_RISE_S), e = 1 - (1 - k) * (1 - k);
    this.root.scale.set(1, Math.max(1e-3, e), 1); // grows up out of the ground
    this.root.rotation.y = Math.atan2(camera.position.x - this.x, camera.position.z - this.z);
    const want = hx !== undefined && hz !== undefined && this.covers(camera, hx, hz) ? 0.3 : 1;
    this.fade += Math.sign(want - this.fade) * Math.min(Math.abs(want - this.fade), dt * 5);
    (this.frame.material as MeshBasicMaterial).opacity = this.fade;
    (this.veil.material as MeshBasicMaterial).opacity = this.fade;
  }
  /** the frame stands between the camera and the hero: nearer the camera, within ~0.9 m of the camera-to-hero line (on the ground) */
  private covers(camera: Camera, hx: number, hz: number): boolean {
    camera.getWorldPosition(this.cam);
    const cx = this.cam.x, cz = this.cam.z, dx = hx - cx, dz = hz - cz, L = Math.hypot(dx, dz) || 1;
    const t = ((this.x - cx) * dx + (this.z - cz) * dz) / L;
    if (t <= 0 || t >= L - 0.3) return false;
    return Math.abs((this.x - cx) * dz - (this.z - cz) * dx) / L < WARP_FRAME.w / 2 + 0.35;
  }
  dispose() {
    this.root.removeFromParent();
    for (const m of [this.frame, this.veil]) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); }
  }
}
