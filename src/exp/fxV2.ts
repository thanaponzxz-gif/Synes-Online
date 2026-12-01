// P-AB "Prismatic Flow" VFX v2 prototype in the game: `?fx=v2` on the ninja ruleset (dev server / the Seyrin test build only:
// main.ts imports this module under NINJA_OK). NOT an approved design: candidates for team A (ADR-007; REQ-016 style 3 =
// geometry + Kenney CC0 atlas; `&fxstyle=1` = geometry only). Render only (ADR-002): reads sim events / state, never answers.
// Draw calls: `?fx=v2` REPLACES the REQ-016 `layered-fx` batch with this one (`fx-v2`), so the player VFX stay at the same
// count as the default game: ninja-fx +1, fx-v2 +1 (only while something is drawn), ninja-fx-notes +0/+1. DES-007 §3.4 ceiling
// +5 Medium / +3 Low is not moved. renderOrder 4 with depth test, depthWrite off: under ninja-fx (5) and under every enemy
// warning (renderOrder 10, no depth test), so a telegraph always draws on top (ADR-005).
// One batch for everything: position + RGBA colour + uv; premultiplied blending (src One, dst OneMinusSrcAlpha) so a vertex can be
// normal-blended (alpha) or additive light in the same draw call. Plain shapes sample the atlas' white patch.
// Cap: V2_TIERS[tier].cap triangles (Low 1400 / Medium 2800 / High 3600, ค่าทดลอง รอทีม A), this batch's own; the buffer is
// allocated once at the High size. Flags: &storm=A|B|C (skill 2 look), &fxstyle=1, &afterimage=1 (DES-007 §3.4 conflict, opt-in),
// &fxhooks=1 (timeline phase events for audio).
import {
  Box3, BufferAttribute, BufferGeometry, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial,
  TextureLoader, NoColorSpace, Vector3, type Object3D, type Scene, type Texture,
} from 'three';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import type { View } from '../render/view.ts';
import { Facing } from '../render/vfxskill.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { WHITE_U, WHITE_V, PAL, type RGB, type V2Sink, type V2Cam } from './fxV2Prims.ts';
import { V2_TIERS, type V2TierId, type AoeVariant } from './fxV2Concepts.ts';
import { FxV2Core, type PhaseHook } from './fxV2Core.ts';
import { KIT, KIT_FILES, type KitMesh } from './fxV2Kit.ts';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const ATLAS_URL = './assets/exp/fx/vfx_prismatic_atlas_v01.png';
/** linear-light gain of an alpha (sRGB-like curve): a premultiplied colour c * a^2.2 looks like c blended at alpha a after the
 *  shader's sRGB encode (normal blending in three.js happens on encoded values) */
const GAM = new Float32Array(256).map((_, i) => Math.pow(i / 255, 2.2));

/** the one dynamic mesh of v2 (sink for every primitive) */
export class FxV2Batch implements V2Sink {
  readonly mesh: Mesh; readonly maxTris: number; capTris: number; tex: boolean;
  private pos: Float32Array; private col: Float32Array; private uv: Float32Array; private geo = new BufferGeometry(); n = 0;
  /** triangles refused because the cap was reached (QA) */ refused = 0;
  constructor(scene: Scene | null, maxTris: number, order: number, atlas: Texture | null) {
    this.maxTris = maxTris; this.capTris = maxTris; this.tex = !!atlas;
    this.pos = new Float32Array(maxTris * 9); this.col = new Float32Array(maxTris * 12); this.uv = new Float32Array(maxTris * 6);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('uv', new BufferAttribute(this.uv, 2).setUsage(DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const mat = new MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, fog: false, forceSinglePass: true,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      ...(atlas ? { map: atlas, alphaMap: atlas } : {}),
    });
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.mesh.name = 'fx-v2';
    scene?.add(this.mesh);
  }
  begin() { this.n = 0; this.refused = 0; }
  room(k: number) { if (this.n / 3 + k <= this.capTris) return true; this.refused += k; return false; }
  v(x: number, y: number, z: number, c: RGB, a: number, add: number) { this.vt(x, y, z, c, a, add, WHITE_U, WHITE_V); }
  vt(x: number, y: number, z: number, c: RGB, a: number, add: number, u: number, v: number) {
    const i = this.n++, p = i * 3, q = i * 4, w = i * 2, al = a < 0 ? 0 : a > 1 ? 1 : a, g = GAM[(al * 255 + 0.5) | 0];
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z;
    this.col[q] = c.r * g; this.col[q + 1] = c.g * g; this.col[q + 2] = c.b * g; this.col[q + 3] = g * (1 - (add < 0 ? 0 : add > 1 ? 1 : add));
    this.uv[w] = u; this.uv[w + 1] = v;
  }
  end() {
    const n = this.n - (this.n % 3);
    this.geo.setDrawRange(0, n);
    const pa = this.geo.attributes.position as BufferAttribute, ca = this.geo.attributes.color as BufferAttribute, ua = this.geo.attributes.uv as BufferAttribute;
    pa.clearUpdateRanges(); ca.clearUpdateRanges(); ua.clearUpdateRanges();
    if (n > 0) { pa.addUpdateRange(0, n * 3); ca.addUpdateRange(0, n * 4); ua.addUpdateRange(0, n * 2); pa.needsUpdate = ca.needsUpdate = ua.needsUpdate = true; }
    this.mesh.visible = n > 0;
  }
  get tris() { return (this.n / 3) | 0; }
  dispose() { this.geo.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.removeFromParent(); }
}

