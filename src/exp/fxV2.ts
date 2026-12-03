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
// allocated once at the High size. Flags: &storm=A|B|C (skill 2 look; A, Prismatic Meteor Rain, is the default: DES-023 V2), &fxstyle=1,
// &streaks=1 (abstract motion streaks, opt-in; the humanoid afterimage of round 1 is removed: DES-023 V4), &fxhooks=1 (timeline phase
// events for audio). Whose look it is (DES-023 V10): the Prismatic Flow identity is Seyrin's. A KayKit body keeps the REQ-016 effects
// it had (the layered-fx batch, kept for it here); v2 draws nothing for it.
import {
  Box3, BufferAttribute, BufferGeometry, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial,
  TextureLoader, NoColorSpace, RepeatWrapping, Vector3, Vector4, type Object3D, type Scene, type Texture,
} from 'three';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import type { View } from '../render/view.ts';
import { Facing } from '../render/vfxskill.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { WHITE_U, WHITE_V, PAL, type RGB, type V2Sink, type V2Cam } from './fxV2Prims.ts';
import { V2_TIERS, type V2TierId, type AoeVariant } from './fxV2Concepts.ts';
import { FxV2Core, type PhaseHook } from './fxV2Core.ts';
import { KIT, KIT_FILES, buildSoftKit, type KitMesh } from './fxV2Kit.ts';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const ATLAS_URL = './assets/exp/fx/vfx_prismatic_atlas_v01.png';
/** DES-023 X1 (reserved orange / red): the batch is a TRUE normal blend, out = enc(colour) * a + scene * (1 - a). The vertex carries the plain colour and the
 *  plain alpha; the fragment shader premultiplies AFTER the sRGB encode. (Until round 3 the batch wrote rgb = c * a^2.2 and alpha = a^2.2: after the sRGB encode
 *  that is c_enc * a of light but only a^2.2 of occlusion, i.e. an additive glow at low alpha, which pushed dark brown / gold materials into the warning's
 *  hue band: QA 2026-12-02, class 3 = 5-47 px per frame.) `ADD_GAIN` is kept for the API: 0 = no layer adds light on top of the scene (the `add` argument of
 *  a vertex is ignored). */
export const ADD_GAIN = 0;
const SHIELD_MAX = 6, SHIELD_KEEP = 0.05;
export interface ShieldTele { shape: 'circle' | 'cone' | 'line'; x: number; z: number; dx: number; dz: number; r: number; w: number; cos: number }
/** 1 outside every telegraph, `keep` deep inside, a 0.4 m ramp across the edge (the CPU twin of SHIELD_GLSL) */
export function telegraphShield(tele: readonly ShieldTele[], n: number, keep: number, x: number, z: number): number {
  let f = 1;
  for (let i = 0; i < n; i++) {
    const t = tele[i], rx = x - t.x, rz = z - t.z; let d: number; // metres outside the shape (< 0 inside)
    if (t.shape === 'circle') d = Math.hypot(rx, rz) - t.r;
    else {
      const a = rx * t.dx + rz * t.dz, b = -rx * t.dz + rz * t.dx;
      if (t.shape === 'line') d = Math.max(-a, a - t.r, Math.abs(b) - t.w / 2);
      else { const h = Math.hypot(a, b); d = t.cos < 0 ? h - t.r : a >= t.cos * h ? h - t.r : 0.6; }
    }
    if (d < 0.2) { const u = d <= -0.2 ? 0 : (d + 0.2) / 0.4; f = Math.min(f, keep + (1 - keep) * u); }
  }
  return f;
}
/** DES-023 X1: the soft edge of an effect never tints. A violet / lavender fringe at low alpha pulls a gold-edge material (hue 39-41 deg) into the warning's
 *  hue band (<= 39 deg), while a neutral light does not move its hue. So below alpha ~0.3 (premultiplied gain) the colour fades to its own luminance:
 *  cores keep their colour, halos and antialiased edges are neutral light, and the faintest tail (gain < 0.1: an extra < ~8% of the scene) is cut, because a
 *  few percent of light is exactly what lifts a dark brown trunk (V 0.42) over the warning's V >= 0.5 line. */
