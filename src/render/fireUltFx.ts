// DES-040 §1 / DES-041 (owner 2026-12-05: meteors onto the locked monster, the owner's concept "CRIMSON METEOR"): the red fire ult on screen.
// main.ts wraps the hero hooks with it (`?fireult=0` = the older ult pictures). Picture only: it reads the sim's events after each step and
// never writes the sim. Two draw calls while the ult shows, none after: the fire (one dynamic quad batch over atlas v03: Kenney CC0 cells +
// the Elemental Magic LITE projectile, normal blending, depth-sorted) and the marks (the meteor storm field: thin golden rings with four
// diamonds at the sim's real radius, and the white corner brackets over the locked monster). The rain of five meteors (owner 2026-12-07)
// stays in the same single fire batch: more quads, no more draw calls. onMeteorImpact() tells a follower (the sound lane) every meteor
// landing.
// Under the warnings: renderOrder 6 with depth test vs the telegraphs' 10 without (ADR-005); inside a warning the fire drops to 15 %,
// and around an enemy that is winding up an attack to 30 %, so neither a ring nor a ring-less tell is ever hidden by it.
// The older layers (ninjaFx, the layered batch, the knight / mage sprites, the mage's grand effects) leave their own ult out for the
// bodies in FIRE_ULT_LOOKS; everything else they draw (combo, skills 1-3, sparks) is unchanged.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, NormalBlending, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { SimEvent, World } from '../../shared/sim/world.ts';
import type { View } from './view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { Facing } from './vfxskill.ts';
import { FireUltCore, FIRE_ULT, FIRE_CELL, FIRE45, ART, type FireCell, type FireSprite, type FireImpact } from './fireUlt.ts';
import { fxAtlas } from './fxAtlas.ts';
import { uvOf, cropOf, FX_ART, type FxCell } from './fxAtlasCells.ts';
import { fxLayers, TIER } from './fxBusy.ts';
import { liveScreenS } from '../seyrin/screenFactor.ts';

/** DES-045 §7: the fire's cells in the one VFX atlas of the tier (the same Kenney / projectile art as atlas v03) */
const CELL45: Readonly<Record<Exclude<FireCell, 'proj'>, FxCell>> = { tongue: 'flame5', tongue2: 'flame6', erupt: 'muzzle1', erupt2: 'muzzle3', ball: 'fire1', smoke: 'smoke5', ember: 'trace', flash: 'flare', crack: 'crack' };
const PROJ45: readonly FxCell[] = ['proj0', 'proj1', 'proj2', 'proj3', 'proj4', 'proj5', 'proj6', 'proj7'];
const uv45 = (cell: FireCell, f = 0) => uvOf(cell === 'proj' ? PROJ45[f & 7] : CELL45[cell]);
import { FIRE_ULT_LOOKS, fireUltLook } from '../exp/kaykitFx.ts';

const ATLAS = `${import.meta.env.BASE_URL}assets/fx/kenney/fx_fire_ult_atlas_v03.png`;
/** atlas v03: 1024 x 768; indexes 0-7 = Kenney cells of 256 px (4 x 2), 8-15 = the projectile frames of 128 px in the row at y 512,
 *  16 = the crack (128 px) at y 640 */
const AW = 1024, AH = 768;
function cellRect(i: number): [u0: number, v0: number, u1: number, v1: number] {
  const e = 1 / 1024;
  if (i < 8) { const cx = i % 4, cy = Math.floor(i / 4); return [(cx * 256) / AW + e, 1 - ((cy + 1) * 256) / AH + e, ((cx + 1) * 256) / AW - e, 1 - (cy * 256) / AH - e]; }
  if (i < 16) { const f = i - 8; return [(f * 128) / AW + e, 1 - 640 / AH + e, ((f + 1) * 128) / AW - e, 1 - 512 / AH - e]; }
  return [e, 1 - 768 / AH + e, 128 / AW - e, 1 - 640 / AH - e];
}
/** the marks (field + brackets): untextured triangles with RGBA vertex colours, flat golden lines under the warnings (order 8 < 10, no depth
 *  test, as the gold target ring) */