/** load the Kenney atlas (null when it is missing: the batch then draws style 1, geometry only) */
export async function loadAtlas(url = ATLAS_URL): Promise<Texture | null> {
  try {
    const t = await new TextureLoader().loadAsync(url);
    t.colorSpace = NoColorSpace; // a coverage mask, not a colour
    t.anisotropy = 1;
    return t;
  } catch (err) { console.warn('fx-v2: atlas not loaded, geometry only', err); return null; }
}

/** load the Codex CX-V mesh kit pieces the prototype uses into KIT (plain triangle lists; nothing is added to the scene). A file that
 *  fails is skipped: its callers draw their geometric fallback. */
export async function loadKit(dir = './assets/exp/fx/kit/'): Promise<number> {
  const loader = new GLTFLoader();
  const take = (o: Object3D): KitMesh | null => {
    const g = (o as Mesh).geometry as BufferGeometry | undefined; if (!g) return null;
    const pos = g.getAttribute('position'), col = g.getAttribute('color'), uv = g.getAttribute('uv'), idx = g.index;
    if (!pos) return null;
    const n = idx ? idx.count : pos.count, P = new Float32Array(n * 3), A = new Float32Array(n), U = new Float32Array(n), V = new Float32Array(n), v = new Vector3();
    o.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) {
      const j = idx ? idx.getX(i) : i;
      v.fromBufferAttribute(pos as BufferAttribute, j).applyMatrix4(o.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
      A[i] = col ? (col.itemSize === 4 ? col.getW(j) : 1) * (0.2126 * col.getX(j) + 0.7152 * col.getY(j) + 0.0722 * col.getZ(j)) : 1;
      U[i] = uv ? uv.getX(j) : 0; V[i] = uv ? uv.getY(j) : 0;
    }
    return { n, p: P, a: A, u: U, v: V };
  };
  let ok = 0;
  await Promise.all(Object.entries(KIT_FILES).map(async ([key, file]) => {
    try {
      const gltf = await loader.loadAsync(dir + file + '.glb'), root = gltf.scene;
      root.position.set(0, 0, 0); root.updateMatrixWorld(true);
      const meshes: Object3D[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o); });
      if (key === 'rune_ring') meshes.sort((a, b) => a.name.localeCompare(b.name)).forEach((o, i) => { const m = take(o); if (m) KIT['rune_ring_' + i] = m; });
      else { const m = meshes[0] ? take(meshes[0]) : null; if (m) KIT[key] = m; }
      ok++;
    } catch (err) { console.warn('fx-v2: kit piece not loaded', file, err); }
  }));
  return ok;
}