const FRINGE_GLSL = `float fa = gl_FragColor.a; if (vFxX < 0.5) { float ga = pow(fa, 2.2); float fl = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)); float fw = 1.0 - smoothstep(0.02, 0.3, ga); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(fl), fw * 0.9); fa *= smoothstep(0.1, 0.3, ga); } gl_FragColor = vec4(gl_FragColor.rgb * fa, fa);
`;
const SHIELD_GLSL = `uniform vec4 uSA[${SHIELD_MAX}]; uniform vec4 uSB[${SHIELD_MAX}]; uniform float uSN; uniform float uSKeep;
float fxShield(vec2 p) {
  float f = 1.0;
  for (int i = 0; i < ${SHIELD_MAX}; i++) {
    if (float(i) >= uSN) break;
    vec4 A = uSA[i]; vec4 B = uSB[i]; vec2 r = p - A.yz; float d;
    if (A.x < 0.5) d = length(r) - A.w;
    else {
      float a = dot(r, B.xy); float b = -r.x * B.y + r.y * B.x;
      if (A.x < 1.5) d = max(max(-a, a - A.w), abs(b) - B.z * 0.5);
      else { float h = length(r); d = B.z < 0.0 ? h - A.w : (a >= B.z * h ? h - A.w : 0.6); }
    }
    if (d < 0.2) { float u = clamp((d + 0.2) / 0.4, 0.0, 1.0); f = min(f, uSKeep + (1.0 - uSKeep) * u); }
  }
  return f;
}
`;
/** the one dynamic mesh of v2 (sink for every primitive) */
export class FxV2Batch implements V2Sink {
  readonly mesh: Mesh; readonly maxTris: number; capTris: number; tex: boolean; exact = false;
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
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uni);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFxW;\nvarying float vFxX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFxW = position; vFxX = uv.x > 2.0 ? 1.0 : 0.0;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFxW;\nvarying float vFxX;\n' + SHIELD_GLSL).replace('#include <dithering_fragment>', FRINGE_GLSL + 'gl_FragColor *= fxShield(vFxW.xz);\n#include <dithering_fragment>');
    };
    mat.customProgramCacheKey = () => 'fx-v2-shield';
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.mesh.name = 'fx-v2';
    scene?.add(this.mesh);
  }
  /** the enemy telegraphs on screen this frame (<= 6), uploaded as shader uniforms: the fragment shader dims the effect inside a telegraph (to
   *  `shieldKeep`) with a 0.4 m ramp across its edge, per PIXEL (a big ground quad has its vertices outside the warning and its pixels inside), so a
   *  landing flash or a rain streak never washes the warning's colour (DES-007: the warning reads over every effect). `telegraphShield` is the same
   *  maths on the CPU (the tests); SHIELD_GLSL mirrors it. */
  private uni = { uSA: { value: Array.from({ length: SHIELD_MAX }, () => new Vector4()) }, uSB: { value: Array.from({ length: SHIELD_MAX }, () => new Vector4()) }, uSN: { value: 0 }, uSKeep: { value: SHIELD_KEEP } };
  private shN = 0;
  private cpu: ShieldTele[] = [];
  setShield(tele: readonly ShieldTele[]) {
    const n = Math.min(tele.length, SHIELD_MAX); this.shN = n; this.uni.uSN.value = n;
    for (let i = 0; i < n; i++) {
      const t = tele[i], k = t.shape === 'circle' ? 0 : t.shape === 'line' ? 1 : 2;
      this.uni.uSA.value[i].set(k, t.x, t.z, t.r); this.uni.uSB.value[i].set(t.dx, t.dz, k === 1 ? t.w : t.cos, 0);
      this.cpu[i] = t;
    }
  }
  /** the shield factor at (x, z) now (tests / QA) */
  shieldAt(x: number, z: number) { return telegraphShield(this.cpu, this.shN, this.uni.uSKeep.value, x, z); }
  begin() { this.n = 0; this.refused = 0; this.shN = 0; this.uni.uSN.value = 0; }
  room(k: number) { if (this.n / 3 + k <= this.capTris) return true; this.refused += k; return false; }
  v(x: number, y: number, z: number, c: RGB, a: number, add: number) { this.vt(x, y, z, c, a, add, WHITE_U, WHITE_V); }
  vt(x: number, y: number, z: number, c: RGB, a: number, add: number, u: number, v: number) {
    const i = this.n++, p = i * 3, q = i * 4, w = i * 2, al = a < 0 ? 0 : a > 1 ? 1 : a;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z;
    this.col[q] = c.r; this.col[q + 1] = c.g; this.col[q + 2] = c.b; this.col[q + 3] = al; void add;
    this.uv[w] = this.exact ? u + 4 : u; this.uv[w + 1] = v; // +4 = 'exact' flag (the atlas wraps: the same texel), read by the vertex shader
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
    t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; // a coverage mask, not a colour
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
  buildSoftKit(); // ring_flat / star -> the soft-edge versions (DES-023 V9)
  return ok;
}

export interface FxV2Options { aoe: AoeVariant; style: 1 | 3; streaks: boolean; hooks: boolean; kit: boolean; /** draw on a KayKit body too (`&fxbody=any`; Seyrin was cut from the game 2026-12-03) */ anyBody?: boolean; }
/** A Prismatic Meteor Rain is the default storm (DES-023 V2); `&storm=B|C` still picks the others. There is no `afterimage` option any more (DES-023 V4). */
export const DEFAULT_STORM: AoeVariant = 'A';
export const optionsFrom = (Q: URLSearchParams): FxV2Options => ({
  aoe: (['A', 'B', 'C'] as const).find((v) => v === (Q.get('storm') ?? '').toUpperCase()) ?? DEFAULT_STORM,
  style: Q.get('fxstyle') === '1' ? 1 : 3, streaks: Q.get('streaks') === '1', hooks: Q.get('fxhooks') === '1', kit: Q.get('fxkit') !== '0', anyBody: Q.get('fxbody') === 'any',
});
/** DES-023 V10: the Prismatic Flow look is Seyrin's. `SeyrinHero.look()` is a KayKit adventurer's id, or null for Seyrin (and the placeholder
 *  that stands in for her): only that gets v2. A KayKit body keeps its REQ-016 effects; whether it may share the look later is team A's call. */