class MarkBatch {
  readonly mesh: Mesh; private pos: Float32Array; private col: Float32Array; private geo = new BufferGeometry(); n = 0; private cap: number;
  constructor(view: View, cap: number) {
    this.cap = cap; this.pos = new Float32Array(cap * 9); this.col = new Float32Array(cap * 12);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const m = new Mesh(this.geo, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, fog: false, toneMapped: false }));
    this.mesh = m; m.frustumCulled = false; m.renderOrder = 8; m.visible = false; m.name = 'fire-ult-marks'; view.scene.add(m);
  }
  begin() { this.n = 0; }
  /** B18: with the layered look the marks claim their pixels in the frame's layer budget (the field and brackets always draw); `gid` = the line */
  claim: ((q: number[]) => void) | null = null;
  /** a quad a-b-c-d (12 numbers) in one colour */
  quad(q: number[], r: number, g: number, b: number, a: number) { this.claim?.(q); this.tri(q, 0, 3, 6, r, g, b, a); this.tri(q, 0, 6, 9, r, g, b, a); }
  private tri(q: number[], i0: number, i1: number, i2: number, r: number, g: number, b: number, a: number) {
    if (this.n >= this.cap) return;
    const o = this.n * 9, co = this.n * 12; this.n++;
    for (const [k, i] of [[0, i0], [1, i1], [2, i2]]) { this.pos[o + k * 3] = q[i]; this.pos[o + k * 3 + 1] = q[i + 1]; this.pos[o + k * 3 + 2] = q[i + 2]; this.col[co + k * 4] = r; this.col[co + k * 4 + 1] = g; this.col[co + k * 4 + 2] = b; this.col[co + k * 4 + 3] = a; }
  }
  end() {
    this.geo.setDrawRange(0, this.n * 3);
    for (const [name, size] of [['position', 9], ['color', 12]] as const) { const at = this.geo.getAttribute(name) as BufferAttribute; at.clearUpdateRanges(); if (this.n) { at.addUpdateRange(0, this.n * size); at.needsUpdate = true; } }
    this.mesh.visible = this.n > 0;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.removeFromParent(); }
}
/** DES-041: one call per meteor landing (its sim tick, where, its look, main / extra, the big last one, its place in the rain), for a
 *  sound or any follower. Five landings per ult since the rain (owner 2026-12-07, team A 2 / 2 / 1), all on the sim's three blows, which
 *  the sim's own `attack-pulse` (kind lumen_loom) also marks and the real ult sounds already play on (src/sound/realSfx.ts: ult_hit,
 *  ult_hit, ult_final: three, as team A asks); `main` = the blow's own meteor, `main` false = its second one on the same tick. A sound
 *  follower should play one sound per blow (the `main` one), so two landings on one tick do not stack. Returns an unsubscribe. */
const followers = new Set<(e: FireImpact) => void>();
export function onMeteorImpact(fn: (e: FireImpact) => void): () => void { followers.add(fn); return () => { followers.delete(fn); }; }
/** the classes whose ult is the fire (DES-040 §1: the knight first, then the same style for every class) */
export const FIRE_ULT_CLASSES = ['knight', 'barbarian', 'ranger', 'rogue', 'rogue_hooded', 'mage'] as const;
export const FIRE_FX = { order: 6, inTele: 0.15, nearTell: 0.3, tellPad: 0.8, /** the field's lines stop this far (m) outside a warning */ ringPad: 0.25 } as const;

class FireBatch {
  readonly mesh: Mesh; private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private geo = new BufferGeometry(); n = 0; private cap: number;
  /** DES-045 §7: the tier's VFX atlas, asked every frame; premultiplied once in the shader */
  private atlas: (() => Texture) | null;
  constructor(view: View, tex: Texture | (() => Texture), cap: number) {
    this.cap = cap; this.atlas = typeof tex === 'function' ? tex : null;
    this.pos = new Float32Array(cap * 18); this.uv = new Float32Array(cap * 12); this.col = new Float32Array(cap * 24);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('uv', new BufferAttribute(this.uv, 2).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const mat = new MeshBasicMaterial({ map: this.atlas ? this.atlas() : (tex as Texture), vertexColors: true, transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, fog: false,
      toneMapped: false, blending: NormalBlending, forceSinglePass: true, ...(this.atlas ? { premultipliedAlpha: true } : {}) });
    const m = new Mesh(this.geo, mat);
    this.mesh = m; m.frustumCulled = false; m.renderOrder = FIRE_FX.order; m.visible = false; m.name = 'fire-ult'; view.scene.add(m);
  }
  begin() { this.n = 0; if (this.atlas) { const m = this.mesh.material as MeshBasicMaterial, t = this.atlas(); if (m.map !== t) m.map = t; } }
  /** corners: bottom-left, bottom-right, top-right, top-left (12 numbers) = uv (u0 v0), (u1 v0), (u1 v1), (u0 v1); cell = atlas v03 index, or
   *  (DES-045) the UV rectangle in the VFX atlas */
  quad(c: Float32Array | number[], cell: number | readonly [number, number, number, number], r: number, g: number, b: number, a: number) {
    if (this.n >= this.cap) return;
    const o = this.n * 18, uo = this.n * 12, co = this.n * 24; this.n++;
    const order = [0, 1, 2, 0, 2, 3], [u0, v0, u1, v1] = typeof cell === 'number' ? cellRect(cell) : cell, U = [u0, u1, u1, u0], V = [v0, v0, v1, v1];
    for (let k = 0; k < 6; k++) {
      const i = order[k]; this.pos[o + k * 3] = c[i * 3]; this.pos[o + k * 3 + 1] = c[i * 3 + 1]; this.pos[o + k * 3 + 2] = c[i * 3 + 2];
      this.uv[uo + k * 2] = U[i]; this.uv[uo + k * 2 + 1] = V[i];
      this.col[co + k * 4] = r; this.col[co + k * 4 + 1] = g; this.col[co + k * 4 + 2] = b; this.col[co + k * 4 + 3] = a;
    }
  }
  /** DES-045 B18: a quad with a colour per corner (rgb x 4 in `cols`, corners as in quad()) and one alpha: the colour inside one piece */
  quadC(c: ArrayLike<number>, uv: readonly [number, number, number, number], cols: ArrayLike<number>, a: number) {
    if (this.n >= this.cap) return;
    const order = [0, 1, 2, 0, 2, 3], [u0, v0, u1, v1] = uv, U = [u0, u1, u1, u0], V = [v0, v0, v1, v1];
    this.put(order.map((i) => [c[i * 3], c[i * 3 + 1], c[i * 3 + 2], U[i], V[i], cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2]]), a);
  }
  /** DES-045 B18: one piece as a fan of 4 triangles round its middle: `mid` colour in the middle, `rim` at the corners (2 quads' room) */
  fan(c: ArrayLike<number>, uv: readonly [number, number, number, number], rim: readonly number[], mid: readonly number[], a: number) {
    if (this.n + 2 > this.cap) return;
    const [u0, v0, u1, v1] = uv, U = [u0, u1, u1, u0], V = [v0, v0, v1, v1];
    const m = [(c[0] + c[3] + c[6] + c[9]) / 4, (c[1] + c[4] + c[7] + c[10]) / 4, (c[2] + c[5] + c[8] + c[11]) / 4, (u0 + u1) / 2, (v0 + v1) / 2, mid[0], mid[1], mid[2]];
    const P = (i: number) => [c[i * 3], c[i * 3 + 1], c[i * 3 + 2], U[i], V[i], rim[0], rim[1], rim[2]];
    const verts: number[][] = [];
    for (let i = 0; i < 4; i++) verts.push(P(i), P((i + 1) % 4), m);
    this.put(verts.slice(0, 6), a); this.put(verts.slice(6), a);
  }
  /** six vertices [x, y, z, u, v, r, g, b] = one quad's room */
  private put(v: number[][], a: number) {
    const o = this.n * 18, uo = this.n * 12, co = this.n * 24; this.n++;
    for (let k = 0; k < 6; k++) {
      const p = v[k]; this.pos[o + k * 3] = p[0]; this.pos[o + k * 3 + 1] = p[1]; this.pos[o + k * 3 + 2] = p[2];
      this.uv[uo + k * 2] = p[3]; this.uv[uo + k * 2 + 1] = p[4];
      this.col[co + k * 4] = p[5]; this.col[co + k * 4 + 1] = p[6]; this.col[co + k * 4 + 2] = p[7]; this.col[co + k * 4 + 3] = a;
    }
  }
  end() {
    this.geo.setDrawRange(0, this.n * 6);
    for (const [name, size] of [['position', 18], ['uv', 12], ['color', 24]] as const) {
      const at = this.geo.getAttribute(name) as BufferAttribute; at.clearUpdateRanges();
      if (this.n) { at.addUpdateRange(0, this.n * size); at.needsUpdate = true; }
    }
    this.mesh.visible = this.n > 0;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.removeFromParent(); }
}