// ------------------------------------------------------------------ afterimage (opt-in `&afterimage=1`)
// DES-007 §3.4 forbids a copy of the whole character and "vanishing to show invulnerability"; owner P0 order (d) asks for
// afterimages in the ult. This is the cheapest form: no mesh clone, no skinned copy, +0 draw calls. The world positions of the
// body's bones (or, with no skeleton, three points up the placeholder) are kept every 2 ticks while dodging / during the ult's
// pulses, and drawn as soft violet strokes fading over 8 ticks in the same batch. Listed as a conflict for team A.
class Ghosts {
  private segs = new Float32Array(4 * 28 * 6); private n = new Int32Array(4); private at = new Float64Array(4).fill(-1e9); private next = 0;
  private bones = new WeakMap<Object3D, Object3D[]>(); private v = new Vector3(); private w = new Vector3();
  last = -1e9;
  capture(root: Object3D | null, t: number, px: number, pz: number, top: number) {
    const g = this.next; this.next = (this.next + 1) % 4; this.at[g] = t; this.last = t;
    let k = 0; const S = this.segs, o = g * 28 * 6;
    let list = root ? this.bones.get(root) : undefined;
    if (root && !list) { list = []; root.traverse((b) => { if ((b as { isBone?: boolean }).isBone && b.parent && (b.parent as { isBone?: boolean }).isBone) list!.push(b); }); this.bones.set(root, list); }
    if (list && list.length) {
      for (const b of list) {
        if (k >= 28) break;
        b.getWorldPosition(this.v); b.parent!.getWorldPosition(this.w);
        const d = this.v.distanceTo(this.w); if (d < 0.05 || d > 0.8) continue;
        S.set([this.w.x, this.w.y, this.w.z, this.v.x, this.v.y, this.v.z], o + k * 6); k++;
      }
    }
    if (k === 0) { // no skeleton (the placeholder): legs, body, head as three strokes
      const h = Math.max(1.2, top);
      S.set([px, 0.1, pz, px, h * 0.45, pz], o); S.set([px, h * 0.45, pz, px, h * 0.78, pz], o + 6); S.set([px, h * 0.8, pz, px, h * 0.98, pz], o + 12); k = 3;
    }
    this.n[g] = k;
  }
  draw(s: V2Sink, cam: V2Cam, t: number) {
    for (let g = 0; g < 4; g++) {
      const age = t - this.at[g]; if (age < 0 || age > 8) continue;
      const a = 0.42 * (1 - age / 8), o = g * 28 * 6, S = this.segs;
      for (let i = 0; i < this.n[g]; i++) {
        const j = o + i * 6, ax = S[j], ay = S[j + 1], az = S[j + 2], bx = S[j + 3], by = S[j + 4], bz = S[j + 5];
        let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        let sx = dy * cam.fz - dz * cam.fy, sy = dz * cam.fx - dx * cam.fz, sz = dx * cam.fy - dy * cam.fx; const sl = Math.hypot(sx, sy, sz) || 1;
        const w = 0.07; sx = (sx / sl) * w; sy = (sy / sl) * w; sz = (sz / sl) * w;
        if (!s.room(4)) return;
        // centre bright (lavender light), edges clear
        s.v(ax - sx, ay - sy, az - sz, PAL.violet, 0, 0.6); s.v(bx - sx, by - sy, bz - sz, PAL.violet, 0, 0.6); s.v(bx, by, bz, PAL.lavender, a, 0.6);
        s.v(ax - sx, ay - sy, az - sz, PAL.violet, 0, 0.6); s.v(bx, by, bz, PAL.lavender, a, 0.6); s.v(ax, ay, az, PAL.lavender, a, 0.6);
        s.v(ax, ay, az, PAL.lavender, a, 0.6); s.v(bx, by, bz, PAL.lavender, a, 0.6); s.v(bx + sx, by + sy, bz + sz, PAL.violet, 0, 0.6);
        s.v(ax, ay, az, PAL.lavender, a, 0.6); s.v(bx + sx, by + sy, bz + sz, PAL.violet, 0, 0.6); s.v(ax + sx, ay + sy, az + sz, PAL.violet, 0, 0.6);
      }
    }
  }
}

export interface FxV2Options { aoe: AoeVariant; style: 1 | 3; afterimage: boolean; hooks: boolean; kit: boolean; }
export const optionsFrom = (Q: URLSearchParams): FxV2Options => ({
  aoe: (['A', 'B', 'C'] as const).find((v) => v === (Q.get('storm') ?? '').toUpperCase()) ?? 'A',
  style: Q.get('fxstyle') === '1' ? 1 : 3, afterimage: Q.get('afterimage') === '1', hooks: Q.get('fxhooks') === '1', kit: Q.get('fxkit') !== '0',
});

