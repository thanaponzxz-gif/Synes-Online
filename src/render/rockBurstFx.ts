// Rock shatter in the scene (owner 2026-12-04, see rockBurst.ts). main.ts wraps the hero hooks with it on every ninja stage
// (`?rock=0` = without). Render only: it reads the sim after each step and never writes it.
// What fires a burst (the sim's own facts, nothing predicted): an attack pulse of a ground-hitting skill, the knight's field
// spawn, a boss warning that really ran out (there before a step, gone after it, its timer used up: the same rule as
// src/boss/bossClock.ts), a pillar the boss broke, and the boss stopping at the end of a missed charge / slide.
// Draw calls, only while something shows: kit-rock chunks (Medium / High, InstancedMesh) + bits (crystal / ice / pebbles,
// InstancedMesh) + one sprite batch (puffs, cracks, rubble) = +3 at most, +2 on Low (no kit rocks).
// Everything draws under the warnings: renderOrder 4-5 with depth test, the telegraphs are 10 without (ADR-005). No flash, no bloom.
// Assets (asset first, docs/ASSETS.md): KayKit Forest Nature Pack `Rock_1_A` (48 tris; the kit's `rock_b` if it is missing),
// CX-V `fx_crystal_shard_b.glb`, and a Kenney
// Particle Pack 1.1 atlas (smoke_07, spark_02, dirt_01, smoke_02; CC0) built by tools/exp/rockBurst/build-atlas.mjs.
import {
  BufferAttribute, BufferGeometry, Color, DodecahedronGeometry, DoubleSide, DynamicDrawUsage, Euler, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, Quaternion, SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import { TICK } from '../../shared/data/tuning.ts';
import type { View } from './view.ts';
import { isRuleset, skillAimFor } from '../../shared/sim/ruleset.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { Facing } from './vfxskill.ts';
import { ultBlow } from './ultBeat.ts';
import { flattenProp, kitHas } from './models.ts';
import { fxAtlas } from './fxAtlas.ts';
import { fxBusy, fxLayers, TIER } from './fxBusy.ts';
import { fireUltLook } from '../exp/kaykitFx.ts';
import { cropOf, quadFor, type FxCell } from './fxAtlasCells.ts';
import { liveScreenS } from '../seyrin/screenFactor.ts';
import {
  RockBurstCore, ROCK_BURST, ROCK45, themeFor, materialOf, playerBursts, fieldBursts, bossBursts, pillarBursts, wallBursts,
  type BurstSpec, type RockBurstEvent, type RockSink, type SpriteKind, type ThemeId, type TeleFact,
} from './rockBurst.ts';

const BASE = import.meta.env.BASE_URL;
const ATLAS = `${BASE}assets/fx/kenney/fx_rock_burst_atlas_v01.png`;
const SHARD = `${BASE}assets/exp/fx/kit/fx_crystal_shard_b.glb`;
/** KayKit Forest Nature Pack 1.0 `Rock_1_A` (CC0), shape only, 48 tris (tools/exp/rockBurst/pack-kaykit-rock.mjs) */
const CHUNK = `${BASE}assets/fx/kaykit/fx_rock_chunk_kaykit_v01.glb`;
/** atlas cells (2 x 2 of 128 px): 0 puff, 1 crack, 2 rubble, 3 puff 2 */
const CELL: Record<'puff' | 'crack' | 'rubble', readonly [number, number]> = { puff: [0, 0], crack: [1, 0], rubble: [0, 1] };
/** DES-045 §2 / §7: the VFX atlas cells of each sprite, and the px on screen its art's long side is at least (x S) */
const CELL45: Record<SpriteKind, FxCell> = { puff: 'smoke7', crack: 'crack', rubble: 'dirt', flare: 'flare', glow: 'flare' };
const PX45: Record<SpriteKind, number> = { puff: ROCK45.smoke.px, crack: ROCK45.crack.px, rubble: ROCK45.dirt.px, flare: ROCK45.flare.px, glow: ROCK45.glow.px };
const PUFF2: readonly [number, number] = [1, 1];
const MAX = ROCK_BURST.caps.high, ORDER = { rock: 5, bit: 5, sprite: 4 };

/** a geometry centred on the origin, 1 m on every axis, position + normal only (an instance's scale is then its size in metres) */
function unitGeometry(g: BufferGeometry): BufferGeometry {
  const out = new BufferGeometry(); out.setAttribute('position', (g.index ? g.toNonIndexed() : g).getAttribute('position').clone());
  out.computeBoundingBox(); const b = out.boundingBox!, c = new Vector3(), s = new Vector3(); b.getCenter(c); b.getSize(s);
  out.translate(-c.x, -c.y, -c.z); out.scale(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
  out.computeVertexNormals(); out.computeBoundingSphere();
  return out;
}
/** the kit's own rock (synes_kit.glb `rock_b`, 117 tris): the fallback when the KayKit chunk is missing */
function kitRock(): BufferGeometry {
  if (kitHas('rock_b')) {
    const parts = flattenProp('rock_b');
    if (parts.length) { const g = parts[0].geometry.clone(); g.applyMatrix4(parts[0].matrix); const u = unitGeometry(g); g.dispose(); return u; }
  }
  return unitGeometry(new DodecahedronGeometry(0.5, 0));
}
/** the first mesh of a small GLB as a unit geometry, or the fallback */
async function shapeOf(url: string, fallback: () => BufferGeometry): Promise<BufferGeometry> {
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    let g: BufferGeometry | null = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => { const m = o as Mesh; if (!g && m.isMesh) { g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); } });
    if (g) return unitGeometry(g);
  } catch (err) { console.warn('[rock burst] shape unavailable, using a fallback', url, err); }
  return fallback();
}
const shardFallback = () => { const o = new OctahedronGeometry(0.5, 0); o.scale(0.45, 1, 0.45); return unitGeometry(o); };