/** fx45 (DES-045): the ult row of DES-045 on the rain (FIRE45), the one VFX atlas of the tier (atlas v03 is not loaded), the
 *  field as one line (<= .6, >= 3 px) with the brackets, and the whole-scene bloom off while any of the ult shows (§4) */
export async function withFireUlt(view: View, inner: SeyrinHero, opt: { fx45?: boolean } = {}): Promise<SeyrinHero> {
  for (const c of FIRE_ULT_CLASSES) FIRE_ULT_LOOKS.add(c);
  const fx45 = !!opt.fx45;
  const tex = fx45 ? null : await new TextureLoader().loadAsync(ATLAS).catch(() => null);
  if (!tex && !fx45) { FIRE_ULT_LOOKS.clear(); return inner; } // no atlas: the older ult pictures stay
  if (tex) tex.colorSpace = SRGBColorSpace;
  const core = new FireUltCore(view.q.tier === 'low'), batch = new FireBatch(view, tex ?? (() => fxAtlas(view.q.tier === 'low')), FIRE_ULT.cap.medium), F = new Facing(), C = new Color();
  core.fx45 = fx45;
  const screenS = liveScreenS(), pA = { x: 0, y: 0, vis: false }, pB = { x: 0, y: 0, vis: false };
  /** CSS px per metre along the camera's right at a point (0 = not on screen) */
  const ppmAt = (x: number, y: number, z: number) => { view.project(x, y, z, pA); view.project(x + F.r.x, y + F.r.y, z + F.r.z, pB); return pA.vis && pB.vis ? Math.hypot(pB.x - pA.x, pB.y - pA.y) : 0; };
  const cols = new Map<number, [number, number, number]>();
  const lin = (hex: number) => { let v = cols.get(hex); if (!v) { C.setHex(hex); v = [C.r, C.g, C.b]; cols.set(hex, v); } return v; };
  const corners = new Float32Array(12), order: { s: FireSprite; d: number }[] = [];
  let world: World | null = null, rt = 0;
  /** the locked monster of the latest ult (the enemy standing on the sim's burst point at the start; 0 = none: the burst is round the player) */
  let lockId = 0;
  const marks = new MarkBatch(view, 1600), q: number[] = new Array(12).fill(0), FD = FIRE_ULT.field;
  const lc = (hex: number) => lin(hex);
  /** a band between radii r0 and r1 round (x, z), on the ground */
  /** team A (review 2026-12-08, the long rain): the field's lines are not drawn where they pass under a warning, so a warning's own
   *  see-through fill never tints a golden line toward the warning colours (0 near-warning pixels added by the field) and the warning's
   *  edge and area stay clean */
  const underWarn = (x: number, z: number): boolean => { const w = world; if (!w) return false; for (const t of w.tele) if (w.insideTele(t, x, z, FIRE_FX.ringPad)) return true; return false; };
  const band = (x: number, z: number, r0: number, r1: number, hex: number, a: number, seg = 96) => {
    const [r, g, b] = lc(hex); markG = fxLayers.group();
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      if (underWarn(x + c0 * r1, z + s0 * r1) || underWarn(x + c1 * r1, z + s1 * r1)) continue;
      q[0] = x + c0 * r0; q[1] = 0.05; q[2] = z + s0 * r0; q[3] = x + c0 * r1; q[4] = 0.05; q[5] = z + s0 * r1; q[6] = x + c1 * r1; q[7] = 0.05; q[8] = z + s1 * r1; q[9] = x + c1 * r0; q[10] = 0.05; q[11] = z + s1 * r0;
      marks.quad(q, r, g, b, a);
    }
  };
  /** a line segment on the ground, w wide */
  const seg = (x0: number, z0: number, x1: number, z1: number, w: number, hex: number, a: number) => {
    if (underWarn(x0, z0) || underWarn(x1, z1)) return;
    markG = fxLayers.group();
    const [r, g, b] = lc(hex), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2);
    q[0] = x0 - nx; q[1] = 0.05; q[2] = z0 - nz; q[3] = x1 - nx; q[4] = 0.05; q[5] = z1 - nz; q[6] = x1 + nx; q[7] = 0.05; q[8] = z1 + nz; q[9] = x0 + nx; q[10] = 0.05; q[11] = z0 + nz;
    marks.quad(q, r, g, b, a);
  };
  /** a bar in the camera's plane round (cx, cy, cz): from (u0, v0) to (u1, v1) in (right, up) metres, w thick */
  const bar = (cx: number, cy: number, cz: number, u0: number, v0: number, u1: number, v1: number, w: number, hex: number, a: number) => {
    markG = fxLayers.group();
    const [r, g, b] = lc(hex), R = F.r, U = F.u, du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv) || 1, nu = (-dv / l) * (w / 2), nv = (du / l) * (w / 2);
    const P = (u: number, v: number, o: number) => { q[o] = cx + R.x * u + U.x * v; q[o + 1] = cy + R.y * u + U.y * v; q[o + 2] = cz + R.z * u + U.z * v; };
    P(u0 - nu, v0 - nv, 0); P(u1 - nu, v1 - nv, 3); P(u1 + nu, v1 + nv, 6); P(u0 + nu, v0 + nv, 9);
    marks.quad(q, r, g, b, a);
  };
  function drawMarks(w: World) {
    const fields = core.field(rt);
    for (const f of fields) {
      const a = Math.min(1, f.a), R = f.r;
      if (fx45) { // DES-045 §2: the real 4.5 m edge, one line >= 3 px inside it, alpha <= .6 (brighter with each wave as before, scaled)
        const k = ppmAt(f.x, 0.05, f.z), w = Math.max(FD.w, k > 0 ? (FIRE45.fieldPx * screenS()) / k : FD.w);
        band(f.x, f.z, R - w, R, FD.col, Math.min(FIRE45.fieldA, FIRE45.fieldA * 0.85 * f.a));
        continue;
      }
      band(f.x, f.z, R - FD.w / 2, R + FD.w / 2, FD.col, Math.min(1, 0.85 * f.a)); // the field: the sim's real circle
      band(f.x, f.z, R * FD.innerK - FD.innerW / 2, R * FD.innerK + FD.innerW / 2, FD.inner, 0.55 * a);
      for (let k = 0; k < 4; k++) { // four diamonds on the ring (right, front, left, back), longer along the radius so they read through the camera's tilt
        const th = (k * Math.PI) / 2, ux = Math.cos(th), uz = Math.sin(th), tx = -uz, tz = ux, cx = f.x + ux * R, cz = f.z + uz * R, rad = FD.diamond * 0.65, tan = FD.diamond * 0.45;
        const P = [[cx + ux * rad, cz + uz * rad], [cx + tx * tan, cz + tz * tan], [cx - ux * rad, cz - uz * rad], [cx - tx * tan, cz - tz * tan]];
        for (let j = 0; j < 4; j++) seg(P[j][0], P[j][1], P[(j + 1) % 4][0], P[(j + 1) % 4][1], FD.w * 0.8, FD.inner, a);
      }
    }
    // white corner brackets over the locked monster while its field shows
    const lk = lockId ? w.actors.find((x) => x.id === lockId && x.alive) : undefined;
    if (lk && fields.length) {
      const a = Math.min(fx45 ? FIRE45.fieldA : 1, fields[fields.length - 1].a), S = FD.bracketS / 2, L = FD.bracketS * 0.28, T = 0.05, cy = FD.bracketY0 + FD.bracketK * lk.r;
      for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { bar(lk.x, cy, lk.z, sx * S, sy * S, sx * (S - L), sy * S, T, FD.bracket, a); bar(lk.x, cy, lk.z, sx * S, sy * S, sx * S, sy * (S - L), T, FD.bracket, a); }
    }
  }
  const mine = () => fireUltLook(inner.look?.());

  // ---- DES-045 B18 (team A review 2026-12-09 §2): the frame's quads are built in the layer grid's early hook, so the silhouettes and the
  // core claim their pixels before any other batch draws; the crack, glow, sparks, embers and smoke claim after the player's batch and draw
  // only where the pixels have room (smoke first). The marks (the field line, the brackets) always draw and claim.
  interface Ent { c: Float32Array; uv: [number, number, number, number]; cols: Float32Array; mid: number[] | null; a: number; tier: number; d: number; sub: number; box: [number, number, number, number]; ok: boolean }
  const ents: Ent[] = [], pool45: Ent[] = [], pp = { x: 0, y: 0, vis: false };
  const ent = (): Ent => { const e = pool45[ents.length] ?? (pool45[ents.length] = { c: new Float32Array(12), uv: [0, 0, 0, 0], cols: new Float32Array(12), mid: null, a: 0, tier: 0, d: 0, sub: 0, box: [0, 0, 0, 0], ok: true }); ents.push(e); return e; };
  const boxOf = (c: ArrayLike<number>, n: number, out: [number, number, number, number]) => {
    out[0] = Infinity; out[1] = Infinity; out[2] = -Infinity; out[3] = -Infinity;
    for (let k = 0; k < n; k++) { view.project(c[k * 3], c[k * 3 + 1], c[k * 3 + 2], pp); if (!pp.vis) continue; out[0] = Math.min(out[0], pp.x); out[1] = Math.min(out[1], pp.y); out[2] = Math.max(out[2], pp.x); out[3] = Math.max(out[3], pp.y); }
    return out;
  };
  let markG = 0;
  const qBox: [number, number, number, number] = [0, 0, 0, 0];
  if (fx45) marks.claim = (q) => { boxOf(q, 4, qBox); if (qBox[0] <= qBox[2]) fxLayers.take(qBox[0], qBox[1], qBox[2], qBox[3], TIER.core, markG); };
  function build45() {
    ents.length = 0;
    marks.begin();
    const w = world;
    if (w && core.busy && mine()) {
      F.from(view.camera);
      core.low = view.q.tier === 'low';
      const list = core.frame(rt, core.low), cam = F.pos, f = F.f;
      let rx = F.r.x, rz = F.r.z; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      const tells = w.actors.filter((a) => a.kind !== 'player' && a.alive && a.state === 'windup');
      for (const s of list) {
        let a = s.a;
        for (const t of w.tele) if (w.insideTele(t, s.x, s.z, 0.2)) { a *= FIRE_FX.inTele; break; }
        for (const e of tells) if (Math.hypot(s.x - e.x, s.z - e.z) < e.r + FIRE_FX.tellPad) { a *= FIRE_FX.nearTell; break; }
        if (a <= 0.005) continue;
        const proj = s.cell === 'proj', P = proj ? FX_ART[PROJ45[(s.f ?? 0) & 7]] : null;
        if (s.minPx) { // the art's long side (a meteor: its thickness, the head) at least minPx CSS px (x S)
          const k = ppmAt(s.x, s.mode === 'up' ? s.y + s.h / 2 : s.y, s.z), art = proj ? s.w : s.mode === 'beam' && s.cell === 'ember' ? s.h * (ART.ember.top - ART.ember.bottom) : Math.max(s.w, s.h) * ART[s.cell].w;
          if (k > 0 && art * k < s.minPx * screenS()) { const g = (s.minPx * screenS()) / (art * k); s.w *= g; s.h *= g; }
        }
        const e = ent(), c = e.c, base = lin(s.col), top = s.top !== undefined ? lin(s.top) : base, M = 0.04;
        e.a = Math.min(1, a); e.sub = s.sub; e.tier = s.lk ?? TIER.shape; e.mid = s.mid !== undefined ? lin(s.mid) : null; e.ok = true;
        e.d = (s.x - cam.x) * f.x + (s.y - cam.y) * f.y + (s.z - cam.z) * f.z;
        // corner colours: 0 / 1 at the foot (the tail of a beam: 0 / 3 for a projectile), 2 / 3 at the top (head)
        const setCols = (k0: number[], k1: number[]) => { for (const i of k0) { e.cols[i * 3] = base[0]; e.cols[i * 3 + 1] = base[1]; e.cols[i * 3 + 2] = base[2]; } for (const i of k1) { e.cols[i * 3] = top[0]; e.cols[i * 3 + 1] = top[1]; e.cols[i * 3 + 2] = top[2]; } };
        if (proj && s.mode === 'beam' && P) { // the projectile art's box (+ its soft edge): w = the art's thickness, h = its length; the head at (x, y, z)
          const K = cropOf(PROJ45[(s.f ?? 0) & 7]), along = s.h / Math.max(1e-3, P[2] - P[0]), across = s.w / Math.max(1e-3, P[3] - P[1]), mid = (P[1] + P[3]) / 2;
          const dx = s.dx ?? 0, dy = s.dy ?? -1, dz = s.dz ?? 0, hx = s.x + dx * (K.box[2] - P[2]) * along, hy = s.y + dy * (K.box[2] - P[2]) * along, hz = s.z + dz * (K.box[2] - P[2]) * along;
          const L = (K.box[2] - K.box[0]) * along, tx = hx - dx * L, ty = hy - dy * L, tz = hz - dz * L;
          const vx = cam.x - (hx + tx) / 2, vy = cam.y - (hy + ty) / 2, vz = cam.z - (hz + tz) / 2;
          let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
          const lo = -(K.box[3] - mid) * across, hi = (mid - K.box[1]) * across;
          c[0] = tx + sx * lo; c[1] = ty + sy * lo; c[2] = tz + sz * lo; c[3] = hx + sx * lo; c[4] = hy + sy * lo; c[5] = hz + sz * lo;
          c[6] = hx + sx * hi; c[7] = hy + sy * hi; c[8] = hz + sz * hi; c[9] = tx + sx * hi; c[10] = ty + sy * hi; c[11] = tz + sz * hi;
          e.uv = [K.uv[0], K.uv[1], K.uv[2], K.uv[3]]; setCols([0, 3], [1, 2]);
        } else if (s.mode === 'up' || s.mode === 'face') { // the art's box (+ a soft edge) of the cell, as before
          const crop = ART[s.cell], cw = Math.min(1, crop.w + 2 * M), cb = Math.max(0, crop.bottom - M), ct = Math.min(1, crop.top + M), hw = (s.w * cw) / 2;
          const R = s.mode === 'face' ? F.r : null, U = s.mode === 'face' ? F.u : null;
          const y0 = s.mode === 'up' ? s.y + s.h * cb : 0, y1 = s.mode === 'up' ? s.y + s.h * ct : 0, v0 = -s.h / 2 + s.h * cb, v1 = -s.h / 2 + s.h * ct;
          const Pt = (sx: number, topEdge: boolean, o: number) => {
            if (R && U) { const vv = topEdge ? v1 : v0; c[o] = s.x + R.x * sx + U.x * vv; c[o + 1] = s.y + R.y * sx + U.y * vv; c[o + 2] = s.z + R.z * sx + U.z * vv; }
            else { c[o] = s.x + rx * sx; c[o + 1] = topEdge ? y1 : y0; c[o + 2] = s.z + rz * sx; }
          };
          Pt(-hw, false, 0); Pt(hw, false, 3); Pt(hw, true, 6); Pt(-hw, true, 9);
          const [U0, V0, U1, V1] = uv45(s.cell, s.f ?? 0), du = U1 - U0, dv = V1 - V0;
          e.uv = [U0 + du * (0.5 - cw / 2), V0 + dv * cb, U0 + du * (0.5 + cw / 2), V0 + dv * ct]; setCols([0, 1], [2, 3]);
        } else if (s.mode === 'flat') {
          const hw = s.w / 2, cr = Math.cos(s.rot ?? 0), sr = Math.sin(s.rot ?? 0), ax = cr * hw, az = sr * hw, bx = -sr * (s.h / 2), bz = cr * (s.h / 2);
          c[0] = s.x - ax - bx; c[1] = s.y; c[2] = s.z - az - bz; c[3] = s.x + ax - bx; c[4] = s.y; c[5] = s.z + az - bz;
          c[6] = s.x + ax + bx; c[7] = s.y; c[8] = s.z + az + bz; c[9] = s.x - ax + bx; c[10] = s.y; c[11] = s.z - az + bz;
          const u = uv45(s.cell); e.uv = [u[0], u[1], u[2], u[3]]; setCols([0, 1, 2, 3], []);
        } else { // a streak (spark): along v, tail at v0, head at v1
          const hw = s.w / 2, dx = s.dx ?? 0, dy = s.dy ?? -1, dz = s.dz ?? 0, tx = s.x - dx * s.h, ty = s.y - dy * s.h, tz = s.z - dz * s.h;
          const vx = cam.x - (s.x + tx) / 2, vy = cam.y - (s.y + ty) / 2, vz = cam.z - (s.z + tz) / 2;
          let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const sl = Math.hypot(sx, sy, sz) || 1; sx *= hw / sl; sy *= hw / sl; sz *= hw / sl;
          c[0] = tx - sx; c[1] = ty - sy; c[2] = tz - sz; c[3] = tx + sx; c[4] = ty + sy; c[5] = tz + sz;
          c[6] = s.x + sx; c[7] = s.y + sy; c[8] = s.z + sz; c[9] = s.x - sx; c[10] = s.y - sy; c[11] = s.z - sz;
          const u = uv45(s.cell, s.f ?? 0); e.uv = [u[0], u[1], u[2], u[3]]; setCols([0, 1], [2, 3]);
        }
        boxOf(c, 4, e.box);
        if (e.tier <= TIER.core && e.box[0] <= e.box[2]) fxLayers.take(e.box[0], e.box[1], e.box[2], e.box[3], e.tier, fxLayers.group());
      }
      drawMarks(w);
    }
    marks.end();
  }
  if (fx45) fxLayers.early.push(build45);
  let refused45 = 0;
  function draw45() {
    fxLayers.sync(view.renderer.info.render.frame, innerWidth, innerHeight); // builds the frame (above) when this is the first batch
    refused45 = 0;
    for (let T = TIER.line; T <= TIER.smoke; T++) for (const e of ents) {
      if (e.tier !== T || e.box[0] > e.box[2]) continue;
      e.ok = fxLayers.take(e.box[0], e.box[1], e.box[2], e.box[3], T, fxLayers.group());
      if (!e.ok) refused45++;
    }
    ents.sort((a, b) => b.d - a.d || a.sub - b.sub); // far first; at one spot the silhouette, then the core
    for (const e of ents) {
      if (!e.ok) continue;
      if (e.mid) batch.fan(e.c, e.uv, [e.cols[0], e.cols[1], e.cols[2]], e.mid, e.a);
      else batch.quadC(e.c, e.uv, e.cols, e.a);
    }
  }

  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    batch.begin();
    if (fx45) { draw45(); batch.end(); return; }
    const w = world;
    if (w && core.busy && mine()) {
      F.from(view.camera);
      core.low = view.q.tier === 'low';
      const list = core.frame(rt, core.low), cam = F.pos, f = F.f;
      // a horizontal right vector for the standing flames
      let rx = F.r.x, rz = F.r.z; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      const tells = w.actors.filter((a) => a.kind !== 'player' && a.alive && a.state === 'windup');
      order.length = 0;
      // depth of a standing flame = its foot, so the layers at one spot (halo, body, core) tie and keep their order
      for (const s of list) order.push({ s, d: (s.x - cam.x) * f.x + (s.y - cam.y) * f.y + (s.z - cam.z) * f.z });
      order.sort((a, b) => b.d - a.d || a.s.sub - b.s.sub); // far first; at one spot halo, then body, then the golden core
      for (const { s } of order) {
        let a = s.a;
        for (const t of w.tele) if (w.insideTele(t, s.x, s.z, 0.2)) { a *= FIRE_FX.inTele; break; }
        for (const e of tells) if (Math.hypot(s.x - e.x, s.z - e.z) < e.r + FIRE_FX.tellPad) { a *= FIRE_FX.nearTell; break; }
        if (a <= 0.005) continue;
        if (s.minPx) { // DES-045: the art's long side at least minPx CSS px (x S) on any camera / screen
          const k = ppmAt(s.x, s.mode === 'up' ? s.y + s.h / 2 : s.y, s.z), art = s.mode === 'beam' && s.cell === 'ember' ? s.h * (ART.ember.top - ART.ember.bottom) : Math.max(s.w, s.h) * ART[s.cell].w;
          if (k > 0 && art * k < s.minPx * screenS()) { const g = (s.minPx * screenS()) / (art * k); s.w *= g; s.h *= g; }
        }
        // DES-045 §7 (fill): a standing / facing quad drawn as its art's box (+ a soft edge), not the clear cell round it
        const crop = fx45 && (s.mode === 'up' || s.mode === 'face') ? ART[s.cell] : null, M = 0.04;
        const cw = crop ? Math.min(1, crop.w + 2 * M) : 1, cb = crop ? Math.max(0, crop.bottom - M) : 0, ct = crop ? Math.min(1, crop.top + M) : 1;
        const hw = (s.w * cw) / 2;
        if (crop) { // the same art, a smaller quad: x within the art's width, y from its foot to its top
          const R = s.mode === 'face' ? F.r : null, U = s.mode === 'face' ? F.u : null;
          const y0 = s.mode === 'up' ? s.y + s.h * cb : 0, y1 = s.mode === 'up' ? s.y + s.h * ct : 0, v0 = -s.h / 2 + s.h * cb, v1 = -s.h / 2 + s.h * ct;
          const P = (sx: number, top: boolean, o: number) => {
            if (R && U) { const vv = top ? v1 : v0; corners[o] = s.x + R.x * sx + U.x * vv; corners[o + 1] = s.y + R.y * sx + U.y * vv; corners[o + 2] = s.z + R.z * sx + U.z * vv; }
            else { corners[o] = s.x + rx * sx; corners[o + 1] = top ? y1 : y0; corners[o + 2] = s.z + rz * sx; }
          };
          P(-hw, false, 0); P(hw, false, 3); P(hw, true, 6); P(-hw, true, 9);
          const [r, g, b] = lin(s.col), [U0, V0, U1, V1] = uv45(s.cell, s.f ?? 0), du = U1 - U0, dv = V1 - V0;
          batch.quad(corners, [U0 + du * (0.5 - cw / 2), V0 + dv * cb, U0 + du * (0.5 + cw / 2), V0 + dv * ct], r, g, b, Math.min(1, a));
          continue;
        }
        if (s.mode === 'flat') { // on the ground, turned rot round the vertical (the golden cracks)
          const cr = Math.cos(s.rot ?? 0), sr = Math.sin(s.rot ?? 0), ax = cr * hw, az = sr * hw, bx = -sr * (s.h / 2), bz = cr * (s.h / 2);
          corners[0] = s.x - ax - bx; corners[1] = s.y; corners[2] = s.z - az - bz; corners[3] = s.x + ax - bx; corners[4] = s.y; corners[5] = s.z + az - bz;
          corners[6] = s.x + ax + bx; corners[7] = s.y; corners[8] = s.z + az + bz; corners[9] = s.x - ax + bx; corners[10] = s.y; corners[11] = s.z - az + bz;
        } else if (s.mode === 'beam') { // head at (x, y, z), the tail h back along -(dx, dy, dz); turned to the camera round that line
          const dx = s.dx ?? 0, dy = s.dy ?? -1, dz = s.dz ?? 0, tx = s.x - dx * s.h, ty = s.y - dy * s.h, tz = s.z - dz * s.h;
          const vx = cam.x - (s.x + tx) / 2, vy = cam.y - (s.y + ty) / 2, vz = cam.z - (s.z + tz) / 2;
          let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const sl = Math.hypot(sx, sy, sz) || 1; sx *= hw / sl; sy *= hw / sl; sz *= hw / sl;
          if (s.cell === 'ember') { // the streak runs along v: tail at v0, head at v1
            corners[0] = tx - sx; corners[1] = ty - sy; corners[2] = tz - sz; corners[3] = tx + sx; corners[4] = ty + sy; corners[5] = tz + sz;
            corners[6] = s.x + sx; corners[7] = s.y + sy; corners[8] = s.z + sz; corners[9] = s.x - sx; corners[10] = s.y - sy; corners[11] = s.z - sz;
          } else { // a projectile frame runs along u: tail at u0, head at u1
            corners[0] = tx - sx; corners[1] = ty - sy; corners[2] = tz - sz; corners[3] = s.x - sx; corners[4] = s.y - sy; corners[5] = s.z - sz;
            corners[6] = s.x + sx; corners[7] = s.y + sy; corners[8] = s.z + sz; corners[9] = tx + sx; corners[10] = ty + sy; corners[11] = tz + sz;
          }
        } else if (s.mode === 'up') {
          corners[0] = s.x - rx * hw; corners[1] = s.y; corners[2] = s.z - rz * hw;
          corners[3] = s.x + rx * hw; corners[4] = s.y; corners[5] = s.z + rz * hw;
          corners[6] = s.x + rx * hw; corners[7] = s.y + s.h; corners[8] = s.z + rz * hw;
          corners[9] = s.x - rx * hw; corners[10] = s.y + s.h; corners[11] = s.z - rz * hw;
        } else {
          const hh = s.h / 2, R = F.r, U = F.u;
          corners[0] = s.x - R.x * hw - U.x * hh; corners[1] = s.y - R.y * hw - U.y * hh; corners[2] = s.z - R.z * hw - U.z * hh;
          corners[3] = s.x + R.x * hw - U.x * hh; corners[4] = s.y + R.y * hw - U.y * hh; corners[5] = s.z + R.z * hw - U.z * hh;
          corners[6] = s.x + R.x * hw + U.x * hh; corners[7] = s.y + R.y * hw + U.y * hh; corners[8] = s.z + R.z * hw + U.z * hh;
          corners[9] = s.x - R.x * hw + U.x * hh; corners[10] = s.y - R.y * hw + U.y * hh; corners[11] = s.z - R.z * hw + U.z * hh;
        }
        const [r, g, b] = lin(s.col);
        batch.quad(corners, fx45 ? uv45(s.cell, s.f ?? 0) : FIRE_CELL[s.cell] + (s.cell === 'proj' ? (s.f ?? 0) : 0), r, g, b, Math.min(1, a));
      }
    }
    batch.end();
    marks.begin();
    if (w && core.busy && mine()) drawMarks(w);
    marks.end();
  };
  addEventListener('pagehide', () => { batch.dispose(); marks.dispose(); tex?.dispose(); });
  const landed: FireImpact[] = [];
  (window as unknown as Record<string, unknown>).__fireUlt = { refused: () => refused45, pieces: () => ents.length, count: () => batch.n, busy: () => core.busy, bloomHold: () => view.bloomHold, classes: () => [...FIRE_ULT_LOOKS], impacts: () => landed.slice(-32), onImpact: onMeteorImpact };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { inner.onRun(w); core.clear(); world = w; lockId = 0; view.bloomHold = false; },
    // the clock also moves on every step (as if alpha = 1), so a frame drawn without beforeRender (QA, a still frame) is current
    afterStep(w: World, events: readonly SimEvent[]) {
      inner.afterStep(w, events); world = w; rt = w.tick - 1;
      for (const e of events) if (e.t === 'action-start' && e.kind === 'lumen_loom') { // the locked monster: the enemy on the sim's burst point
        lockId = 0;
        if (e.tx !== undefined) { let best = 1.2; for (const a of w.actors) if (a.kind !== 'player' && a.alive) { const d = Math.hypot(a.x - e.tx, a.z - e.tz!); if (d < best) { best = d; lockId = a.id; } } }
      }
      const hits = core.observe(events);
      if (hits.length && mine()) for (const h of hits) { landed.push(h); if (landed.length > 64) landed.shift(); for (const fn of followers) fn(h); }
    },
    beforeRender(w: World, alpha: number, dt: number) { inner.beforeRender(w, alpha, dt); world = w; rt = w.tick - 2 + alpha; if (fx45) view.bloomHold = core.showing(rt) && mine(); },
  };
}