export async function withFxV2(view: View, inner: SeyrinHero, opt: FxV2Options): Promise<SeyrinHero> {
  const [atlas] = await Promise.all([opt.style === 3 ? loadAtlas() : null, opt.kit ? loadKit() : 0]);
  const tierOf = (): V2TierId => view.q.tier;
  const buf = new FxV2Batch(view.scene, V2_TIERS.high.cap, 4, atlas);
  const core = new FxV2Core(V2_TIERS[tierOf()]);
  core.aoe = opt.aoe; core.hooks = opt.hooks;
  const ghosts = opt.afterimage ? new Ghosts() : null;
  const F = new Facing(), cam: V2Cam = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: -1 };
  const box = new Box3(), a = new Vector3(), b = new Vector3(), at = { x: 0, z: 0, top: 0, r: 0 }, tops = new WeakMap<Object3D, number>();
  let world: World | null = null, t = 0, on = true, dodging = false;
  const hookListeners: ((h: PhaseHook) => void)[] = [];
  const actorAt = (id: number) => {
    const m = view.actorModel(id), root = m?.parent;
    if (!m || !root || !world) return null;
    const actor = world.actors.find((e) => e.id === id);
    const shown = view.actorTopM.get(id); // an actor drawn by another module (the crab): the top of what is shown
    let top = shown;
    if (top === undefined) { let tt = tops.get(m); if (tt === undefined) { tt = box.setFromObject(m).max.y - m.position.y; tops.set(m, tt); } top = tt + m.position.y; }
    at.x = root.position.x; at.z = root.position.z; at.top = top; at.r = actor?.r ?? 0.45;
    return at;
  };
  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    buf.begin();
    if (world && on) {
      core.tier = V2_TIERS[tierOf()]; buf.capTris = core.tier.cap; buf.tex = !!atlas;
      F.from(view.camera);
      cam.rx = F.r.x; cam.ry = F.r.y; cam.rz = F.r.z; cam.ux = F.u.x; cam.uy = F.u.y; cam.uz = F.u.z; cam.fx = F.f.x; cam.fy = F.f.y; cam.fz = F.f.z;
      const sockets = inner.blade?.();
      if (sockets) { sockets[0].getWorldPosition(a); sockets[1].getWorldPosition(b); core.blade(t, a.x, a.y, a.z, b.x, b.y, b.z); }
      if (ghosts) {
        const nw = world as unknown as NinjaWorld, ult = nw.ns.action?.kind === 'lumen_loom';
        if ((dodging || ult) && t - ghosts.last >= 2) { const p = actorAt(world.player.id), m = view.playerModel(world); ghosts.capture(m?.parent ?? null, t, p?.x ?? world.player.x, p?.z ?? world.player.z, p?.top ?? 1.4); }
        ghosts.draw(buf, cam, t);
      }
      core.draw(buf, t, cam, actorAt, world.player);
      if (core.hookQueue.length) {
        for (const h of core.hookQueue) { for (const l of hookListeners) l(h); dispatchEvent(new CustomEvent('synes-fx-phase', { detail: h })); }
        core.hookQueue.length = 0;
      }
    }
    buf.end();
    stats.tris = buf.tris; stats.maxTris = Math.max(stats.maxTris, buf.tris); stats.refused += buf.refused;
  };
  const stats = { tris: 0, maxTris: 0, refused: 0 };
  (window as unknown as Record<string, unknown>).__fxV2 = {
    snapshot: () => ({ kit: Object.keys(KIT).length, tris: stats.tris, maxTris: stats.maxTris, refused: stats.refused, cap: buf.capTris, tier: core.tier.id, atlas: !!atlas, style: opt.style, aoe: core.aoe, afterimage: !!ghosts, last: { ...core.last }, visible: buf.mesh.visible }),
    /** QA: draw calls / triangles of this very frame with and without the v2 batch */
    calls: () => {
      const r = view.renderer, was = on, n = () => { r.render(view.scene, view.camera); return { calls: r.info.render.calls, tris: r.info.render.triangles, programs: r.info.programs?.length ?? 0, textures: r.info.memory.textures }; };
      on = true; const withFx = n(); on = false; const without = n(); on = was; r.render(view.scene, view.camera);
      return { withFx, without };
    },
    set: (v: boolean) => { on = v; },
    aoe: (v: AoeVariant) => { core.aoe = v; },
    resetStats: () => { stats.maxTris = 0; stats.refused = 0; },
    set hooks(v: boolean) { core.hooks = v; },
    onPhase: (fn: (h: PhaseHook) => void) => { hookListeners.push(fn); core.hooks = true; },
  };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w) { world = w; core.reset(); inner.onRun(w); },
    afterStep(w, events: readonly SimEvent[]) {
      inner.afterStep(w, events);
      const tick = w.tick - 1, nw = w as unknown as NinjaWorld;
      dodging = nw.ns.action?.kind === 'dodge';
      core.tick(tick); core.observe(events, w.player.x, w.player.z); core.player(tick, w.player.x, w.player.z, dodging);
    },
    beforeRender(w, alpha, dt) { world = w; t = w.tick - 2 + alpha; inner.beforeRender(w, alpha, dt); },
  };
}
