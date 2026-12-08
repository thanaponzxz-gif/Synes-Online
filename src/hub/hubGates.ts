// DES-050 §4: a town's warp frames (the camp: three, from its TownDef). A standing open arch 1.4 m wide and 2.2 m tall (two thin posts and a half-ring of the
// kit's simple shapes), the stage's own sign on top (grass blades / snowflake / leaf: colour is never the only cue), and a faint veil
// in the opening that the hero stays visible through. No ring on the ground, no fill, nothing blinks; no light, shadow or pass.
// Palette lumen #5CF2E6 / violet #A78BFA / gold #FFC857 only (never the warning #FF7A1A / #FF3355).
// Budget (§8.4: warps + signs together <= 2 draw calls / 2,000 triangles): all three frames are ONE mesh (vertex colours) and all three
// veils ONE more; the names / badges are HTML (src/hub/hubUi.ts), not textures. Each frame fades when it stands in front of the hero.
// These frames are not the post-boss warp (lane/owner-fixes-1207, src/render/warpGate.ts) and add nothing to any sim.
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, FrontSide, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, TorusGeometry,
  AdditiveBlending, Color, SRGBColorSpace, Vector3, type Camera, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stage, type StageRoute, type TownDef } from './route.ts';

const POST_R = 0.07;
/** the posts' darker shade: the same hue in sRGB (gold stays at 42 deg, clear of the reserved orange band 9-39 deg), less saturation and
 *  lightness. (A plain linear-space multiply turned the gold more orange on screen: QA hub-flow 2026-12-08.) */
export function postShade(c: Color): Color {
  const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl, SRGBColorSpace);
  return new Color().setHSL(hsl.h, hsl.s * 0.55, hsl.l * 0.55, SRGBColorSpace);
}

/** one geometry's vertices coloured `c` (alpha 1), non-indexed, position + normal + color only (so they all merge) */
function paint(g: BufferGeometry, c: Color, a = 1): BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose();
  n.deleteAttribute('uv');
  if (!n.getAttribute('normal')) n.computeVertexNormals();
  const cnt = n.getAttribute('position').count, col = new Float32Array(cnt * 4);
  for (let i = 0; i < cnt; i++) col.set([c.r, c.g, c.b, a], i * 4);
  n.setAttribute('color', new BufferAttribute(col, 4));
  return n;
}
/** the stage's sign: a flat shape facing the camp, ~0.5 m; `grow` (m) = the same sign that much wider all round (its dark edge) */
function signShapes(glyph: StageRoute['glyph'], grow = 0): BufferGeometry[] {
  const e = grow;
  if (glyph === 'leaf') { // a leaf on a short stem
    const s = new Shape(); s.moveTo(0, -0.26 - e); s.quadraticCurveTo(0.24 + 1.6 * e, -0.06, 0, 0.28 + e); s.quadraticCurveTo(-0.24 - 1.6 * e, -0.06, 0, -0.26 - e);
    const stem = new Shape(); stem.moveTo(-0.015 - e, -0.34 - e); stem.lineTo(0.015 + e, -0.34 - e); stem.lineTo(0.015 + e, -0.2); stem.lineTo(-0.015 - e, -0.2);
    return [new ShapeGeometry(s, 6), new ShapeGeometry(stem)];
  }
  if (glyph === 'snow') { // six arms with a small V near each tip
    const out: BufferGeometry[] = [];
    const bar = (len: number, w: number, ang: number, ox = 0, oy = 0) => {
      const c = Math.cos(ang), s = Math.sin(ang); w += 2 * e; ox -= c * e; oy -= s * e; len += 2 * e;
      const px = -s * w / 2, py = c * w / 2, sh = new Shape();
      sh.moveTo(ox + px, oy + py); sh.lineTo(ox + c * len + px, oy + s * len + py); sh.lineTo(ox + c * len - px, oy + s * len - py); sh.lineTo(ox - px, oy - py);
      return new ShapeGeometry(sh);
    };
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 2, tx = Math.cos(a) * 0.17, ty = Math.sin(a) * 0.17;
      out.push(bar(0.27, 0.045, a), bar(0.09, 0.03, a + 0.7, tx, ty), bar(0.09, 0.03, a - 0.7, tx, ty));
    }
    return out;
  }
  // grass: three blades fanned from one root
  return [-0.45, 0, 0.45].map((tilt, i) => {
    const h = (i === 1 ? 0.5 : 0.38) + e, w = 0.07 + e, s = new Shape();
    s.moveTo(-w, -e); s.quadraticCurveTo(-w * 0.6 + tilt * h * 0.5, h * 0.55, tilt * h * 0.9, h); s.quadraticCurveTo(w * 0.6 + tilt * h * 0.4, h * 0.5, w, -e);
    const g = new ShapeGeometry(s, 5); g.translate(0, -0.25, 0); return g;
  });
}
/** a painted non-indexed geometry turned to face the other way (winding and normals reversed): with the single-sided material it is
 *  the back of a flat sign, or (grown along its normals first) the dark edge of a solid shape seen from any side ("inverted hull") */
