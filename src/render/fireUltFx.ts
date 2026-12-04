// DES-040 §1 / DES-041 (owner 2026-12-05: meteors onto the locked monster): the red fire ult on screen. main.ts wraps the hero hooks with it
// (`?fireult=0` = the older ult pictures). Picture only: it reads the sim's events after each step and never writes the sim.
// One draw call while the fire shows (one dynamic quad batch over atlas v02: Kenney CC0 cells + the Elemental Magic LITE projectile,
// normal blending, depth-sorted), none after. onMeteorImpact() tells a follower (the sound lane) every meteor landing.
// Under the warnings: renderOrder 6 with depth test vs the telegraphs' 10 without (ADR-005); inside a warning the fire drops to 15 %,
// and around an enemy that is winding up an attack to 30 %, so neither a ring nor a ring-less tell is ever hidden by it.
// The older layers (ninjaFx, the layered batch, the knight / mage sprites, the mage's grand effects) leave their own ult out for the
// bodies in FIRE_ULT_LOOKS; everything else they draw (combo, skills 1-3, sparks) is unchanged.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, NormalBlending, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { SimEvent, World } from '../../shared/sim/world.ts';
import type { View } from './view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { Facing } from './vfxskill.ts';
import { FireUltCore, FIRE_ULT, FIRE_CELL, type FireSprite, type FireImpact } from './fireUlt.ts';
import { FIRE_ULT_LOOKS, fireUltLook } from '../exp/kaykitFx.ts';

const ATLAS = `${import.meta.env.BASE_URL}assets/fx/kenney/fx_fire_ult_atlas_v02.png`;
/** atlas v02: 1024 x 640; indexes 0-7 = Kenney cells of 256 px (4 x 2), 8-15 = the projectile frames of 128 px in the row at y 512 */
const AW = 1024, AH = 640;
function cellRect(i: number): [u0: number, v0: number, u1: number, v1: number] {
  const e = 1 / 1024;
  if (i < 8) { const cx = i % 4, cy = Math.floor(i / 4); return [(cx * 256) / AW + e, 1 - ((cy + 1) * 256) / AH + e, ((cx + 1) * 256) / AW - e, 1 - (cy * 256) / AH - e]; }
  const f = i - 8; return [(f * 128) / AW + e, 1 - 640 / AH + e, ((f + 1) * 128) / AW - e, 1 - 512 / AH - e];
}
/** DES-041: one call per meteor landing (its sim tick, where, which wave, main / extra, the big last one), for a sound or any follower.
 *  The sim's own `attack-pulse` of the ult (kind lumen_loom) marks the same three moments. Returns an unsubscribe. */
const followers = new Set<(e: FireImpact) => void>();
export function onMeteorImpact(fn: (e: FireImpact) => void): () => void { followers.add(fn); return () => { followers.delete(fn); }; }
/** the classes whose ult is the fire (DES-040 §1: the knight first, then the same style for every class) */
export const FIRE_ULT_CLASSES = ['knight', 'barbarian', 'ranger', 'rogue', 'rogue_hooded', 'mage'] as const;
export const FIRE_FX = { order: 6, inTele: 0.15, nearTell: 0.3, tellPad: 0.8 } as const;

class FireBatch {
  readonly mesh: Mesh; private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private geo = new BufferGeometry(); n = 0; private cap: number;
  constructor(view: View, tex: Texture, cap: number) {
    this.cap = cap;
    this.pos = new Float32Array(cap * 18); this.uv = new Float32Array(cap * 12); this.col = new Float32Array(cap * 24);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('uv', new BufferAttribute(this.uv, 2).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const mat = new MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, fog: false,
      toneMapped: false, blending: NormalBlending, forceSinglePass: true });
    const m = new Mesh(this.geo, mat);
    this.mesh = m; m.frustumCulled = false; m.renderOrder = FIRE_FX.order; m.visible = false; m.name = 'fire-ult'; view.scene.add(m);
  }
  begin() { this.n = 0; }
  /** corners: bottom-left, bottom-right, top-right, top-left (12 numbers) = uv (u0 v0), (u1 v0), (u1 v1), (u0 v1); cell = atlas index */
  quad(c: Float32Array | number[], cell: number, r: number, g: number, b: number, a: number) {
    if (this.n >= this.cap) return;
    const o = this.n * 18, uo = this.n * 12, co = this.n * 24; this.n++;
    const order = [0, 1, 2, 0, 2, 3], [u0, v0, u1, v1] = cellRect(cell), U = [u0, u1, u1, u0], V = [v0, v0, v1, v1];
    for (let k = 0; k < 6; k++) {
      const i = order[k]; this.pos[o + k * 3] = c[i * 3]; this.pos[o + k * 3 + 1] = c[i * 3 + 1]; this.pos[o + k * 3 + 2] = c[i * 3 + 2];
      this.uv[uo + k * 2] = U[i]; this.uv[uo + k * 2 + 1] = V[i];
      this.col[co + k * 4] = r; this.col[co + k * 4 + 1] = g; this.col[co + k * 4 + 2] = b; this.col[co + k * 4 + 3] = a;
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

export async function withFireUlt(view: View, inner: SeyrinHero): Promise<SeyrinHero> {
  for (const c of FIRE_ULT_CLASSES) FIRE_ULT_LOOKS.add(c);
  const tex = await new TextureLoader().loadAsync(ATLAS).catch(() => null);
  if (!tex) { FIRE_ULT_LOOKS.clear(); return inner; } // no atlas: the older ult pictures stay
  tex.colorSpace = SRGBColorSpace;
  const core = new FireUltCore(view.q.tier === 'low'), batch = new FireBatch(view, tex, FIRE_ULT.cap.medium), F = new Facing(), C = new Color();
  const cols = new Map<number, [number, number, number]>();
  const lin = (hex: number) => { let v = cols.get(hex); if (!v) { C.setHex(hex); v = [C.r, C.g, C.b]; cols.set(hex, v); } return v; };
  const corners = new Float32Array(12), order: { s: FireSprite; d: number }[] = [];
  let world: World | null = null, rt = 0;
  const mine = () => fireUltLook(inner.look?.());

  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    batch.begin();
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
        const hw = s.w / 2;
        if (s.mode === 'beam') { // head at (x, y, z), the tail h back along -(dx, dy, dz); turned to the camera round that line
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
        batch.quad(corners, FIRE_CELL[s.cell] + (s.cell === 'proj' ? (s.f ?? 0) : 0), r, g, b, Math.min(1, a));
      }
    }
    batch.end();
  };
  addEventListener('pagehide', () => { batch.dispose(); tex.dispose(); });
  const landed: FireImpact[] = [];
  (window as unknown as Record<string, unknown>).__fireUlt = { count: () => batch.n, busy: () => core.busy, classes: () => [...FIRE_ULT_LOOKS], impacts: () => landed.slice(-32), onImpact: onMeteorImpact };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { inner.onRun(w); core.clear(); world = w; },
    // the clock also moves on every step (as if alpha = 1), so a frame drawn without beforeRender (QA, a still frame) is current
    afterStep(w: World, events: readonly SimEvent[]) {
      inner.afterStep(w, events); world = w; rt = w.tick - 1;
      const hits = core.observe(events);
      if (hits.length && mine()) for (const h of hits) { landed.push(h); if (landed.length > 64) landed.shift(); for (const fn of followers) fn(h); }
    },
    beforeRender(w: World, alpha: number, dt: number) { inner.beforeRender(w, alpha, dt); world = w; rt = w.tick - 2 + alpha; },
  };
}