export const isSeyrinLook = (look: string | null | undefined) => !look;

export async function withFxV2(view: View, hero: SeyrinHero, opt: FxV2Options): Promise<SeyrinHero> {
  const [atlas] = await Promise.all([opt.style === 3 ? loadAtlas() : null, opt.kit ? loadKit() : 0]);
  // KayKit bodies keep the REQ-016 layered effects (DES-023 V10); the layered batch is hidden whenever Seyrin is on screen and v2 draws instead
  const inner = (await import('./vfxLayered.ts')).withLayeredFx(view, hero);
  const layeredMesh = view.scene.getObjectByName('layered-fx') ?? null;
  const tierOf = (): V2TierId => view.q.tier;
  const buf = new FxV2Batch(view.scene, V2_TIERS.high.cap, 4, atlas);
  const core = new FxV2Core(V2_TIERS[tierOf()]);
  core.aoe = opt.aoe; core.hooks = opt.hooks; core.streaks = opt.streaks;
  const F = new Facing(), cam: V2Cam = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: -1, ex: 0, ey: 4.5, ez: 5.5, focal: 438, S: 1 };
  const box = new Box3(), a = new Vector3(), b = new Vector3(), at = { x: 0, z: 0, top: 0, r: 0 }, tops = new WeakMap<Object3D, number>();
  let world: World | null = null, t = 0, on = true, dodging = false, seyrinOn = true;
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
    seyrinOn = !!opt.anyBody || isSeyrinLook(inner.look?.());
    if (layeredMesh && seyrinOn) layeredMesh.visible = false; // v2 draws Seyrin's effects; the layered batch only dresses a KayKit body
    if (world && on && seyrinOn) {
      core.tier = V2_TIERS[tierOf()]; buf.capTris = core.tier.cap; buf.tex = !!atlas;
      F.from(view.camera);
      cam.rx = F.r.x; cam.ry = F.r.y; cam.rz = F.r.z; cam.ux = F.u.x; cam.uy = F.u.y; cam.uz = F.u.z; cam.fx = F.f.x; cam.fy = F.f.y; cam.fz = F.f.z;
      const cv = view.renderer.domElement, ch = cv.clientHeight || 390, cw = cv.clientWidth || 844;
      cam.ex = view.camera.position.x; cam.ey = view.camera.position.y; cam.ez = view.camera.position.z;
      cam.focal = ch / 2 / Math.tan((view.camera.fov * Math.PI) / 360); cam.S = Math.min(1.25, Math.max(0.85, Math.min(cw / 844, ch / 390))); // DES-008 §3
      const sockets = inner.blade?.();
      if (sockets) { sockets[0].getWorldPosition(a); sockets[1].getWorldPosition(b); core.blade(t, a.x, a.y, a.z, b.x, b.y, b.z); }
      buf.setShield(world.tele.filter((t): t is typeof t & ShieldTele => t.shape === 'circle' || t.shape === 'cone' || t.shape === 'line')); // DES-023 ring / arena warnings: not shielded in this ?fx=v2 prototype (it knows 3 shapes)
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
    snapshot: () => ({ kit: Object.keys(KIT).length, tris: stats.tris, maxTris: stats.maxTris, refused: stats.refused, cap: buf.capTris, tier: core.tier.id, atlas: !!atlas, style: opt.style, aoe: core.aoe, streaks: core.streaks, seyrin: seyrinOn, look: inner.look?.() ?? null, last: { ...core.last }, visible: buf.mesh.visible }),
    /** QA: draw calls / triangles of this very frame with and without the v2 batch */
    calls: () => {
      const r = view.renderer, was = on, n = () => { r.render(view.scene, view.camera); return { calls: r.info.render.calls, tris: r.info.render.triangles, programs: r.info.programs?.length ?? 0, textures: r.info.memory.textures }; };
      on = true; const withFx = n(); on = false; const without = n(); on = was; r.render(view.scene, view.camera);
      return { withFx, without };
    },
    set: (v: boolean) => { on = v; },
    aoe: (v: AoeVariant) => { core.aoe = v; },
    streaks: (v: boolean) => { core.streaks = v; },
    /** QA: draw only one part of the picture (the hit pictures, the slashes, or the skill 3 / ult layers), to measure it alone */
    only: (v: 'all' | 'impact' | 'spark' | 'slash' | 'ult') => { core.only = v; },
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