function flipped(g: BufferGeometry, grow = 0, c: Color | null = null): BufferGeometry {
  const n = g.clone(), pos = n.getAttribute('position'), nor = n.getAttribute('normal'), col = n.getAttribute('color');
  if (grow) for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * grow, pos.getY(i) + nor.getY(i) * grow, pos.getZ(i) + nor.getZ(i) * grow);
  if (c) for (let i = 0; i < col.count; i++) col.setXYZW(i, c.r, c.g, c.b, 1);
  for (let t = 0; t < pos.count; t += 3) for (const a of [pos, nor, col]) for (let k = 0; k < a.itemSize; k++) { const v = a.getComponent(t + 1, k); a.setComponent(t + 1, k, a.getComponent(t + 2, k)); a.setComponent(t + 2, k, v); }
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  return n;
}
/** team A A2: the dark edge, m (about 2 CSS px at the camp's usual camera distance: ~31 px per metre at the warps in 844x390) */
const EDGE_M = 0.06;

interface FrameSpan { start: number; count: number; vstart: number; vcount: number; x: number; z: number; alpha: number }

export class HubGates {
  readonly root = new Group();
  private frames: Mesh; private veils: Mesh;
  private spans: FrameSpan[] = [];
  private cam = new Vector3();
  private halfW: number;
  constructor(parent: Object3D, town: TownDef) {
    this.root.name = 'hub-gates';
    // the camp: outer width 1.4 m, top 2.2 m -> arch radius 0.63 m, posts 1.5 m
    const ARCH_R = town.gateW / 2 - POST_R, POST_H = town.gateH - ARCH_R - POST_R, SIGN_Y = town.gateH + 0.32;
    this.halfW = town.gateW / 2;
    const frameParts: BufferGeometry[] = [], veilParts: BufferGeometry[] = [];
    let fv = 0, vv = 0;
    for (const wp of town.warps) {
      const s = stage(wp.key)!, c = new Color(s.colour), dark = postShade(c);
      const yaw = Math.atan2(town.spawn.x - wp.x, town.spawn.z - wp.z); // faces the spawn (the side the hero walks in from)
      const place = (g: BufferGeometry) => { g.rotateY(yaw); g.translate(wp.x, 0, wp.z); return g; };
      const mine: BufferGeometry[] = [], edge = s.edge === null ? null : new Color(s.edge);
      const solid: BufferGeometry[] = [];
      for (const side of [-1, 1]) { const p = new CylinderGeometry(POST_R, POST_R * 1.25, POST_H, 6, 1); p.translate(side * ARCH_R, POST_H / 2, 0); solid.push(paint(p, dark)); }
      const arch = new TorusGeometry(ARCH_R, POST_R, 6, 16, Math.PI); arch.translate(0, POST_H, 0); solid.push(paint(arch, c));
      mine.push(...solid);
      // a thin bright inner line along the posts (reads as light at a distance; same mesh)
      for (const side of [-1, 1]) { const l = new CylinderGeometry(0.025, 0.025, POST_H, 4, 1); l.translate(side * (ARCH_R - POST_R * 0.9), POST_H / 2, 0.02); mine.push(paint(l, c)); }
      if (edge) for (const g of solid) mine.push(flipped(g, EDGE_M, edge)); // the posts' and the arch's dark edge (it encloses the inner lines too)
      // the sign, seen from both sides (front + its flipped back); with an edge: a wider dark sign between the two
      const Z = edge ? 0.012 : 0;
      for (const g of signShapes(s.glyph)) { g.translate(0, SIGN_Y, 0); const f = paint(g, c); const b = flipped(f); b.translate(0, 0, -2 * Z); mine.push(f, b); }
      if (edge) for (const g of signShapes(s.glyph, EDGE_M)) { g.translate(0, SIGN_Y, -Z); const f = paint(g, edge); mine.push(f, flipped(f)); }
      const merged = mineMerged(mine.map(place));
      this.spans.push({ start: fv, count: merged.getAttribute('position').count, vstart: 0, vcount: 0, x: wp.x, z: wp.z, alpha: 1 });
      fv += merged.getAttribute('position').count; frameParts.push(merged);
      // the veil: the arch's opening, brightest at the foot, nearly clear at the top
      const o = new Shape(), w = ARCH_R - POST_R;
      o.moveTo(-w, 0); o.lineTo(-w, POST_H); o.absarc(0, POST_H, w, Math.PI, 0, true); o.lineTo(w, 0); o.lineTo(-w, 0);
      const vg = paint(new ShapeGeometry(o, 8), c), pos = vg.getAttribute('position'), col = vg.getAttribute('color') as BufferAttribute;
      for (let i = 0; i < pos.count; i++) col.setW(i, 0.2 * (1 - Math.min(1, pos.getY(i) / town.gateH) * 0.8));
      place(vg);
      const span = this.spans[this.spans.length - 1]; span.vstart = vv; span.vcount = vg.getAttribute('position').count; vv += span.vcount;
      veilParts.push(vg);
    }
    const fg = mergeGeometries(frameParts, false)!; for (const g of frameParts) g.dispose();
    const vg = mergeGeometries(veilParts, false)!; for (const g of veilParts) g.dispose();
    // unlit palette colours, not tone-mapped (the exact palette on screen; the frames read as light, not as painted wood); fog on like the scene
    this.frames = new Mesh(fg, new MeshBasicMaterial({ vertexColors: true, transparent: true, side: FrontSide, depthWrite: true, toneMapped: false })); // single-sided: the signs carry their own backs, the edges are inverted hulls
    this.veils = new Mesh(vg, new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
    this.frames.name = 'hub-gate-frames'; this.veils.name = 'hub-gate-veils';
    this.veils.renderOrder = 5;
    this.root.add(this.frames, this.veils);
    parent.add(this.root);
  }
  /** each frame fades (0.3) while it stands between the camera and the hero, else solid. Call once per frame. */
  update(camera: Camera, hx: number, hz: number) {
    camera.getWorldPosition(this.cam);
    const fc = this.frames.geometry.getAttribute('color') as BufferAttribute, vc = this.veils.geometry.getAttribute('color') as BufferAttribute;
    let dirty = false;
    for (const s of this.spans) {
      const want = this.covers(s.x, s.z, hx, hz) ? 0.3 : 1;
      const a = s.alpha + Math.sign(want - s.alpha) * Math.min(Math.abs(want - s.alpha), 0.12);
      if (a === s.alpha) continue;
      for (let i = s.start; i < s.start + s.count; i++) fc.setW(i, a);
      for (let i = s.vstart; i < s.vstart + s.vcount; i++) vc.setW(i, vc.getW(i) * (a / s.alpha));
      s.alpha = a; dirty = true;
    }
    if (dirty) { fc.needsUpdate = true; vc.needsUpdate = true; }
  }
  /** the frame at (gx, gz) is in front of the hero: nearer the camera, and within ~0.9 m of the camera-to-hero line (on the ground) */
  private covers(gx: number, gz: number, hx: number, hz: number): boolean {
    const cx = this.cam.x, cz = this.cam.z, dx = hx - cx, dz = hz - cz, L = Math.hypot(dx, dz) || 1;
    const t = ((gx - cx) * dx + (gz - cz) * dz) / L;
    if (t <= 0 || t >= L - 0.3) return false;
    const off = Math.abs((gx - cx) * dz - (gz - cz) * dx) / L;
    return off < this.halfW + 0.35;
  }
  /** QA: the frames' current alpha (1 = solid) */
  alphas() { return this.spans.map((s) => s.alpha); }
  get triangles() { return (this.frames.geometry.getAttribute('position').count + this.veils.geometry.getAttribute('position').count) / 3; }
  dispose() {
    this.root.removeFromParent();
    for (const m of [this.frames, this.veils]) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); }
  }
}
function mineMerged(list: BufferGeometry[]): BufferGeometry { const g = mergeGeometries(list, false)!; for (const x of list) x.dispose(); return g; }