/** one dynamic quad batch with uv + RGBA vertex colours over the atlas (one draw call, hidden when empty) */
class SpriteBatch {
  readonly mesh: Mesh; private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private geo = new BufferGeometry(); n = 0; private cap: number;
  /** DES-045 §7: the tier's VFX atlas, asked every frame (a tier change swaps it); premultiplied once in the shader */
  private atlas: (() => Texture) | null;
  constructor(view: View, tex: Texture | (() => Texture), cap: number) {
    this.cap = cap; this.atlas = typeof tex === 'function' ? tex : null;
    this.pos = new Float32Array(cap * 18); this.uv = new Float32Array(cap * 12); this.col = new Float32Array(cap * 24);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('uv', new BufferAttribute(this.uv, 2).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const mat = new MeshBasicMaterial({ map: this.atlas ? this.atlas() : (tex as Texture), vertexColors: true, transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, fog: false,
      forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(this.atlas ? { premultipliedAlpha: true } : {}) });
    const m = new Mesh(this.geo, mat);
    this.mesh = m; m.frustumCulled = false; m.renderOrder = ORDER.sprite; m.visible = false; m.name = 'rock-burst-sprites'; view.scene.add(m);
  }
  begin() { this.n = 0; if (this.atlas) { const m = this.mesh.material as MeshBasicMaterial, t = this.atlas(); if (m.map !== t) m.map = t; } }
  /** cell = a cell of the old 2 x 2 rock atlas, or (DES-045) a UV rectangle [u0, v0, u1, v1] of the VFX atlas */
  quad(c: number[], cell: readonly [number, number] | readonly [number, number, number, number], r: number, g: number, b: number, a: number) {
    if (this.n >= this.cap) return;
    const o = this.n * 18, uo = this.n * 12, co = this.n * 24; this.n++;
    // corners 0..3 = (-,-) (+,-) (+,+) (-,+); two triangles 0 1 2 / 0 2 3
    const e = 1 / 256, order = [0, 1, 2, 0, 2, 3];
    const [u0, v0, u1, v1] = cell.length === 4 ? cell : [cell[0] * 0.5 + e, 1 - cell[1] * 0.5 - 0.5 + e, cell[0] * 0.5 + 0.5 - e, 1 - cell[1] * 0.5 - e];
    const U = [u0, u1, u1, u0], V = [v0, v0, v1, v1];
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

/** One call per burst, at the moment it starts (the sim tick it was seen on), for a sound or any other follower: the audio lane
 *  hooks its rock-impact sound here at merge time (`onRockBurst((e) => sfx.rock(e.material, e.r, e.x, e.z))`). Returns an unsubscribe. */
const followers = new Set<(e: RockBurstEvent) => void>();
export function onRockBurst(fn: (e: RockBurstEvent) => void): () => void { followers.add(fn); return () => { followers.delete(fn); }; }

/** ruleset = the stage being played (its theme: meadow stone, frost ice, windleaf moss, graybox sandstone); theme overrides it */
/** fx45: DES-045's rock / ice recipe (the VFX atlas, px minimums, no dust over the player) */
export interface RockBurstOptions { ruleset: string; theme?: ThemeId; fx45?: boolean }

export async function withRockBurst(view: View, inner: SeyrinHero | null, o: RockBurstOptions): Promise<SeyrinHero> {
  const ultRing = isRuleset(o.ruleset) && skillAimFor(o.ruleset); // DES-040 §3: there the ult bursts round a point
  const fx45 = !!o.fx45;
  // DES-045 §7: with the recipe the sprites come from the one VFX atlas of the tier (the old rock atlas is not loaded)
  const tex = fx45 ? null : await new TextureLoader().loadAsync(ATLAS).catch(() => null);
  if (tex) tex.colorSpace = SRGBColorSpace;
  const core = new RockBurstCore(o.theme ?? themeFor(o.ruleset), view.q.tier), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  core.fx45 = fx45;
  const screenS = liveScreenS(), pa = { x: 0, y: 0, vis: false }, pb = { x: 0, y: 0, vis: false };
  /** CSS px per metre along the camera's right at a point (0 = not on screen) */
  const ppmAt = (x: number, y: number, z: number) => { view.project(x, y, z, pa); view.project(x + F.r.x, y + F.r.y, z + F.r.z, pb); return pa.vis && pb.vis ? Math.hypot(pb.x - pa.x, pb.y - pa.y) : 0; };
  /** the player's body on screen this frame [left, top, right, bottom] CSS px (null = off screen): no dust is drawn over it */
  let body: [number, number, number, number] | null = null, lastWorld: World | null = null;
  const bodyRect = () => {
    const w = lastWorld; if (!w) return null;
    const p = w.player, k = ppmAt(p.x, 0.9, p.z); if (!(k > 0)) return null;
    view.project(p.x, 0, p.z, pa); view.project(p.x, 1.9, p.z, pb);
    const half = 0.5 * k;
    return [Math.min(pa.x, pb.x) - half, Math.min(pa.y, pb.y), Math.max(pa.x, pb.x) + half, Math.max(pa.y, pb.y)] as [number, number, number, number];
  };
  const [rockGeo, bitGeo] = await Promise.all([shapeOf(CHUNK, kitRock), shapeOf(SHARD, shardFallback)]);
  const inst = (geo: BufferGeometry, cap: number, name: string) => {
    const m = new InstancedMesh(geo, new MeshLambertMaterial({ flatShading: true }), cap);
    m.name = name; m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    m.renderOrder = ORDER.rock; m.count = 0; m.visible = false; m.setColorAt(0, new Color(1, 1, 1)); view.scene.add(m); return m;
  };
  const rocks = inst(rockGeo, MAX.rock, 'rock-burst-rocks'), bits = inst(bitGeo, MAX.bit, 'rock-burst-bits');
  const sprites = fx45 ? new SpriteBatch(view, () => fxAtlas(view.q.tier === 'low'), MAX.sprite) : tex ? new SpriteBatch(view, tex, MAX.sprite) : null;
  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), C = new Color(), F = new Facing();
  const n = { rock: 0, bit: 0 };
  const lit = (hex: number) => { C.setHex(hex); const m = Math.max(C.r, C.g, C.b); if (m > ROCK_BURST.litMax) C.multiplyScalar(ROCK_BURST.litMax / m); return C; };
  const corners: number[] = new Array(12).fill(0);
  const sink: RockSink = {
    piece(pool, x, y, z, sx, sy, sz, rx, ry, rz, color) {
      const mesh = pool === 'rock' ? rocks : bits, i = n[pool]; if (i >= mesh.instanceMatrix.count) return;
      if (fx45) { // DES-045 §2: a piece's long side is at least 6 CSS px on screen (x S)
        const k = ppmAt(x, y, z), long = Math.max(sx, sy, sz), min = ROCK45.piecePx * screenS();
        if (k > 0 && long > 1e-4 && long * k < min) { const g = min / (long * k); sx *= g; sy *= g; sz *= g; }
      }
      M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)); mesh.setMatrixAt(i, M); mesh.setColorAt(i, lit(color)); n[pool]++;
    },
    sprite(kind, variant, x, y, z, w, h, rot, a, color) {
      if (!sprites) return;
      const air = kind === 'puff' || kind === 'flare' || kind === 'glow';
      if (fx45) { // DES-045 §2: the art's long side at least its px on screen; ground pieces never past the sim's area
        const cell = CELL45[kind], k = ppmAt(x, y, z);
        if (!(k > 0)) return;
        const min = quadFor(cell, PX45[kind] * screenS()) / k, cap = air ? Infinity : w * (kind === 'crack' ? 1.18 : 1.48);
        if (w < min) { const g = Math.min(min, cap) / w; w *= g; h *= g; }
        if (kind === 'rubble') { view.project(x, y, z, pa); if (pa.vis && fxBusy.hits(pa.x, pa.y, (w / 2) * k * 0.7)) return; } // dirt gives way to a hit core like dust (§7)
        if (air) {
          view.project(x, y, z, pa); const r = (w / 2) * k;
          // the ring-visibility finding: dust over the player hid the body. A piece whose square overlaps the body is not drawn
          if (body && pa.vis && pa.x + r > body[0] && pa.x - r < body[2] && pa.y + r > body[1] && pa.y - r < body[3]) return;
          // §7: at most 4 layers on a pixel, smoke goes first: no dust over this frame's hit cores (ninjaFx drew them just before)
          if (kind === 'puff' && pa.vis && fxBusy.hits(pa.x, pa.y, r)) return;
        }
      }
      const cs = Math.cos(rot), sn = Math.sin(rot), hw = w / 2, hh = h / 2;
      // DES-045 §7 (fill): only the art's box of the cell is drawn (the same picture, a fraction of the pixels); corners in half sizes
      const K = fx45 ? cropOf(CELL45[kind]) : null;
      const sx = K ? [2 * K.box[0] - 1, 2 * K.box[2] - 1, 2 * K.box[2] - 1, 2 * K.box[0] - 1] : [-1, 1, 1, -1];
      const sy = K ? [1 - 2 * K.box[3], 1 - 2 * K.box[3], 1 - 2 * K.box[1], 1 - 2 * K.box[1]] : [-1, -1, 1, 1];
      if (air) { // facing the camera, turned in its own plane
        const rx = F.r.x * cs + F.u.x * sn, ry = F.r.y * cs + F.u.y * sn, rz = F.r.z * cs + F.u.z * sn;
        const ux = -F.r.x * sn + F.u.x * cs, uy = -F.r.y * sn + F.u.y * cs, uz = -F.r.z * sn + F.u.z * cs;
        for (let k = 0; k < 4; k++) { corners[k * 3] = x + rx * hw * sx[k] + ux * hh * sy[k]; corners[k * 3 + 1] = y + ry * hw * sx[k] + uy * hh * sy[k]; corners[k * 3 + 2] = z + rz * hw * sx[k] + uz * hh * sy[k]; }
      } else { // flat on the ground: w across, h along the turn (a stretched crack runs along the cut)
        const ax = cs, az = -sn, bx = sn, bz = cs;
        for (let k = 0; k < 4; k++) { corners[k * 3] = x + ax * hw * sx[k] + bx * hh * sy[k]; corners[k * 3 + 1] = y; corners[k * 3 + 2] = z + az * hw * sx[k] + bz * hh * sy[k]; }
      }
      if (K) { // B9 / B18: the frame's layer budget (smoke goes first, then dirt, then glow; the crack is a line; the ice flare a core)
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let k = 0; k < 4; k++) { view.project(corners[k * 3], corners[k * 3 + 1], corners[k * 3 + 2], pa); if (!pa.vis) continue; x0 = Math.min(x0, pa.x); x1 = Math.max(x1, pa.x); y0 = Math.min(y0, pa.y); y1 = Math.max(y1, pa.y); }
        const tier = kind === 'flare' ? TIER.core : kind === 'crack' ? TIER.line : kind === 'glow' ? TIER.glow : kind === 'rubble' ? TIER.trace : TIER.smoke;
        if (x0 <= x1 && !fxLayers.take(x0, y0, x1, y1, tier, fxLayers.group())) return;
      }
      C.setHex(color);
      if (K) sprites.quad(corners, K.uv, C.r, C.g, C.b, a);
      else sprites.quad(corners, kind === 'puff' && variant === 1 ? PUFF2 : CELL[kind as keyof typeof CELL], C.r, C.g, C.b, a);
    },
  };

  // ---- the sim facts
  let rt = 0;
  const look = (): string | null => inner?.look?.() ?? null;
  const teles = new Map<number, { left: number; fact: TeleFact }>();
  const themeId = o.theme ?? themeFor(o.ruleset);
  const fire = (list: BurstSpec[], tick: number, source: string) => {
    for (const b of list) {
      core.burst(b, tick);
      if (fx45 && b.chunks !== false && b.sprites !== false) fxBusy.addGround(b.x, b.z, b.r, tick + ROCK45.smoke.life + 2); // DES-045 §7: this dust wins over another layer's smoke here
      if (followers.size) { const ev: RockBurstEvent = { tick, x: b.x, z: b.z, r: b.r, material: materialOf(themeId, b), heavy: b.chunks !== false, source }; for (const f of followers) f(ev); }
    }
  };
  function observe(w: World, events: readonly SimEvent[]) {
    const now = w.tick - 1, boss = w.boss;
    for (const e of events) {
      if (e.t === 'attack-pulse') {
        // DES-045 B18 (team A 2026-12-09): under the fire ult the rock keeps its pieces but adds no sprite layer (the fire's crack, no duplicate)
        const specs = playerBursts(look(), e.beats === undefined ? e : { ...e, pulseIndex: ultBlow(e.pulseIndex, e.beats) }, true, ultRing), quiet = fx45 && e.kind === 'lumen_loom' && fireUltLook(look());
        fire(quiet ? specs.map((s) => ({ ...s, sprites: false })) : specs, now, `skill:${look() ?? 'knight'}:${e.kind}:${e.pulseIndex}`);
      }
      else if (e.t === 'field-spawn') fire(fieldBursts(look(), e.x, e.z), now, `field:${look() ?? 'knight'}`);
      else if (e.t === 'pillar-break') {
        const p = w.pillars[e.i]; if (!p) continue;
        const dl = Math.hypot(boss.dx, boss.dz), dir: [number, number] | null = dl > 1e-6 ? [boss.dx / dl, boss.dz / dl] : null;
        fire(pillarBursts(p.x, p.z, dir), now, 'pillar');
      } else if (e.t === 'stun' && e.id === boss.id && !e.long) fire(wallBursts(boss.x, boss.z, boss.fx, boss.fz, boss.r), now, 'wall');
      else if (e.t === 'respawn') { core.clear(); teles.clear(); }
    }
    // boss warnings: an impact only when it was there before this step, is gone after it, and its timer ran out on this step
    const seen = new Set<number>();
    for (const t of w.tele) {
      if (t.owner !== boss.id) continue;
      seen.add(t.id);
      teles.set(t.id, { left: t.t, fact: { atk: t.atk.id, shape: t.shape, x: t.x, z: t.z, dx: t.dx, dz: t.dz, r: t.r, ri: t.ri, cos: t.cos, gap: t.gap } });
    }
    for (const [id, tr] of teles) {
      if (seen.has(id)) continue;
      teles.delete(id);
      if (tr.left - TICK <= 1e-9 && boss.alive) fire(bossBursts(tr.fact, boss.r, now), now, `boss:${tr.fact.atk}`);
    }
  }

  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    F.from(view.camera); n.rock = 0; n.bit = 0; sprites?.begin();
    if (fx45) fxLayers.sync(view.renderer.info.render.frame, innerWidth, innerHeight);
    body = fx45 ? bodyRect() : null;
    core.setTier(view.q.tier); core.still = reduced.matches;
    core.draw(rt, sink);
    for (const [mesh, k] of [[rocks, n.rock], [bits, n.bit]] as const) {
      mesh.count = k; mesh.visible = k > 0;
      if (k) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    }
    sprites?.end();
  };
  addEventListener('pagehide', (e) => { if (e.persisted) return; sprites?.dispose(); for (const m of [rocks, bits]) { m.removeFromParent(); m.geometry.dispose(); (m.material as MeshLambertMaterial).dispose(); m.dispose(); } tex?.dispose(); });
  (window as unknown as Record<string, unknown>).__rockBurst = {
    last: () => ({ ...core.last, tier: core.tier }),
    total: () => core.total,
    /** QA: the same follower hook the sound uses */
    onBurst: onRockBurst,
    pools: () => ({ rock: [core.pools.rock.live, core.pools.rock.cap], bit: [core.pools.bit.live, core.pools.bit.cap], sprite: [core.pools.sprite.live, core.pools.sprite.cap], lent: core.pools.bit.lent + core.pools.rock.lent + core.pools.sprite.lent }),
    /** QA only: a burst at (x, z) of radius r on the current tick (frame strips of a chosen look) */
    test: (spec: BurstSpec) => core.burst(spec, Math.floor(rt) + 1),
  };
  return {
    blade: () => inner?.blade?.() ?? null,
    look: () => inner?.look?.() ?? null,
    onRun(w) { inner?.onRun(w); core.clear(); teles.clear(); fxBusy.ground.length = 0; },
    // the clock also moves on every step (as if alpha = 1), so a frame drawn without beforeRender (QA, a still frame) never shows stale ages
    afterStep(w, events) { inner?.afterStep(w, events); observe(w, events); rt = w.tick - 1; lastWorld = w; },
    beforeRender(w, alpha, dt) { inner?.beforeRender(w, alpha, dt); rt = w.tick - 2 + alpha; lastWorld = w; },
  };
}
